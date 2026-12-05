package appsvc

import (
	"debug/pe"
	"encoding/binary"
	"io"
)

// ============================
// Config
// ============================

const (
	imageDirectoryEntryResource = 2
	rtIcon                      = 3
	rtGroupIcon                 = 14
	rtVersion                   = 16
	resourceDirHeaderSize       = 16
	resourceEntrySize           = 8
	resourceDataEntrySize       = 16
	maxResourceEntries          = 256
	resourceIsDirectory         = 0x80000000
	resourceIsNamed             = 0x80000000
)

// ============================
// Types
// ============================

// resourceTable reads the resource directory of a PE file. Offsets inside it are relative to root.
type resourceTable struct {
	r    io.ReaderAt
	file *pe.File
	root uint32
}

// resourceEntry is one row of a resource directory: a child directory or a data entry.
type resourceEntry struct {
	id     uint32
	offset uint32
	isDir  bool
	named  bool
}

// ============================
// Main logic
// ============================

func newResourceTable(r io.ReaderAt, file *pe.File) (resourceTable, bool) {
	dirs, ok := dataDirectories(file)
	if !ok {
		return resourceTable{}, false
	}
	entry := dirs[imageDirectoryEntryResource]
	if entry.VirtualAddress == 0 || entry.Size == 0 {
		return resourceTable{}, false
	}
	return resourceTable{r: r, file: file, root: entry.VirtualAddress}, true
}

func dataDirectories(file *pe.File) ([16]pe.DataDirectory, bool) {
	switch header := file.OptionalHeader.(type) {
	case *pe.OptionalHeader32:
		return header.DataDirectory, true
	case *pe.OptionalHeader64:
		return header.DataDirectory, true
	default:
		return [16]pe.DataDirectory{}, false
	}
}

// leaf returns the data of the resource of type typeID and name nameID, first language.
// With anyName it takes the first name, even a named one. Data larger than maxBytes is refused.
func (t resourceTable) leaf(typeID, nameID uint32, anyName bool, maxBytes uint32) ([]byte, bool) {
	typeEntry, ok := t.child(0, typeID, false)
	if !ok || !typeEntry.isDir {
		return nil, false
	}
	nameEntry, ok := t.child(typeEntry.offset, nameID, anyName)
	if !ok || !nameEntry.isDir {
		return nil, false
	}
	langEntry, ok := t.child(nameEntry.offset, 0, true)
	if !ok || langEntry.isDir {
		return nil, false
	}
	return t.leafData(langEntry.offset, maxBytes)
}

// child finds an entry by id in the directory at rel. With anyID it takes the first entry, named or not.
func (t resourceTable) child(rel, id uint32, anyID bool) (resourceEntry, bool) {
	entries, ok := t.entries(rel)
	if !ok {
		return resourceEntry{}, false
	}
	for _, entry := range entries {
		if anyID || (!entry.named && entry.id == id) {
			return entry, true
		}
	}
	return resourceEntry{}, false
}

func (t resourceTable) entries(rel uint32) ([]resourceEntry, bool) {
	header, ok := t.readRVA(t.root+rel, resourceDirHeaderSize)
	if !ok {
		return nil, false
	}
	count := int(binary.LittleEndian.Uint16(header[12:])) + int(binary.LittleEndian.Uint16(header[14:]))
	count = min(count, maxResourceEntries)
	raw, ok := t.readRVA(t.root+rel+resourceDirHeaderSize, uint32(count*resourceEntrySize))
	if !ok {
		return nil, false
	}
	entries := make([]resourceEntry, count)
	for i := range entries {
		row := raw[i*resourceEntrySize:]
		id := binary.LittleEndian.Uint32(row)
		offset := binary.LittleEndian.Uint32(row[4:])
		entries[i] = resourceEntry{
			id:     id &^ resourceIsNamed,
			offset: offset &^ resourceIsDirectory,
			isDir:  offset&resourceIsDirectory != 0,
			named:  id&resourceIsNamed != 0,
		}
	}
	return entries, true
}

// leafData reads the bytes of the data entry at rel, if it is a sane size.
func (t resourceTable) leafData(rel, maxBytes uint32) ([]byte, bool) {
	entry, ok := t.readRVA(t.root+rel, resourceDataEntrySize)
	if !ok {
		return nil, false
	}
	dataRVA := binary.LittleEndian.Uint32(entry)
	size := binary.LittleEndian.Uint32(entry[4:])
	if size == 0 || size > maxBytes {
		return nil, false
	}
	return t.readRVA(dataRVA, size)
}

// readRVA reads n bytes at a relative virtual address, or reports false when they are not in the file.
func (t resourceTable) readRVA(rva, n uint32) ([]byte, bool) {
	offset, ok := rvaToFileOffset(t.file, rva)
	if !ok {
		return nil, false
	}
	buf := make([]byte, n)
	got, _ := t.r.ReadAt(buf, offset)
	if got < len(buf) {
		return nil, false
	}
	return buf, true
}

// rvaToFileOffset maps a relative virtual address to its place in the file through the section table.
func rvaToFileOffset(file *pe.File, rva uint32) (int64, bool) {
	for _, section := range file.Sections {
		size := max(section.VirtualSize, section.Size)
		if rva >= section.VirtualAddress && rva-section.VirtualAddress < size {
			return int64(section.Offset) + int64(rva-section.VirtualAddress), true
		}
	}
	return 0, false
}
