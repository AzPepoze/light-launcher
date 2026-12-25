package downloads

import (
	"strings"
	"testing"
)

const sevenZipListing = `Path = game.7z
Type = 7z

----------
Path = game/a.txt
Size = 9

Path = game/b.txt
Size = 11
`

func TestSevenZipListingWorksWithBothLineEndings(t *testing.T) {
	windowsListing := strings.ReplaceAll(sevenZipListing, "\n", "\r\n")
	for name, listing := range map[string]string{"unix": sevenZipListing, "windows": windowsListing} {
		total, err := checkSevenZipListing(listing)
		if err != nil || total != 20 {
			t.Errorf("%s: total = %d, %v; want 20", name, total, err)
		}
	}
}

func TestSevenZipListingRefusesEscapingPaths(t *testing.T) {
	escaping := strings.Replace(sevenZipListing, "game/b.txt", `..\..\b.txt`, 1)
	for name, listing := range map[string]string{"unix": escaping, "windows": strings.ReplaceAll(escaping, "\n", "\r\n")} {
		if _, err := checkSevenZipListing(listing); err == nil {
			t.Errorf("%s: a path outside the target folder was accepted", name)
		}
	}
}
