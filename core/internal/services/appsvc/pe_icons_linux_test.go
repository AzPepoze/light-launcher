package appsvc

import (
	"bytes"
	"context"
	"encoding/binary"
	"image"
	"image/color"
	"image/png"
	"os"
	"path/filepath"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

const testLangID = 0x409

// testLeaf is one resource: its type, its name id and its bytes.
type testLeaf struct {
	typeID uint32
	nameID uint32
	data   []byte
}

// testResourceSection lays out a three-level resource tree (type, name, language) for the leaves.
// Leaves are grouped by type in the order their types first appear.
func testResourceSection(leaves []testLeaf) []byte {
	var types []uint32
	byType := map[uint32][]testLeaf{}
	for _, leaf := range leaves {
		if _, seen := byType[leaf.typeID]; !seen {
			types = append(types, leaf.typeID)
		}
		byType[leaf.typeID] = append(byType[leaf.typeID], leaf)
	}
	var grouped []testLeaf
	for _, typeID := range types {
		grouped = append(grouped, byType[typeID]...)
	}

	offset := resourceDirHeaderSize + resourceEntrySize*len(types)
	typeDirAt := make([]int, len(types))
	for i, typeID := range types {
		typeDirAt[i] = offset
		offset += resourceDirHeaderSize + resourceEntrySize*len(byType[typeID])
	}
	nameDirAt := make([]int, len(grouped))
	for i := range grouped {
		nameDirAt[i] = offset
		offset += resourceDirHeaderSize + resourceEntrySize
	}
	dataEntryAt := make([]int, len(grouped))
	for i := range grouped {
		dataEntryAt[i] = offset
		offset += resourceDataEntrySize
	}
	dataAt := make([]int, len(grouped))
	for i, leaf := range grouped {
		dataAt[i] = offset
		offset += len(leaf.data)
	}

	res := make([]byte, offset)
	typeEntries := make([]dirEntry, len(types))
	for i, typeID := range types {
		typeEntries[i] = dirEntry{id: typeID, offset: uint32(typeDirAt[i]) | resourceIsDirectory}
	}
	putDirEntries(res, 0, typeEntries)
	index := 0
	for i, typeID := range types {
		names := make([]dirEntry, len(byType[typeID]))
		for j, leaf := range byType[typeID] {
			names[j] = dirEntry{id: leaf.nameID, offset: uint32(nameDirAt[index+j]) | resourceIsDirectory}
		}
		putDirEntries(res, typeDirAt[i], names)
		index += len(names)
	}
	for i, leaf := range grouped {
		putDirEntries(res, nameDirAt[i], []dirEntry{{id: testLangID, offset: uint32(dataEntryAt[i])}})
		binary.LittleEndian.PutUint32(res[dataEntryAt[i]:], uint32(testSectionRVA+dataAt[i]))
		binary.LittleEndian.PutUint32(res[dataEntryAt[i]+4:], uint32(len(leaf.data)))
		copy(res[dataAt[i]:], leaf.data)
	}
	return res
}

type dirEntry struct {
	id     uint32
	offset uint32
}

func putDirEntries(res []byte, at int, entries []dirEntry) {
	binary.LittleEndian.PutUint16(res[at+14:], uint16(len(entries)))
	for i, entry := range entries {
		binary.LittleEndian.PutUint32(res[at+resourceDirHeaderSize+i*resourceEntrySize:], entry.id)
		binary.LittleEndian.PutUint32(res[at+resourceDirHeaderSize+i*resourceEntrySize+4:], entry.offset)
	}
}

// testGroupIcon builds a GRPICONDIR with one entry per frame. Each frame is (width, height, resource id).
func testGroupIcon(frames ...[3]uint32) []byte {
	group := []byte{0, 0, 1, 0, byte(len(frames)), 0}
	for _, frame := range frames {
		entry := make([]byte, grpIconEntrySize)
		entry[0], entry[1] = byte(frame[0]), byte(frame[1])
		binary.LittleEndian.PutUint16(entry[4:], 1)
		binary.LittleEndian.PutUint16(entry[6:], 32)
		binary.LittleEndian.PutUint16(entry[grpIconIDOffset:], uint16(frame[2]))
		group = append(group, entry...)
	}
	return group
}

// testDIB builds an icon frame in DIB form: a 32-bit BITMAPINFOHEADER, BGRA pixels and a 1-bit AND mask.
// Rows are bottom-up; pixels and mask are given top-down and converted here.
func testDIB(width, height int, pixels func(x, y int) [4]byte, transparent func(x, y int) bool) []byte {
	header := make([]byte, dibMinHeaderSize)
	binary.LittleEndian.PutUint32(header, dibMinHeaderSize)
	binary.LittleEndian.PutUint32(header[4:], uint32(width))
	binary.LittleEndian.PutUint32(header[8:], uint32(height*2))
	binary.LittleEndian.PutUint16(header[12:], 1)
	binary.LittleEndian.PutUint16(header[14:], 32)

	var xor, and []byte
	xorStride := rowStride(width, 32)
	andStride := rowStride(width, 1)
	for y := height - 1; y >= 0; y-- {
		row := make([]byte, xorStride)
		maskRow := make([]byte, andStride)
		for x := range width {
			p := pixels(x, y)
			copy(row[x*4:], []byte{p[0], p[1], p[2], p[3]})
			if transparent(x, y) {
				maskRow[x/8] |= 0x80 >> (x % 8)
			}
		}
		xor = append(xor, row...)
		and = append(and, maskRow...)
	}
	return append(append(header, xor...), and...)
}

func testPNG(t *testing.T, side int) []byte {
	t.Helper()
	img := image.NewNRGBA(image.Rect(0, 0, side, side))
	img.SetNRGBA(0, 0, color.NRGBA{R: 200, G: 10, B: 10, A: 255})
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func TestReadExeIconPNGReturnsLargestPNGFrameAsStored(t *testing.T) {
	small := testDIB(4, 4, func(x, y int) [4]byte { return [4]byte{1, 2, 3, 255} }, func(x, y int) bool { return false })
	large := testPNG(t, 24)
	res := testResourceSection([]testLeaf{
		{typeID: rtGroupIcon, nameID: 1, data: testGroupIcon([3]uint32{4, 4, 1}, [3]uint32{24, 24, 2})},
		{typeID: rtIcon, nameID: 1, data: small},
		{typeID: rtIcon, nameID: 2, data: large},
	})

	got, err := readExeIconPNG(bytes.NewReader(testPEFile(res)))
	if err != nil {
		t.Fatalf("readExeIconPNG: %v", err)
	}
	if !bytes.Equal(got, large) {
		t.Fatalf("got %d bytes, want the stored PNG frame of %d bytes", len(got), len(large))
	}
}

func TestReadExeIconPNGDecodesDIBFrameWithMask(t *testing.T) {
	pixels := func(x, y int) [4]byte { return [4]byte{byte(10 * x), byte(10 * y), 99, 0} }
	transparent := func(x, y int) bool { return x == 1 && y == 0 }
	res := testResourceSection([]testLeaf{
		{typeID: rtGroupIcon, nameID: 7, data: testGroupIcon([3]uint32{2, 2, 5})},
		{typeID: rtIcon, nameID: 5, data: testDIB(2, 2, pixels, transparent)},
	})

	data, err := readExeIconPNG(bytes.NewReader(testPEFile(res)))
	if err != nil {
		t.Fatalf("readExeIconPNG: %v", err)
	}
	img, err := png.Decode(bytes.NewReader(data))
	if err != nil {
		t.Fatalf("decode result: %v", err)
	}
	got := func(x, y int) color.NRGBA {
		return color.NRGBAModel.Convert(img.At(x, y)).(color.NRGBA)
	}
	if want := (color.NRGBA{R: 99, G: 0, B: 0, A: 255}); got(0, 0) != want {
		t.Errorf("pixel (0,0) = %v, want %v", got(0, 0), want)
	}
	if got(1, 0).A != 0 {
		t.Errorf("masked pixel (1,0) alpha = %d, want 0", got(1, 0).A)
	}
	if want := (color.NRGBA{R: 99, G: 10, B: 0, A: 255}); got(0, 1) != want {
		t.Errorf("pixel (0,1) = %v, want %v", got(0, 1), want)
	}
}

func TestReadExeIconPNGFailsWithoutIconGroup(t *testing.T) {
	res := testResourceSection([]testLeaf{{typeID: rtVersion, nameID: 1, data: []byte{1, 2, 3, 4}}})
	if _, err := readExeIconPNG(bytes.NewReader(testPEFile(res))); err == nil {
		t.Fatal("a file without an icon group must report an error")
	}
	if _, err := readExeIconPNG(bytes.NewReader([]byte("not a program"))); err == nil {
		t.Fatal("a non-PE file must report an error")
	}
}

func TestExtractExeIconUsesGoReaderAndCachesOnDisk(t *testing.T) {
	t.Setenv("XDG_CACHE_HOME", t.TempDir())
	t.Setenv("PATH", "")
	exe := filepath.Join(t.TempDir(), "synthetic.exe")
	icon := testPNG(t, 8)
	res := testResourceSection([]testLeaf{
		{typeID: rtGroupIcon, nameID: 1, data: testGroupIcon([3]uint32{8, 8, 1})},
		{typeID: rtIcon, nameID: 1, data: icon},
	})
	if err := os.WriteFile(exe, testPEFile(res), 0o644); err != nil {
		t.Fatal(err)
	}

	got, err := extractExeIcon(context.Background(), exe)
	if err != nil {
		t.Fatalf("extractExeIcon: %v", err)
	}
	want := dataURL("image/png", icon)
	if got != want {
		t.Fatalf("icon data URL does not match the stored PNG frame")
	}
	info, err := os.Stat(exe)
	if err != nil {
		t.Fatal(err)
	}
	if _, ok := readCachedIcon(exe, newFileStamp(info)); !ok {
		t.Fatal("extracted icon was not written to the disk cache")
	}
}

func TestFlightGroupRunsOneCallPerKey(t *testing.T) {
	group := newFlightGroup()
	var calls atomic.Int32
	release := make(chan struct{})
	fn := func() (string, error) {
		calls.Add(1)
		<-release
		return "icon", nil
	}

	const callers = 8
	var started, finished sync.WaitGroup
	results := make([]string, callers)
	for i := range callers {
		started.Add(1)
		finished.Add(1)
		go func() {
			defer finished.Done()
			started.Done()
			results[i], _ = group.do("same.exe", fn)
		}()
	}
	started.Wait()
	time.Sleep(20 * time.Millisecond)
	close(release)
	finished.Wait()

	if n := calls.Load(); n != 1 {
		t.Fatalf("extraction ran %d times, want 1", n)
	}
	for i, icon := range results {
		if icon != "icon" {
			t.Errorf("caller %d got %q", i, icon)
		}
	}
}
