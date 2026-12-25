package store

import (
	"errors"
	"os"
	"time"

	"golang.org/x/sys/windows"
)

const (
	replaceTimeout  = 2 * time.Second
	replaceMaxDelay = 50 * time.Millisecond
)

// ReplaceFile moves from over to, replacing it. Windows refuses while another reader or writer has
// the file open, so it tries again for a short time.
func ReplaceFile(from, to string) error {
	deadline := time.Now().Add(replaceTimeout)
	for delay := time.Millisecond; ; delay = min(2*delay, replaceMaxDelay) {
		err := os.Rename(from, to)
		if err == nil || !isFileBusy(err) || time.Now().After(deadline) {
			return err
		}
		time.Sleep(delay)
	}
}

func isFileBusy(err error) bool {
	return errors.Is(err, windows.ERROR_ACCESS_DENIED) || errors.Is(err, windows.ERROR_SHARING_VIOLATION)
}
