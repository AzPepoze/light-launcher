package appsvc

import (
	"bytes"
	"debug/pe"
	"encoding/binary"
	"errors"
	"image/png"
	"io"
)

// ============================
// Config
// ============================

const (
	maxIconBytes     = 1 << 20
	maxIconSide      = 256
	grpIconDirHeader = 6
	grpIconEntrySize = 14
	grpIconIDOffset  = 12
)

var (
	errNoIconGroup = errors.New("executable has no icon group")
	errNoIconFrame = errors.New("icon group has no usable frame")
	errBadIconDir  = errors.New("icon group header is not an icon directory")
)

// ============================
// Types
// ============================

// iconFrame is one image listed in an executable's icon group.
type iconFrame struct {
	id     uint32
	width  int
	height int
}

// ============================
// Main logic
// ============================

// readExeIconPNG returns the largest icon frame of a PE file, up to 256 pixels, as PNG bytes.
// PNG frames are returned as stored. Other frames are decoded from their DIB form and re-encoded.
func readExeIconPNG(r io.ReaderAt) (out []byte, err error) {
	defer func() {
		// debug/pe is not hardened against every corrupt file, so a bad file is treated as having no icon.
		if recover() != nil {
			out, err = nil, errBadIconDir
		}
	}()

	file, err := pe.NewFile(r)
	if err != nil {
		return nil, err
	}
	table, ok := newResourceTable(r, file)
	if !ok {
		return nil, errNoIconGroup
	}
	group, ok := table.leaf(rtGroupIcon, 0, true, maxIconBytes)
	if !ok {
		return nil, errNoIconGroup
	}
	frame, err := largestIconFrame(group)
	if err != nil {
		return nil, err
	}
	data, ok := table.leaf(rtIcon, frame.id, false, maxIconBytes)
	if !ok {
		return nil, errNoIconFrame
	}
	if bytes.HasPrefix(data, pngSignature) {
		return data, nil
	}
	return encodeDIBIconPNG(data)
}

// largestIconFrame reads the GRPICONDIR table and returns the frame with the largest area.
// A stored size of 0 means 256 pixels.
func largestIconFrame(group []byte) (iconFrame, error) {
	if len(group) < grpIconDirHeader || binary.LittleEndian.Uint16(group[2:]) != 1 {
		return iconFrame{}, errBadIconDir
	}
	count := int(binary.LittleEndian.Uint16(group[4:]))
	var best iconFrame
	found := false
	for i := range count {
		at := grpIconDirHeader + i*grpIconEntrySize
		if at+grpIconEntrySize > len(group) {
			break
		}
		frame := iconFrame{
			id:     uint32(binary.LittleEndian.Uint16(group[at+grpIconIDOffset:])),
			width:  iconSideSize(group[at]),
			height: iconSideSize(group[at+1]),
		}
		if !found || frame.width*frame.height > best.width*best.height {
			best = frame
			found = true
		}
	}
	if !found {
		return iconFrame{}, errNoIconFrame
	}
	return best, nil
}

// iconSideSize maps the one-byte size of a group entry to pixels, where 0 means 256.
func iconSideSize(value byte) int {
	if value == 0 {
		return maxIconSide
	}
	return int(value)
}

func encodeDIBIconPNG(data []byte) ([]byte, error) {
	img, err := decodeDIBIcon(data)
	if err != nil {
		return nil, err
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}
