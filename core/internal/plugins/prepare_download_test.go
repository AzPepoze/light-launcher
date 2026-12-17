package plugins

import (
	"context"
	"encoding/base64"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"

	"light-launcher/core/internal/contract"
	"light-launcher/core/internal/logger"
)

func TestPreparedDownloadRequestOptions(t *testing.T) {
	games := t.TempDir()
	keep := false
	cases := []struct {
		name   string
		fs     []string
		folder string
		gameID int64
		result PrepareDownloadResult
		want   contract.DownloadRequest
		code   int
	}{
		{
			name:   "no game keeps the download only",
			gameID: 0,
			result: PrepareDownloadResult{
				URL: "https://files.example/game.zip", Headers: map[string]string{"X-Token": "t"}, Filename: "game.zip",
			},
			want: contract.DownloadRequest{
				URL: "https://files.example/game.zip", Headers: map[string]string{"X-Token": "t"},
				Filename: "game.zip", Root: contract.RootDownloads,
			},
		},
		{
			name: "game download installs",
			fs:   []string{"$GAMES"}, folder: games,
			gameID: 7,
			result: PrepareDownloadResult{
				URL: "https://files.example/game.zip", Headers: map[string]string{"X-Token": "t"}, Filename: "game.zip",
			},
			want: contract.DownloadRequest{
				GameID: 7, URL: "https://files.example/game.zip", Headers: map[string]string{"X-Token": "t"},
				Filename: "game.zip", Root: contract.RootDownloads, Install: true,
			},
		},
		{
			name: "downloads subfolder",
			fs:   []string{"$GAMES"}, folder: games,
			result: PrepareDownloadResult{
				URL: "https://files.example/game.zip", Subfolder: "Team/Demo",
			},
			gameID: 7,
			want: contract.DownloadRequest{
				GameID: 7, URL: "https://files.example/game.zip", Root: contract.RootDownloads, Subfolder: "Team/Demo", Install: true,
			},
		},
		{
			name: "games folder with grant",
			fs:   []string{"$GAMES"}, folder: games,
			gameID: 7,
			result: PrepareDownloadResult{
				URL: "https://files.example/game.zip", Root: contract.RootGames, Subfolder: "Mods",
			},
			want: contract.DownloadRequest{
				GameID: 7, URL: "https://files.example/game.zip", Root: contract.RootGames, Subfolder: "Mods", Install: true,
			},
		},
		{
			name: "install with grant",
			fs:   []string{"$GAMES"}, folder: games,
			gameID: 7,
			result: PrepareDownloadResult{
				URL: "https://files.example/game.zip", Install: true, InstallSubfolder: "Pack", DeleteArchive: &keep,
			},
			want: contract.DownloadRequest{
				GameID: 7, URL: "https://files.example/game.zip", Root: contract.RootDownloads,
				Install: true, InstallSubfolder: "Pack", DeleteArchive: &keep,
			},
		},
		{
			name:   "games folder without grant",
			gameID: 7,
			result: PrepareDownloadResult{
				URL: "https://files.example/game.zip", Root: contract.RootGames,
			},
			code: CodePermissionDenied,
		},
		{
			name: "host install of game download needs no games grant",
			fs:   []string{"$DOWNLOADS"}, folder: t.TempDir(),
			gameID: 7,
			result: PrepareDownloadResult{
				URL: "https://files.example/game.zip",
			},
			want: contract.DownloadRequest{
				GameID: 7, URL: "https://files.example/game.zip", Root: contract.RootDownloads, Install: true,
			},
		},
		{
			name: "install without games grant",
			fs:   []string{"$DOWNLOADS"}, folder: t.TempDir(),
			gameID: 7,
			result: PrepareDownloadResult{
				URL: "https://files.example/game.zip", Install: true,
			},
			code: CodePermissionDenied,
		},
		{
			name:   "unknown root",
			gameID: 7,
			result: PrepareDownloadResult{
				URL: "https://files.example/game.zip", Root: "music",
			},
			code: CodeInvalidParams,
		},
		{
			name:   "traversal in subfolder",
			gameID: 7,
			result: PrepareDownloadResult{
				URL: "https://files.example/game.zip", Subfolder: "../escape",
			},
			code: CodeInvalidParams,
		},
		{
			name:   "absolute subfolder",
			gameID: 7,
			result: PrepareDownloadResult{
				URL: "https://files.example/game.zip", Subfolder: "/tmp/games",
			},
			code: CodeInvalidParams,
		},
		{
			name: "traversal in install subfolder",
			fs:   []string{"$GAMES"}, folder: games,
			gameID: 7,
			result: PrepareDownloadResult{
				URL: "https://files.example/game.zip", Install: true, InstallSubfolder: "..",
			},
			code: CodeInvalidParams,
		},
		{
			name:   "install subfolder without install",
			gameID: 0,
			result: PrepareDownloadResult{
				URL: "https://files.example/game.zip", InstallSubfolder: "Pack",
			},
			code: CodeInvalidParams,
		},
		{
			name:   "delete archive without install",
			gameID: 0,
			result: PrepareDownloadResult{
				URL: "https://files.example/game.zip", DeleteArchive: &keep,
			},
			code: CodeInvalidParams,
		},
		{
			name:   "negative game id",
			gameID: -1,
			result: PrepareDownloadResult{URL: "https://files.example/game.zip"},
			code:   CodeInvalidParams,
		},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			env, _ := downloadEnv(t, c.fs, c.folder)
			got, err := env.preparedDownloadRequest(c.gameID, c.result)
			if c.code != 0 {
				expectCode(t, err, c.code)
				return
			}
			if err != nil {
				t.Fatalf("preparedDownloadRequest: %v", err)
			}
			if !reflect.DeepEqual(got, c.want) {
				t.Fatalf("request = %+v, want %+v", got, c.want)
			}
		})
	}
}

func TestDecodePrepareDownloadIgnoresUnknownFields(t *testing.T) {
	result, err := decodePrepareDownload([]byte(`{"url":"https://files.example/a.zip","headers":{},"root":"games","where":"/tmp"}`), "plugin:test")
	if err != nil {
		t.Fatalf("decode: %v", err)
	}
	if result.Root != contract.RootGames {
		t.Fatalf("root = %q, want games", result.Root)
	}
}

func TestDecodePrepareDownloadLogsUnknownFields(t *testing.T) {
	dir := t.TempDir()
	if err := logger.Init(dir, "test.log", 1); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(logger.Close)

	if _, err := decodePrepareDownload([]byte(`{"url":"https://files.example/a.zip","headers":{},"where":"/tmp"}`), "plugin:test"); err != nil {
		t.Fatalf("decode: %v", err)
	}
	data, err := os.ReadFile(filepath.Join(dir, "test.log"))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(data), `ignored unknown field "where"`) {
		t.Fatalf("unknown field was not logged: %s", data)
	}
}

func TestDecodePrepareDownloadRejectsWrongTypes(t *testing.T) {
	_, err := decodePrepareDownload([]byte(`{"url":"https://files.example/a.zip","headers":{},"root":5}`), "plugin:test")
	expectCode(t, err, CodeInvalidParams)
}

// pluginDecryptSpec returns a valid AES-128-CTR spec with fixed bytes.
func pluginDecryptSpec() *contract.DecryptSpec {
	return &contract.DecryptSpec{
		Algorithm: contract.DecryptAlgorithmAES128CTR,
		Key:       base64.StdEncoding.EncodeToString([]byte("0123456789abcdef")),
		Nonce:     base64.StdEncoding.EncodeToString([]byte("12345678")),
	}
}

func prepareDownloadWithDecrypt(t *testing.T, spec *contract.DecryptSpec) []byte {
	t.Helper()
	return fmt.Appendf(nil,
		`{"url":"https://files.example/a.zip","headers":{},"decrypt":{"algorithm":%q,"key":%q,"nonce":%q}}`,
		spec.Algorithm, spec.Key, spec.Nonce)
}

func TestDecodePrepareDownloadAcceptsDecrypt(t *testing.T) {
	spec := pluginDecryptSpec()
	result, err := decodePrepareDownload(prepareDownloadWithDecrypt(t, spec), "plugin:test")
	if err != nil {
		t.Fatalf("decode: %v", err)
	}
	if !reflect.DeepEqual(result.Decrypt, spec) {
		t.Fatalf("decrypt = %+v, want %+v", result.Decrypt, spec)
	}
	if !knownPrepareDownloadField("decrypt") {
		t.Fatal("decrypt must be a known source.prepareDownload field")
	}
}

func TestDecodePrepareDownloadRejectsBadDecrypt(t *testing.T) {
	good := pluginDecryptSpec()
	bad := map[string]*contract.DecryptSpec{
		"algorithm": {Algorithm: "aes-256-ctr", Key: good.Key, Nonce: good.Nonce},
		"key size":  {Algorithm: contract.DecryptAlgorithmAES128CTR, Key: base64.StdEncoding.EncodeToString(make([]byte, 15)), Nonce: good.Nonce},
		"nonce size": {Algorithm: contract.DecryptAlgorithmAES128CTR, Key: good.Key,
			Nonce: base64.StdEncoding.EncodeToString(make([]byte, 7))},
	}
	for name, spec := range bad {
		t.Run(name, func(t *testing.T) {
			_, err := decodePrepareDownload(prepareDownloadWithDecrypt(t, spec), "plugin:test")
			expectCode(t, err, CodeInvalidParams)
			if spec.Key != "" && strings.Contains(err.Error(), spec.Key) {
				t.Fatal("the validation error must not contain the key")
			}
		})
	}
}

func TestPreparedRequestCarriesDecrypt(t *testing.T) {
	env, _ := downloadEnv(t, []string{"$GAMES"}, t.TempDir())
	spec := pluginDecryptSpec()
	got, err := preparedRequest(env, 7, PrepareDownloadResult{
		URL: "https://files.example/a.zip", Decrypt: spec,
	})
	if err != nil {
		t.Fatalf("preparedRequest: %v", err)
	}
	if !reflect.DeepEqual(got.Decrypt, spec) {
		t.Fatalf("decrypt = %+v, want %+v", got.Decrypt, spec)
	}

	bad := *spec
	bad.Algorithm = "aes-128-gcm"
	_, err = preparedRequest(env, 7, PrepareDownloadResult{
		URL: "https://files.example/a.zip", Decrypt: &bad,
	})
	expectCode(t, err, CodeInvalidParams)
}

// newFixtureDownloadHost installs the fixture plugin with these permissions and a recording downloader.
func newFixtureDownloadHost(t *testing.T, perms Permissions) (*Host, *fakeDownloads) {
	t.Helper()
	base := t.TempDir()
	fake := &fakeDownloads{}
	host, err := NewHost(HostOptions{
		Layout:      Layout{Root: filepath.Join(base, "plugins"), Data: filepath.Join(base, "plugin-data")},
		HostVersion: "2.0.0",
		Secrets:     newFileSecrets(filepath.Join(base, "secrets")),
		Downloads:   fake,
		Folders:     map[string]string{"$GAMES": filepath.Join(base, "games")},
	})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(host.Shutdown)

	source := filepath.Join(t.TempDir(), "fixture.llplugin")
	writeFixturePackageWith(t, source, "0.1.0", perms)
	if _, err := host.Install(context.Background(), InstallRequest{
		Source: source, AllowUnsigned: true, AcceptedPermissions: PermissionSummary(perms),
	}); err != nil {
		t.Fatal(err)
	}
	return host, fake
}

func TestFixturePluginDownloadHintsReachTheDownloader(t *testing.T) {
	host, fake := newFixtureDownloadHost(t, Permissions{Network: []string{"files.example"}, FS: []string{"$GAMES"}})
	id, err := NewRegistry(host).StartDownload(context.Background(), "fixture", map[string]any{"source": "fixture"}, 9)
	if err != nil {
		t.Fatalf("StartDownload: %v", err)
	}
	if id != 42 {
		t.Fatalf("download id = %d, want 42", id)
	}
	got := fake.last
	if got.GameID != 9 || got.URL != "https://files.example/game.zip" || got.Filename != "game.zip" ||
		got.Headers["X-Token"] != "fixture" || got.Root != contract.RootGames ||
		got.Subfolder != "Team/Demo" || !got.Install || got.InstallSubfolder != "Pack" ||
		got.DeleteArchive == nil || *got.DeleteArchive {
		t.Fatalf("queued request = %+v", got)
	}
}

func TestFixturePluginDownloadHintsNeedGamesGrant(t *testing.T) {
	host, fake := newFixtureDownloadHost(t, Permissions{Network: []string{"files.example"}})
	_, err := NewRegistry(host).StartDownload(context.Background(), "fixture", map[string]any{"source": "fixture"}, 9)
	expectCode(t, err, CodePermissionDenied)
	if fake.last.URL != "" {
		t.Fatalf("a denied prepare reached the downloader: %+v", fake.last)
	}
}
