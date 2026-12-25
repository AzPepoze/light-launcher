//go:build !windows

package store

import "os"

// ReplaceFile moves from over to, replacing it.
func ReplaceFile(from, to string) error {
	return os.Rename(from, to)
}
