package appsvc

import (
	"debug/pe"
	"encoding/binary"
	"io"
	"strings"
	"unicode/utf16"
)

const (
	maxVersionBytes        = 64 << 10
	maxVersionDepth        = 8
	versionBlockHeaderSize = 6
)

// versionStrings holds the names an executable declares in its VERSIONINFO resource.
type versionStrings struct {
	productName     string
	fileDescription string
}

// readVersionStrings reads ProductName and FileDescription from the executable's version resource.
// It returns empty strings for files that are not PE files, have no version resource or are corrupt.
func readVersionStrings(r io.ReaderAt) (out versionStrings) {
	defer func() {
		// debug/pe is not hardened against every corrupt file, so a bad file is treated as having no names.
		if recover() != nil {
			out = versionStrings{}
		}
	}()

	file, err := pe.NewFile(r)
	if err != nil {
		return versionStrings{}
	}
	table, ok := newResourceTable(r, file)
	if !ok {
		return versionStrings{}
	}
	data, ok := table.leaf(rtVersion, 0, true, maxVersionBytes)
	if !ok {
		return versionStrings{}
	}
	collectVersionStrings(data, &out, 0)
	return out
}

// collectVersionStrings walks the VERSIONINFO tree and keeps the first non-empty ProductName and FileDescription.
func collectVersionStrings(data []byte, out *versionStrings, depth int) {
	if depth > maxVersionDepth {
		return
	}
	for pos := 0; pos < len(data); {
		block, ok := readVersionBlock(data, pos)
		if !ok {
			return
		}
		if block.isText {
			out.keep(block.key, block.text())
		}
		collectVersionStrings(block.children, out, depth+1)
		pos = block.next
	}
}

// keep stores a version string under its key when that field is still empty.
func (v *versionStrings) keep(key, text string) {
	text = strings.TrimSpace(text)
	if text == "" {
		return
	}
	switch key {
	case "ProductName":
		v.productName = firstNonEmpty(v.productName, text)
	case "FileDescription":
		v.fileDescription = firstNonEmpty(v.fileDescription, text)
	}
}

func firstNonEmpty(values ...string) string {
	for _, value := range values {
		if value != "" {
			return value
		}
	}
	return ""
}

// versionBlock is one node of the VERSIONINFO tree.
type versionBlock struct {
	key      string
	isText   bool
	value    []byte
	children []byte
	next     int
}

// text returns the value of a text block as a string.
func (b versionBlock) text() string {
	text, _, _ := readUTF16Z(b.value)
	return text
}

// readVersionBlock reads the block at start. Blocks are 4-byte aligned, so next is the start of the sibling.
func readVersionBlock(data []byte, start int) (versionBlock, bool) {
	if start+versionBlockHeaderSize > len(data) {
		return versionBlock{}, false
	}
	length := int(binary.LittleEndian.Uint16(data[start:]))
	valueLen := int(binary.LittleEndian.Uint16(data[start+2:]))
	isText := binary.LittleEndian.Uint16(data[start+4:]) == 1
	if length < versionBlockHeaderSize || start+length > len(data) {
		return versionBlock{}, false
	}
	block := data[start : start+length]

	key, end, ok := readUTF16Z(block[versionBlockHeaderSize:])
	if !ok {
		return versionBlock{}, false
	}
	valueStart := align4(versionBlockHeaderSize + end)
	valueBytes := valueLen
	if isText {
		valueBytes = valueLen * 2
	}
	if valueStart+valueBytes > len(block) {
		return versionBlock{}, false
	}
	childStart := min(align4(valueStart+valueBytes), len(block))
	return versionBlock{
		key:      key,
		isText:   isText,
		value:    block[valueStart : valueStart+valueBytes],
		children: block[childStart:],
		next:     align4(start + length),
	}, true
}

// readUTF16Z decodes a zero-terminated UTF-16 little-endian string. It returns the string and the bytes used, including the terminator.
func readUTF16Z(b []byte) (string, int, bool) {
	units := make([]uint16, 0, 32)
	for i := 0; i+1 < len(b); i += 2 {
		unit := binary.LittleEndian.Uint16(b[i:])
		if unit == 0 {
			return string(utf16.Decode(units)), i + 2, true
		}
		units = append(units, unit)
	}
	return "", 0, false
}

func align4(n int) int {
	return (n + 3) &^ 3
}
