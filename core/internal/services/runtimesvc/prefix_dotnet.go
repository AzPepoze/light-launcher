package runtimesvc

import (
	"bufio"
	"debug/pe"
	"errors"
	"os"
	"path/filepath"
	"strings"

	"light-launcher/core/internal/api"
	"light-launcher/core/internal/config"
)

const (
	clrHeaderDirectoryIndex = 14 // IMAGE_DIRECTORY_ENTRY_COM_DESCRIPTOR
	userRegFileName         = "user.reg"
	dllOverridesSection     = `[Software\\Wine\\DllOverrides]`
	dotNetMissingCode       = "dotnet_missing"
)

var (
	errDotNetMissing  = api.WithCode(errors.New(".NET Framework 4.8 is missing in this prefix. Install it from the prefix's Components, then launch again."), dotNetMissingCode)
	nativeMscoreeKeys = []string{`"*mscoree"="native"`, `"mscoree"="native"`}
)

// CheckDotNetReady returns an error coded "dotnet_missing" when a .NET exe would fail in this prefix.
// Wine maps mscoree to native, but the prefix has no .NET Framework to load, so the game exits with no message.
func CheckDotNetReady(prefixPath string, exePath string) error {
	resolvedPrefix := config.ExpandPath(prefixPath)
	return dotNetReadyError(
		isDotNetExe(config.ExpandPath(exePath)),
		prefixForcesNativeMscoree(resolvedPrefix),
		hasNativeMscoree(resolvedPrefix),
		hasPresentationFramework(resolvedPrefix),
	)
}

// dotNetReadyError is the launch decision: a .NET exe with a native mscoree override is blocked unless the prefix has a real mscoree.dll and WPF.
func dotNetReadyError(isDotNet bool, forcesNative bool, hasMscoree bool, hasFramework bool) error {
	if isDotNet && forcesNative && !(hasMscoree && hasFramework) {
		return errDotNetMissing
	}
	return nil
}

// isDotNetExe reports whether the PE file has a CLR runtime header. Any read or parse error counts as not .NET.
func isDotNetExe(path string) bool {
	file, err := pe.Open(path)
	if err != nil {
		return false
	}
	defer file.Close()
	switch header := file.OptionalHeader.(type) {
	case *pe.OptionalHeader32:
		return clrDirectoryPresent(header.DataDirectory[:])
	case *pe.OptionalHeader64:
		return clrDirectoryPresent(header.DataDirectory[:])
	}
	return false
}

func clrDirectoryPresent(directories []pe.DataDirectory) bool {
	return len(directories) > clrHeaderDirectoryIndex && directories[clrHeaderDirectoryIndex].VirtualAddress != 0
}

// prefixForcesNativeMscoree reads user.reg and reports whether the DllOverrides section maps mscoree to native.
func prefixForcesNativeMscoree(resolvedPrefix string) bool {
	file, err := os.Open(filepath.Join(resolvedPrefix, userRegFileName))
	if err != nil {
		return false
	}
	defer file.Close()

	inSection := false
	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if strings.HasPrefix(line, "[") {
			inSection = strings.HasPrefix(line, dllOverridesSection)
			continue
		}
		if inSection && isNativeMscoreeKey(line) {
			return true
		}
	}
	return false
}

func isNativeMscoreeKey(line string) bool {
	for _, key := range nativeMscoreeKeys {
		if strings.EqualFold(line, key) {
			return true
		}
	}
	return false
}
