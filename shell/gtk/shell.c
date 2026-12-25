// shell.c owns the GTK4 window, the bridge and the link policy. Go starts one main loop on the
// thread that called gtk_init, so every GTK call in this file runs on that thread.
#include "_cgo_export.h"
#include "shell.h"
#include "shell_internal.h"

#include <gdk/x11/gdkx.h>
#include <libsoup/soup.h>

typedef struct {
	uintptr_t handle;
	int id, folder;
	GtkFileDialog *dialog;
} Picker;

ShellApp *ll_current;
int ll_quit_requested;

void ll_app_warn(ShellApp *app, const char *message) {
	llGoWarn(app->handle, (char *)message);
}

static GtkWidget *new_window(const char *title, int width, int height) {
	GtkWidget *window = gtk_window_new();
	g_object_ref_sink(window);
	gtk_window_set_title(GTK_WINDOW(window), title != NULL ? title : "LightLauncher");
	gtk_window_set_default_size(GTK_WINDOW(window), width, height);
	gtk_widget_set_size_request(window, 800, 600);
	return window;
}

// GTK4 cannot place a toplevel on Wayland; X11 still accepts an absolute move.
static GdkSurface *x11_surface(GtkWidget *window) {
	GdkSurface *surface = gtk_native_get_surface(GTK_NATIVE(window));
	if (surface == NULL || !GDK_IS_X11_SURFACE(surface))
		return NULL;
	return surface;
}

static void move_window_to(GtkWidget *window, int x, int y) {
	GdkSurface *surface = x11_surface(window);
	if (surface == NULL)
		return;
	Display *display = gdk_x11_display_get_xdisplay(gdk_surface_get_display(surface));
	XMoveWindow(display, gdk_x11_surface_get_xid(surface), x, y);
}

static void report_geometry(ShellApp *app) {
	int x = 0, y = 0, positioned = 0;
	GdkSurface *surface = x11_surface(app->window);
	if (surface != NULL) {
		Display *display = gdk_x11_display_get_xdisplay(gdk_surface_get_display(surface));
		Window child;
		XTranslateCoordinates(display, gdk_x11_surface_get_xid(surface),
				      DefaultRootWindow(display), 0, 0, &x, &y, &child);
		positioned = 1;
	}
	llGoGeometry(app->handle, x, y, gtk_widget_get_width(app->window),
		     gtk_widget_get_height(app->window), positioned);
}

static WebKitWebView *new_view(WebKitNetworkSession *session) {
	if (session != NULL)
		return WEBKIT_WEB_VIEW(g_object_new(WEBKIT_TYPE_WEB_VIEW, "network-session", session, NULL));
	return WEBKIT_WEB_VIEW(g_object_new(WEBKIT_TYPE_WEB_VIEW, NULL));
}

static void install_css(void) {
	GtkCssProvider *provider = gtk_css_provider_new();
	gtk_css_provider_load_from_string(provider,
		"window.transparent { background: none; }\n");
	// A user theme in ~/.config/gtk-4.0 may paint every window, so this must rank above it.
	gtk_style_context_add_provider_for_display(gdk_display_get_default(),
						  GTK_STYLE_PROVIDER(provider),
						  GTK_STYLE_PROVIDER_PRIORITY_USER + 1);
	g_object_unref(provider);
}

static void configure_view(ShellApp *app, int disable_gpu, int devtools, int transparent) {
	WebKitSettings *settings = webkit_web_view_get_settings(app->view);
	webkit_settings_set_enable_smooth_scrolling(settings, TRUE);
	webkit_settings_set_hardware_acceleration_policy(settings,
		disable_gpu ? WEBKIT_HARDWARE_ACCELERATION_POLICY_NEVER
			    : WEBKIT_HARDWARE_ACCELERATION_POLICY_ALWAYS);
	webkit_settings_set_enable_developer_extras(settings, devtools ? TRUE : FALSE);
	if (transparent) {
		GdkRGBA clear = {0, 0, 0, 0};
		webkit_web_view_set_background_color(app->view, &clear);
		gtk_widget_add_css_class(app->window, "transparent");
	}
}

// ============================
// Assist browser chrome
// ============================

static GtkWidget *icon_button(const char *icon, const char *tooltip) {
	GtkWidget *button = gtk_button_new_from_icon_name(icon);
	gtk_widget_set_tooltip_text(button, tooltip);
	return button;
}

static void sync_address(ShellApp *app) {
	const char *uri = webkit_web_view_get_uri(app->view);
	gtk_editable_set_text(GTK_EDITABLE(app->address), uri != NULL ? uri : "");
}

static void sync_navigation(ShellApp *app) {
	gtk_widget_set_sensitive(app->back, webkit_web_view_can_go_back(app->view));
	gtk_widget_set_sensitive(app->forward, webkit_web_view_can_go_forward(app->view));
}

static void sync_reload(ShellApp *app) {
	gboolean loading = webkit_web_view_is_loading(app->view);
	gtk_button_set_icon_name(GTK_BUTTON(app->reload),
				 loading ? "process-stop-symbolic" : "view-refresh-symbolic");
	gtk_widget_set_tooltip_text(app->reload, loading ? "Stop" : "Reload");
	gtk_widget_set_visible(app->progress, loading);
}

static void on_uri_changed(GObject *, GParamSpec *, gpointer data) {
	sync_address(data);
}

static void on_title_changed(GObject *, GParamSpec *, gpointer data) {
	ShellApp *app = data;
	const char *title = webkit_web_view_get_title(app->view);
	gtk_window_set_title(GTK_WINDOW(app->window),
			     title != NULL && *title != '\0' ? title : "LightLauncher");
}

static void on_load_changed(WebKitWebView *, WebKitLoadEvent, gpointer data) {
	sync_navigation(data);
}

static void on_is_loading_changed(GObject *, GParamSpec *, gpointer data) {
	sync_reload(data);
}

static void on_progress_changed(GObject *, GParamSpec *, gpointer data) {
	ShellApp *app = data;
	gtk_progress_bar_set_fraction(GTK_PROGRESS_BAR(app->progress),
				      webkit_web_view_get_estimated_load_progress(app->view));
}

static void on_back_clicked(GtkButton *, gpointer data) {
	ShellApp *app = data;
	webkit_web_view_go_back(app->view);
}

static void on_forward_clicked(GtkButton *, gpointer data) {
	ShellApp *app = data;
	webkit_web_view_go_forward(app->view);
}

static void on_reload_clicked(GtkButton *, gpointer data) {
	ShellApp *app = data;
	if (webkit_web_view_is_loading(app->view))
		webkit_web_view_stop_loading(app->view);
	else
		webkit_web_view_reload(app->view);
}

// Only a web address loads. Anything else puts the current page address back in the bar.
static void on_address_activate(GtkEntry *entry, gpointer data) {
	ShellApp *app = data;
	char *uri = llGoTypedURL((char *)gtk_editable_get_text(GTK_EDITABLE(entry)));
	if (*uri == '\0') {
		g_free(uri);
		sync_address(app);
		return;
	}
	webkit_web_view_load_uri(app->view, uri);
	g_free(uri);
}

static void on_copy_clicked(GtkButton *, gpointer data) {
	ShellApp *app = data;
	const char *uri = webkit_web_view_get_uri(app->view);
	if (uri == NULL)
		return;
	GdkClipboard *clipboard = gdk_display_get_clipboard(gtk_widget_get_display(app->window));
	gdk_clipboard_set_text(clipboard, uri);
}

static void on_open_clicked(GtkButton *, gpointer data) {
	ShellApp *app = data;
	const char *uri = webkit_web_view_get_uri(app->view);
	if (uri != NULL && !ll_open_uri(uri))
		ll_app_warn(app, "cannot open the page in a browser");
}

static GtkWidget *build_assist_header(ShellApp *app, const char *message) {
	GtkWidget *header = gtk_header_bar_new();
	app->back = icon_button("go-previous-symbolic", "Back");
	app->forward = icon_button("go-next-symbolic", "Forward");
	app->reload = icon_button("view-refresh-symbolic", "Reload");
	GtkWidget *copy = icon_button("edit-copy-symbolic", "Copy link");
	GtkWidget *open = icon_button("web-browser-symbolic", "Open in your browser");
	app->address = gtk_entry_new();
	gtk_widget_set_hexpand(app->address, TRUE);
	if (message != NULL && *message != '\0')
		gtk_widget_set_tooltip_text(app->address, message);

	g_signal_connect(app->back, "clicked", G_CALLBACK(on_back_clicked), app);
	g_signal_connect(app->forward, "clicked", G_CALLBACK(on_forward_clicked), app);
	g_signal_connect(app->reload, "clicked", G_CALLBACK(on_reload_clicked), app);
	g_signal_connect(copy, "clicked", G_CALLBACK(on_copy_clicked), app);
	g_signal_connect(open, "clicked", G_CALLBACK(on_open_clicked), app);
	g_signal_connect(app->address, "activate", G_CALLBACK(on_address_activate), app);

	gtk_header_bar_pack_start(GTK_HEADER_BAR(header), app->back);
	gtk_header_bar_pack_start(GTK_HEADER_BAR(header), app->forward);
	gtk_header_bar_pack_start(GTK_HEADER_BAR(header), app->reload);
	gtk_header_bar_set_title_widget(GTK_HEADER_BAR(header), app->address);
	gtk_header_bar_pack_end(GTK_HEADER_BAR(header), open);
	gtk_header_bar_pack_end(GTK_HEADER_BAR(header), copy);
	return header;
}

static GtkWidget *build_assist_content(ShellApp *app) {
	GtkWidget *box = gtk_box_new(GTK_ORIENTATION_VERTICAL, 0);
	app->progress = gtk_progress_bar_new();
	gtk_widget_add_css_class(app->progress, "osd");
	gtk_widget_set_visible(app->progress, FALSE);
	// A box gives the view only its natural height, which is zero; make it fill the window.
	gtk_widget_set_vexpand(GTK_WIDGET(app->view), TRUE);
	gtk_widget_set_hexpand(GTK_WIDGET(app->view), TRUE);
	gtk_box_append(GTK_BOX(box), app->progress);
	gtk_box_append(GTK_BOX(box), GTK_WIDGET(app->view));
	return box;
}

static void connect_assist_signals(ShellApp *app) {
	g_signal_connect(app->view, "notify::uri", G_CALLBACK(on_uri_changed), app);
	g_signal_connect(app->view, "notify::title", G_CALLBACK(on_title_changed), app);
	g_signal_connect(app->view, "load-changed", G_CALLBACK(on_load_changed), app);
	g_signal_connect(app->view, "notify::is-loading", G_CALLBACK(on_is_loading_changed), app);
	g_signal_connect(app->view, "notify::estimated-load-progress",
			 G_CALLBACK(on_progress_changed), app);
}

static SoupCookie *new_login_cookie(const LlCookie *item) {
	SoupCookie *cookie = soup_cookie_new(item->name, item->value, item->domain, item->path, -1);
	if (cookie == NULL)
		return NULL;
	soup_cookie_set_secure(cookie, TRUE);
	soup_cookie_set_http_only(cookie, TRUE);
	return cookie;
}

static void load_start_page(ShellApp *app) {
	if (!ll_quit_requested)
		webkit_web_view_load_uri(app->view, app->start_url);
}

static void on_cookie_added(GObject *source, GAsyncResult *result, gpointer data) {
	ShellApp *app = data;
	GError *error = NULL;
	if (!webkit_cookie_manager_add_cookie_finish(WEBKIT_COOKIE_MANAGER(source), result, &error))
		ll_app_warn(app, "cannot add a login cookie");
	g_clear_error(&error);
	app->cookies_pending--;
	if (app->cookies_pending == 0)
		load_start_page(app);
}

// The page loads only after every cookie add has finished, so its first request carries the login.
static void add_login_cookies(ShellApp *app, const LlCookie *cookies, int count) {
	WebKitCookieManager *manager = webkit_network_session_get_cookie_manager(app->session);
	app->cookies_pending = count;
	for (int index = 0; index < count; index++) {
		SoupCookie *cookie = new_login_cookie(&cookies[index]);
		if (cookie == NULL) {
			ll_app_warn(app, "cannot build a login cookie");
			app->cookies_pending--;
			continue;
		}
		webkit_cookie_manager_add_cookie(manager, cookie, NULL, on_cookie_added, app);
		soup_cookie_free(cookie);
	}
	if (app->cookies_pending == 0)
		load_start_page(app);
}

static void on_script_message(WebKitUserContentManager *manager, JSCValue *value, gpointer data) {
	ShellApp *app = data;
	char *body = jsc_value_to_string(value);
	const char *page = webkit_web_view_get_uri(app->view);
	llGoBridgeMessage(app->handle, body != NULL ? body : (char *)"",
			  (char *)(page != NULL ? page : ""));
	g_free(body);
}

static void install_bridge(ShellApp *app, const char *source) {
	if (source == NULL || *source == '\0')
		return;
	WebKitUserContentManager *manager = webkit_web_view_get_user_content_manager(app->view);
	g_signal_connect(manager, "script-message-received::llshell",
			 G_CALLBACK(on_script_message), app);
	if (!webkit_user_content_manager_register_script_message_handler(manager, "llshell", NULL)) {
		ll_app_warn(app, "cannot register the bridge message handler");
		return;
	}
	WebKitUserScript *script = webkit_user_script_new(source,
		WEBKIT_USER_CONTENT_INJECT_TOP_FRAME,
		WEBKIT_USER_SCRIPT_INJECT_AT_DOCUMENT_START, NULL, NULL);
	webkit_user_content_manager_add_script(manager, script);
	webkit_user_script_unref(script);
}

static void on_picker_done(GObject *source, GAsyncResult *result, gpointer data) {
	Picker *picker = data;
	GError *error = NULL;
	GFile *file = picker->folder
		? gtk_file_dialog_select_folder_finish(picker->dialog, result, &error)
		: gtk_file_dialog_open_finish(picker->dialog, result, &error);
	char *path = file != NULL ? g_file_get_path(file) : NULL;
	if (file != NULL)
		g_object_unref(file);
	if (error != NULL) {
		if (!g_error_matches(error, GTK_DIALOG_ERROR, GTK_DIALOG_ERROR_DISMISSED))
			llGoWarn(picker->handle, (char *)"file dialog failed");
		g_error_free(error);
	}
	llGoPickerResult(picker->handle, picker->id, path);
	g_free(path);
	g_object_unref(picker->dialog);
	g_free(picker);
}

void ll_shell_pick(int id, int folder) {
	if (ll_current == NULL)
		return;
	GtkFileDialog *dialog = gtk_file_dialog_new();
	gtk_file_dialog_set_title(dialog, folder ? "Choose a folder" : "Choose a file");
	gtk_file_dialog_set_modal(dialog, TRUE);
	Picker *picker = g_new0(Picker, 1);
	picker->handle = ll_current->handle;
	picker->id = id;
	picker->folder = folder;
	picker->dialog = g_object_ref(dialog);
	if (folder)
		gtk_file_dialog_select_folder(dialog, GTK_WINDOW(ll_current->window), NULL,
					      on_picker_done, picker);
	else
		gtk_file_dialog_open(dialog, GTK_WINDOW(ll_current->window), NULL,
				     on_picker_done, picker);
	g_object_unref(dialog);
}

void ll_shell_eval(const char *script) {
	if (ll_current != NULL && ll_current->view != NULL)
		webkit_web_view_evaluate_javascript(ll_current->view, script, -1, NULL, NULL, NULL, NULL, NULL);
}

void ll_shell_quit(void) {
	ll_quit_requested = 1;
	if (ll_current != NULL && ll_current->loop != NULL)
		g_main_loop_quit(ll_current->loop);
}

static gboolean close_window(gpointer) {
	if (ll_current != NULL && ll_current->window != NULL)
		gtk_window_close(GTK_WINDOW(ll_current->window));
	return G_SOURCE_REMOVE;
}

void ll_shell_request_close(void) {
	g_idle_add(close_window, NULL);
}

int ll_open_uri(const char *uri) {
	return g_app_info_launch_default_for_uri(uri, NULL, NULL) ? 1 : 0;
}

int ll_shell_screen_count(void) {
	if (!gtk_init_check())
		return 0;
	GdkDisplay *display = gdk_display_get_default();
	if (display == NULL)
		return 0;
	return (int)g_list_model_get_n_items(gdk_display_get_monitors(display));
}

int ll_shell_screen_area(int index, int *x, int *y, int *width, int *height) {
	GdkDisplay *display = gdk_display_get_default();
	if (display == NULL)
		return 0;
	GdkMonitor *monitor = g_list_model_get_item(gdk_display_get_monitors(display), (guint)index);
	if (monitor == NULL)
		return 0;
	GdkRectangle area;
	gdk_monitor_get_geometry(monitor, &area);
	*x = area.x;
	*y = area.y;
	*width = area.width;
	*height = area.height;
	g_object_unref(monitor);
	return 1;
}

static gboolean on_close_request(GtkWindow *window, gpointer data) {
	ShellApp *app = data;
	if (!app->assist)
		report_geometry(app);
	app->closed = 1;
	llGoClosed(app->handle);
	ll_quit_requested = 1;
	if (app->loop != NULL)
		g_main_loop_quit(app->loop);
	return FALSE;
}

// Only the scheme is logged: the full address can carry download tokens.
static void warn_blocked_scheme(ShellApp *app, const char *uri) {
	char *scheme = g_uri_parse_scheme(uri);
	char *message = g_strdup_printf("blocked navigation on the %s: scheme", scheme != NULL ? scheme : "unknown");
	ll_app_warn(app, message);
	g_free(message);
	g_free(scheme);
}

static gboolean on_decide_policy(WebKitWebView *view, WebKitPolicyDecision *decision,
				 WebKitPolicyDecisionType type, gpointer data) {
	ShellApp *app = data;
	if (type != WEBKIT_POLICY_DECISION_TYPE_NAVIGATION_ACTION)
		return FALSE;
	WebKitNavigationAction *action =
		webkit_navigation_policy_decision_get_navigation_action(
			WEBKIT_NAVIGATION_POLICY_DECISION(decision));
	if (action == NULL)
		return FALSE;
	WebKitURIRequest *request = webkit_navigation_action_get_request(action);
	const char *uri = request != NULL ? webkit_uri_request_get_uri(request) : NULL;
	if (uri == NULL)
		return FALSE;
	if (app->assist) {
		if (!llGoAllowsNavigation(app->handle, (char *)uri)) {
			warn_blocked_scheme(app, uri);
			webkit_policy_decision_ignore(decision);
			return TRUE;
		}
		return FALSE;
	}
	if (webkit_navigation_action_get_navigation_type(action) == WEBKIT_NAVIGATION_TYPE_LINK_CLICKED &&
	    llGoLinkClicked(app->handle, (char *)uri)) {
		webkit_policy_decision_ignore(decision);
		return TRUE;
	}
	return FALSE;
}

static GtkWidget *on_create(WebKitWebView *view, WebKitNavigationAction *action, gpointer data) {
	ShellApp *app = data;
	WebKitURIRequest *request = webkit_navigation_action_get_request(action);
	const char *uri = request != NULL ? webkit_uri_request_get_uri(request) : NULL;
	if (uri == NULL)
		return NULL;
	if (app->assist) {
		if (llGoAllowsNavigation(app->handle, (char *)uri))
			webkit_web_view_load_uri(app->view, uri);
		else
			ll_app_warn(app, "blocked a new window on another scheme");
		return NULL;
	}
	llGoLinkClicked(app->handle, (char *)uri);
	return NULL;
}

static void shell_app_free(ShellApp *app) {
	if (app->window != NULL) {
		if (!app->closed)
			gtk_window_destroy(GTK_WINDOW(app->window));
		g_object_unref(app->window);
	}
	if (app->session != NULL)
		g_object_unref(app->session);
	if (app->loop != NULL)
		g_main_loop_unref(app->loop);
	g_free(app);
}

int ll_shell_run(uintptr_t handle, const char *url, const char *bridge_script,
		 const char *profile_dir, const char *title, const char *message,
		 int transparent, int assist, int devtools, int disable_gpu,
		 const LlCookie *cookies, int cookie_count, LlGeometry geometry) {
	if (!gtk_init_check()) {
		llGoWarn(handle, (char *)"cannot start GTK");
		return 1;
	}
	install_css();
	ll_current = g_new0(ShellApp, 1);
	ll_current->handle = handle;
	ll_current->assist = assist;
	ll_current->loop = g_main_loop_new(NULL, FALSE);
	ll_current->start_url = url;
	ll_quit_requested = 0;

	if (assist) {
		char *cache = g_build_filename(profile_dir, "cache", NULL);
		g_mkdir_with_parents(profile_dir, 0700);
		g_mkdir_with_parents(cache, 0700);
		ll_current->session = webkit_network_session_new(profile_dir, cache);
		g_free(cache);
		if (ll_current->session == NULL) {
			ll_app_warn(ll_current, "cannot create the browser profile");
			shell_app_free(ll_current);
			ll_current = NULL;
			return 1;
		}
		webkit_network_session_set_persistent_credential_storage_enabled(ll_current->session, TRUE);
		WebKitCookieManager *cookies = webkit_network_session_get_cookie_manager(ll_current->session);
		char *cookie_file = g_build_filename(profile_dir, "cookies.sqlite", NULL);
		webkit_cookie_manager_set_persistent_storage(cookies, cookie_file,
							     WEBKIT_COOKIE_PERSISTENT_STORAGE_SQLITE);
		g_free(cookie_file);
	}

	ll_current->window = new_window(title, assist ? 1000 : geometry.width,
					assist ? 720 : geometry.height);
	ll_current->view = new_view(ll_current->session);
	configure_view(ll_current, disable_gpu, devtools, transparent && !assist);
	if (assist) {
		gtk_window_set_titlebar(GTK_WINDOW(ll_current->window), build_assist_header(ll_current, message));
		gtk_window_set_child(GTK_WINDOW(ll_current->window), build_assist_content(ll_current));
		connect_assist_signals(ll_current);
		sync_navigation(ll_current);
		sync_reload(ll_current);
	} else {
		gtk_window_set_child(GTK_WINDOW(ll_current->window), GTK_WIDGET(ll_current->view));
	}

	g_signal_connect(ll_current->view, "decide-policy", G_CALLBACK(on_decide_policy), ll_current);
	g_signal_connect(ll_current->view, "create", G_CALLBACK(on_create), ll_current);
	g_signal_connect(ll_current->window, "close-request", G_CALLBACK(on_close_request), ll_current);
	if (ll_current->session != NULL)
		ll_download_connect(ll_current);
	if (!assist)
		install_bridge(ll_current, bridge_script);

	gtk_window_present(GTK_WINDOW(ll_current->window));
	if (!assist && geometry.positioned)
		move_window_to(ll_current->window, geometry.x, geometry.y);
	llGoReady(handle);
	if (!ll_quit_requested) {
		if (assist && cookie_count > 0)
			add_login_cookies(ll_current, cookies, cookie_count);
		else
			load_start_page(ll_current);
		g_main_loop_run(ll_current->loop);
	}
	shell_app_free(ll_current);
	ll_current = NULL;
	return 0;
}
