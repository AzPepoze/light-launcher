package library

import (
	"context"
	"crypto/sha1"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// Cover and screenshot cache. Images are stored as downloaded, without re-encoding.

const (
	defaultCoverMaxBytes = 32 << 20
	defaultCoverTimeout  = 120 * time.Second
	coverConnectTimeout  = 15 * time.Second
	coverHeaderTimeout   = 30 * time.Second
	maxScreenshots       = 8
	userAgentString      = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
)

var (
	imageExtByType = map[string]string{
		"image/jpeg": ".jpg",
		"image/png":  ".png",
		"image/webp": ".webp",
		"image/gif":  ".gif",
		"image/avif": ".avif",
	}
	imageExtInURL = regexp.MustCompile(`(?i)\.(jpe?g|png|webp|gif|avif)(?:[?#]|$)`)
	cacheExts     = []string{".jpg", ".png", ".webp", ".gif", ".avif"}
)

type mediaCache struct {
	dir         string
	client      *http.Client
	coverLimits func() (int64, time.Duration)
}

// newMediaCache returns a cache in dir. limits is read on every download; nil means the defaults.
func newMediaCache(dir string, limits func() (int64, time.Duration)) *mediaCache {
	return &mediaCache{dir: dir, client: newImageClient(), coverLimits: limits}
}

// newImageClient has no overall timeout, so a large cover can finish. Each download gets its own
// deadline. Connecting and waiting for headers still fail fast.
func newImageClient() *http.Client {
	transport := http.DefaultTransport.(*http.Transport).Clone()
	transport.DialContext = (&net.Dialer{Timeout: coverConnectTimeout}).DialContext
	transport.TLSHandshakeTimeout = coverConnectTimeout
	transport.ResponseHeaderTimeout = coverHeaderTimeout
	return &http.Client{Transport: transport}
}

// limits returns the largest cover size in bytes and the time one download may take.
func (m *mediaCache) limits() (int64, time.Duration) {
	if m.coverLimits == nil {
		return defaultCoverMaxBytes, defaultCoverTimeout
	}
	return m.coverLimits()
}

// cacheImage returns the media-relative path of an image, downloading it once. kind is "covers" or "screenshots".
func (m *mediaCache) cacheImage(ctx context.Context, rawURL, kind string) (string, error) {
	if !isHTTPURL(rawURL) {
		return "", fmt.Errorf("not an http url: %s", rawURL)
	}
	if m.dir == "" {
		return "", errors.New("media folder is not set")
	}
	hash := urlHash(rawURL)
	if cached := m.findCached(kind, hash); cached != "" {
		return cached, nil
	}
	body, contentType, err := m.fetch(ctx, rawURL)
	if err != nil {
		return "", err
	}
	return m.store(kind, hash, imageExt(rawURL, contentType), body)
}

// adoptFile returns a media-relative cover path. A file already in the media folder is kept. An image
// outside it is copied into the covers cache, so a stored path never points at another folder.
func (m *mediaCache) adoptFile(path string) (string, error) {
	if rel, ok := m.relPath(path); ok {
		return rel, nil
	}
	if m.dir == "" {
		return "", errors.New("media folder is not set")
	}
	hash := urlHash("file:" + path)
	if cached := m.findCached("covers", hash); cached != "" {
		return cached, nil
	}
	maxBytes, _ := m.limits()
	body, err := readImageFile(path, maxBytes)
	if err != nil {
		return "", err
	}
	return m.store("covers", hash, imageExt(path, http.DetectContentType(body)), body)
}

// readImageFile reads a local file that must be a non-empty image no larger than maxBytes.
func readImageFile(path string, maxBytes int64) ([]byte, error) {
	info, err := os.Stat(path)
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() || info.Size() == 0 || info.Size() > maxBytes {
		return nil, errors.New("file is not a usable image")
	}
	body, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	if !strings.HasPrefix(http.DetectContentType(body), "image/") {
		return nil, fmt.Errorf("not an image: %s", path)
	}
	return body, nil
}

// store writes image bytes to kind/hash+ext in the media folder and returns the media-relative path.
func (m *mediaCache) store(kind, hash, ext string, body []byte) (string, error) {
	rel := path.Join(kind, hash+ext)
	file, ok := m.abs(rel)
	if !ok {
		return "", errors.New("media folder is not set")
	}
	if err := os.MkdirAll(filepath.Dir(file), 0o755); err != nil {
		return "", err
	}
	if err := os.WriteFile(file, body, 0o644); err != nil {
		return "", err
	}
	return rel, nil
}

// abs resolves a stored media-relative path to a file in the media folder. It rejects absolute
// paths and any path that leaves the folder, so a stored value can never point elsewhere.
func (m *mediaCache) abs(rel string) (string, bool) {
	if m.dir == "" || rel == "" || filepath.IsAbs(rel) {
		return "", false
	}
	clean := path.Clean(rel)
	if clean == "." || clean == ".." || strings.HasPrefix(clean, "../") {
		return "", false
	}
	return filepath.Join(m.dir, filepath.FromSlash(clean)), true
}

// localPath returns a stored cover path when it is a valid media-relative path, or nil.
func (m *mediaCache) localPath(rel *string) *string {
	if rel == nil {
		return nil
	}
	if _, ok := m.abs(*rel); !ok {
		return nil
	}
	return rel
}

// localPaths returns the cached path of every image relative to the media folder, or nil per missing file.
func (m *mediaCache) localPaths(urls []string, kind string) []*string {
	out := make([]*string, len(urls))
	for i, rawURL := range urls {
		if rel, ok := m.cachedFile(rawURL, kind); ok {
			out[i] = &rel
		}
	}
	return out
}

// cachedFile returns the media-relative path of a cached image URL, or false when it is not on disk.
func (m *mediaCache) cachedFile(rawURL, kind string) (string, bool) {
	if m.dir == "" || !isHTTPURL(rawURL) {
		return "", false
	}
	rel := m.findCached(kind, urlHash(rawURL))
	return rel, rel != ""
}

// relPath returns path relative to the media folder, with slashes, or false when path is outside it.
func (m *mediaCache) relPath(file string) (string, bool) {
	if m.dir == "" {
		return "", false
	}
	rel, err := filepath.Rel(m.dir, file)
	if err != nil || rel == "." || rel == ".." || filepath.IsAbs(rel) ||
		strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return "", false
	}
	return filepath.ToSlash(rel), true
}

func (m *mediaCache) fetch(ctx context.Context, rawURL string) ([]byte, string, error) {
	maxBytes, timeout := m.limits()
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
	if err != nil {
		return nil, "", err
	}
	req.Header.Set("User-Agent", userAgentString)
	if parsed, err := url.Parse(rawURL); err == nil {
		req.Header.Set("Referer", parsed.Scheme+"://"+parsed.Host+"/")
	}
	res, err := m.client.Do(req)
	if err != nil {
		return nil, "", err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, "", fmt.Errorf("image request failed: %s", res.Status)
	}
	contentType := res.Header.Get("Content-Type")
	if contentType != "" && !strings.HasPrefix(contentType, "image/") {
		return nil, "", fmt.Errorf("not an image: %s", contentType)
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, maxBytes+1))
	if err != nil {
		return nil, "", err
	}
	if int64(len(body)) > maxBytes {
		return nil, "", fmt.Errorf("image is larger than %d MB (change it in Settings > Library covers)", maxBytes>>20)
	}
	if len(body) == 0 {
		return nil, "", errors.New("image is empty")
	}
	return body, contentType, nil
}

// findCached returns the media-relative path of a cached file for a URL hash, whatever its extension.
func (m *mediaCache) findCached(kind, hash string) string {
	for _, ext := range cacheExts {
		rel := path.Join(kind, hash+ext)
		if file, ok := m.abs(rel); ok {
			if _, err := os.Stat(file); err == nil {
				return rel
			}
		}
	}
	return ""
}

func imageExt(rawURL, contentType string) string {
	if ext, ok := imageExtByType[contentType]; ok {
		return ext
	}
	if match := imageExtInURL.FindStringSubmatch(rawURL); match != nil {
		ext := "." + strings.ToLower(match[1])
		if ext == ".jpeg" {
			return ".jpg"
		}
		return ext
	}
	return ".jpg"
}

func isHTTPURL(rawURL string) bool {
	lower := strings.ToLower(rawURL)
	return strings.HasPrefix(lower, "http://") || strings.HasPrefix(lower, "https://")
}

func urlHash(rawURL string) string {
	sum := sha1.Sum([]byte(rawURL))
	return hex.EncodeToString(sum[:])[:20]
}

// AttachCover caches the game cover and stores its local path on the row.
func (l *Library) AttachCover(ctx context.Context, game Game) (Game, error) {
	if game.CoverURL == nil || game.CoverPath != nil {
		return game, nil
	}
	rel, err := l.media.cacheImage(ctx, *game.CoverURL, "covers")
	if err != nil {
		return game, err
	}
	return l.Patch(ctx, game.ID, Patch{CoverPath: &rel})
}

// setCoverFile stores the cover file of a game. A file outside the media folder is copied in first.
func (l *Library) setCoverFile(ctx context.Context, id int64, path string) (Game, error) {
	rel, err := l.media.adoptFile(path)
	if err != nil {
		return Game{}, err
	}
	return l.Patch(ctx, id, Patch{CoverPath: &rel})
}

// CoverFile returns the cached cover of a game, when the file is on disk inside the media folder.
func (l *Library) CoverFile(id int64) (string, bool) {
	game, err := l.Get(context.Background(), id)
	if err != nil || game.CoverPath == nil {
		return "", false
	}
	file, ok := l.media.abs(*game.CoverPath)
	if !ok {
		return "", false
	}
	if _, err := os.Stat(file); err != nil {
		return "", false
	}
	return file, true
}

// ScreenshotFile returns the cached screenshot at index, when the file is on disk inside the media folder.
func (l *Library) ScreenshotFile(id int64, index int) (string, bool) {
	game, err := l.Get(context.Background(), id)
	if err != nil || index < 0 || index >= len(game.Screenshots) {
		return "", false
	}
	rel, ok := l.media.cachedFile(game.Screenshots[index], "screenshots")
	if !ok {
		return "", false
	}
	return l.media.abs(rel)
}

// CacheScreenshots downloads up to eight screenshots. Failures are logged and skipped.
func (l *Library) CacheScreenshots(ctx context.Context, game Game) {
	shots := game.Screenshots
	if len(shots) > maxScreenshots {
		shots = shots[:maxScreenshots]
	}
	for _, shot := range shots {
		if _, err := l.media.cacheImage(ctx, shot, "screenshots"); err != nil {
			warnUnlessStopped(ctx, "screenshot %s: %v", shot, err)
		}
	}
}
