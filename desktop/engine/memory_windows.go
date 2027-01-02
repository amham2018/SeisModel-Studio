package engine

import (
	"unsafe"

	"golang.org/x/sys/windows"
)

var status = windows.NewLazySystemDLL("kernel32.dll").NewProc("GlobalMemoryStatusEx")

// Memory of the computer and the free part of it, in bytes.
func memory() (total, free float64) {
	m := struct {
		size, load uint32
		n          [7]uint64
	}{size: 64}
	if ok, _, _ := status.Call(uintptr(unsafe.Pointer(&m))); ok == 0 {
		return 0, 0
	}
	return float64(m.n[0]), float64(m.n[1])
}
