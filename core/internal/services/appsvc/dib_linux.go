package appsvc

import (
	"encoding/binary"
	"errors"
	"image"
	"image/color"
)

// ============================
// Config
// ============================

const (
	dibMinHeaderSize = 40
	dibRGB           = 0
)

var (
	errShortDIB       = errors.New("icon DIB is shorter than its header says")
	errUnsupportedDIB = errors.New("icon DIB uses an unsupported format")
)

// ============================
// Types
// ============================

// dibIcon is an icon frame stored as a DIB: a BITMAPINFOHEADER, an optional palette, the XOR
// pixels and an AND transparency mask. Rows are stored bottom-up and padded to 4 bytes.
type dibIcon struct {
	data      []byte
	width     int
	height    int
	bitCount  int
	palette   []color.NRGBA
	xorStart  int
	xorStride int
	andStart  int
	andStride int
	hasAnd    bool
}

// ============================
// Main logic
// ============================

// decodeDIBIcon decodes a DIB icon frame. Its header height counts both masks, so the image height is half of it.
func decodeDIBIcon(data []byte) (image.Image, error) {
	dib, err := parseDIBIcon(data)
	if err != nil {
		return nil, err
	}
	img := image.NewNRGBA(image.Rect(0, 0, dib.width, dib.height))
	for y := range dib.height {
		row := dib.xorRow(y)
		for x := range dib.width {
			img.SetNRGBA(x, y, dib.color(row, x))
		}
	}
	dib.applyAndMask(img)
	return img, nil
}

func parseDIBIcon(data []byte) (dibIcon, error) {
	if len(data) < dibMinHeaderSize {
		return dibIcon{}, errShortDIB
	}
	headerSize := int(binary.LittleEndian.Uint32(data))
	width := int(int32(binary.LittleEndian.Uint32(data[4:])))
	height := int(int32(binary.LittleEndian.Uint32(data[8:]))) / 2
	bitCount := int(binary.LittleEndian.Uint16(data[14:]))
	compression := binary.LittleEndian.Uint32(data[16:])
	if headerSize < dibMinHeaderSize || headerSize > len(data) {
		return dibIcon{}, errShortDIB
	}
	if compression != dibRGB || !supportedDIBBitCount(bitCount) || !withinIconSide(width) || !withinIconSide(height) {
		return dibIcon{}, errUnsupportedDIB
	}

	dib := dibIcon{data: data, width: width, height: height, bitCount: bitCount, xorStart: headerSize}
	if bitCount <= 8 {
		clrUsed := int(binary.LittleEndian.Uint32(data[32:]))
		colors := clrUsed
		if colors == 0 {
			colors = 1 << bitCount
		}
		if headerSize+colors*4 > len(data) {
			return dibIcon{}, errShortDIB
		}
		dib.palette = readPalette(data[headerSize : headerSize+colors*4])
		dib.xorStart += colors * 4
	}
	dib.xorStride = rowStride(width, bitCount)
	dib.andStart = dib.xorStart + dib.xorStride*height
	dib.andStride = rowStride(width, 1)
	if dib.andStart > len(data) {
		return dibIcon{}, errShortDIB
	}
	dib.hasAnd = dib.andStart+dib.andStride*height <= len(data)
	return dib, nil
}

func supportedDIBBitCount(bitCount int) bool {
	switch bitCount {
	case 1, 4, 8, 24, 32:
		return true
	default:
		return false
	}
}

func withinIconSide(side int) bool {
	return side >= 1 && side <= maxIconSide
}

// rowStride is the byte length of one row of bits, padded to 4 bytes.
func rowStride(width, bitCount int) int {
	return ((width*bitCount + 31) / 32) * 4
}

// readPalette reads BGRA palette entries.
func readPalette(raw []byte) []color.NRGBA {
	palette := make([]color.NRGBA, len(raw)/4)
	for i := range palette {
		entry := raw[i*4:]
		palette[i] = color.NRGBA{R: entry[2], G: entry[1], B: entry[0], A: 255}
	}
	return palette
}

// xorRow returns the pixel bytes of image row y. Image rows are top-down, DIB rows are bottom-up.
func (d dibIcon) xorRow(y int) []byte {
	src := d.height - 1 - y
	start := d.xorStart + src*d.xorStride
	return d.data[start : start+d.xorStride]
}

// color returns the pixel at column x of a row. Only 32-bit pixels carry their own alpha.
func (d dibIcon) color(row []byte, x int) color.NRGBA {
	switch d.bitCount {
	case 32:
		i := x * 4
		return color.NRGBA{R: row[i+2], G: row[i+1], B: row[i], A: row[i+3]}
	case 24:
		i := x * 3
		return color.NRGBA{R: row[i+2], G: row[i+1], B: row[i], A: 255}
	default:
		return d.paletteColor(row, x)
	}
}

func (d dibIcon) paletteColor(row []byte, x int) color.NRGBA {
	perByte := 8 / d.bitCount
	shift := 8 - d.bitCount*(x%perByte+1)
	index := int(row[x/perByte]>>shift) & (1<<d.bitCount - 1)
	if index < len(d.palette) {
		return d.palette[index]
	}
	return color.NRGBA{A: 255}
}

// applyAndMask sets transparency. 32-bit icons that carry their own alpha keep it. Every other
// icon takes its transparency from the AND mask, where a set bit means transparent.
func (d dibIcon) applyAndMask(img *image.NRGBA) {
	if d.bitCount == 32 && hasAlpha(img) {
		return
	}
	for y := range d.height {
		for x := range d.width {
			pixel := img.NRGBAAt(x, y)
			pixel.A = 255
			if d.andBit(y, x) {
				pixel.A = 0
			}
			img.SetNRGBA(x, y, pixel)
		}
	}
}

// andBit reports whether the AND mask makes image pixel (x, y) transparent.
func (d dibIcon) andBit(y, x int) bool {
	if !d.hasAnd {
		return false
	}
	src := d.height - 1 - y
	index := d.andStart + src*d.andStride + x/8
	return (d.data[index]>>(7-x%8))&1 == 1
}

func hasAlpha(img *image.NRGBA) bool {
	for i := 3; i < len(img.Pix); i += 4 {
		if img.Pix[i] != 0 {
			return true
		}
	}
	return false
}
