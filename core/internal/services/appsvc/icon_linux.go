package appsvc

import (
	"context"
	"os"
	"path/filepath"

	"light-launcher/core/internal/logger"
)

// memoryIcons is the first icon cache, checked before the disk cache.
var memoryIcons = newMemoryIconCache(maxMemoryIcons)

// iconExtractions makes concurrent requests for one executable share a single extraction.
var iconExtractions = newFlightGroup()

// fileStamp identifies one version of a file the way Node's stat does: mtime in milliseconds, plus size.
type fileStamp struct {
	mtimeMs float64
	size    int64
}

func newFileStamp(info os.FileInfo) fileStamp {
	modified := info.ModTime()
	mtimeMs := float64(modified.Unix())*1000 + float64(modified.Nanosecond())/1e6
	return fileStamp{mtimeMs: mtimeMs, size: info.Size()}
}

// extractExeIcon returns the icon of an executable as a data URL, or "" when it has none.
// It checks the memory cache, then the disk cache, and extracts the icon only on a miss.
func extractExeIcon(ctx context.Context, exePath string) (string, error) {
	info, err := os.Stat(exePath)
	if err != nil || !info.Mode().IsRegular() {
		return "", nil
	}
	name := filepath.Base(exePath)
	stamp := newFileStamp(info)

	if icon, ok := memoryIcons.get(exePath, stamp); ok {
		logger.Debug("Icon", "hit memory %s", name)
		return icon, nil
	}
	if icon, ok := readCachedIcon(exePath, stamp); ok {
		if icon != "" {
			memoryIcons.remember(exePath, stamp, icon)
			logger.Debug("Icon", "hit disk %s", name)
		} else {
			logger.Debug("Icon", "hit disk (no icon) %s", name)
		}
		return icon, nil
	}

	logger.Debug("Icon", "miss %s", name)
	return iconExtractions.do(exePath, func() (string, error) {
		return extractAndCacheIcon(ctx, exePath, info, name)
	})
}

// extractAndCacheIcon stores the icon of an executable in the memory and disk caches.
func extractAndCacheIcon(ctx context.Context, exePath string, info os.FileInfo, name string) (string, error) {
	stamp := newFileStamp(info)
	data, mime, format := readIconData(ctx, exePath, name)
	if len(data) == 0 {
		memoryIcons.remember(exePath, stamp, "")
		if err := markCachedMiss(exePath, stamp); err != nil {
			logger.Debug("Icon", "cache write failed: %v", err)
		}
		logger.Debug("Icon", "no icon %s", name)
		return "", nil
	}

	icon := dataURL(mime, data)
	memoryIcons.remember(exePath, stamp, icon)
	if err := writeCachedIcon(exePath, stamp, data, format); err != nil {
		logger.Debug("Icon", "cache write failed: %v", err)
	}
	logger.Debug("Icon", "extracted %s (%d bytes)", name, len(data))
	return icon, nil
}

// readIconData returns the icon bytes with their MIME type and cache format. Empty bytes mean no icon.
// The Go reader runs first. The external tools run only when it finds no icon.
func readIconData(ctx context.Context, exePath, name string) ([]byte, string, string) {
	data, err := readExePNG(exePath)
	if err == nil {
		return data, "image/png", "png"
	}
	logger.Debug("Icon", "go reader found no icon in %s: %v", name, err)
	return extractWithTools(ctx, exePath, name)
}

// readExePNG reads the icon of an executable as PNG bytes with the Go PE reader.
func readExePNG(exePath string) ([]byte, error) {
	file, err := os.Open(exePath)
	if err != nil {
		return nil, err
	}
	defer file.Close()
	return readExeIconPNG(file)
}

// extractWithTools is the fallback for icons the Go reader cannot read. It runs icoextract or wrestool, then ImageMagick.
func extractWithTools(ctx context.Context, exePath, name string) ([]byte, string, string) {
	tempDir, err := os.MkdirTemp("", "light-launcher-icon-")
	if err != nil {
		logger.Debug("Icon", "temp folder failed for %s: %v", name, err)
		return nil, "", ""
	}
	defer func() { _ = os.RemoveAll(tempDir) }()

	icoPath := extractIcoFile(ctx, exePath, tempDir)
	if icoPath == "" {
		return nil, "", ""
	}
	ico, err := os.ReadFile(icoPath)
	if err != nil {
		return nil, "", ""
	}
	return iconPayload(extractIconPNG(ctx, ico, icoPath, tempDir), ico)
}

func iconPayload(png, ico []byte) (data []byte, mime, format string) {
	if png != nil {
		return png, "image/png", "png"
	}
	return ico, "image/x-icon", "ico"
}
