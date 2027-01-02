//go:build windows

// Files of the computer for the page. The page never names a path: it gets a number for each file that the user
// chose in a Windows dialog, opened by a double click, or picked from the list of recent files.
package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
	"unsafe"

	"github.com/wailsapp/go-webview2/pkg/edge"
	"golang.org/x/sys/windows"

	"seismodel-desktop/engine"
	"seismodel-desktop/model"
)

const largestPiece = 64 << 20

type known struct {
	path     string
	writable bool
	part     *os.File
}

type recentFile struct {
	Path string `json:"path"`
	Date int64  `json:"date"`
}

// What the program remembers between two starts.
type memory struct {
	Place  *placement   `json:"place,omitempty"`
	Zoom   float64      `json:"zoom,omitempty"`
	Recent []recentFile `json:"recent,omitempty"`
}

type request struct {
	ID    int     `json:"id"`
	Op    string  `json:"op"`
	Name  string  `json:"name"`
	File  string  `json:"file"`
	Index int     `json:"index"`
	Dirty bool    `json:"dirty"`
	Dark  bool    `json:"dark"`
	Value float64 `json:"value"`
}

type fileInfo struct {
	File string `json:"file"`
	Name string `json:"name"`
	Path string `json:"path"`
	Size int64  `json:"size"`
}

var (
	files   = map[string]*known{}
	jobs    []request
	working bool

	comdlg32    = windows.NewLazySystemDLL("comdlg32.dll")
	openDialog  = comdlg32.NewProc("GetOpenFileNameW")
	saveDialog  = comdlg32.NewProc("GetSaveFileNameW")
	shell32     = windows.NewLazySystemDLL("shell32.dll")
	addToRecent = shell32.NewProc("SHAddToRecentDocs")
)

func memoryFile() string { return filepath.Join(browser.DataPath, "program.json") }

func recall() (m memory) {
	if text, err := os.ReadFile(memoryFile()); err == nil {
		json.Unmarshal(text, &m)
	}
	return
}

func keep(change func(*memory)) {
	m := recall()
	change(&m)
	if text, err := json.Marshal(m); err == nil && os.MkdirAll(browser.DataPath, 0o700) == nil {
		name := memoryFile() + "." + strconv.Itoa(os.Getpid())
		if os.WriteFile(name, text, 0o600) != nil || os.Rename(name, memoryFile()) != nil {
			os.Remove(name)
		}
	}
}

func isProject(path string) bool {
	end := strings.ToLower(filepath.Ext(path))
	return end == ".seismodel" || end == ".json"
}

func remember(path string) {
	if !isProject(path) {
		return
	}
	keep(func(m *memory) {
		list := []recentFile{{path, time.Now().UnixMilli()}}
		for _, r := range m.Recent {
			if !strings.EqualFold(r.Path, path) && len(list) < 12 {
				list = append(list, r)
			}
		}
		m.Recent = list
	})
	addToRecent.Call(3, uintptr(unsafe.Pointer(text(path)))) // also the list of the taskbar icon
}

func register(path string, writable bool) fileInfo {
	info := fileInfo{File: strconv.Itoa(len(files) + 1), Name: filepath.Base(path), Path: path}
	if s, err := os.Stat(path); err == nil {
		info.Size = s.Size()
	}
	files[info.File] = &known{path: path, writable: writable}
	return info
}

func registerAll(paths []string) []fileInfo {
	out := []fileInfo{}
	for _, p := range paths {
		if s, err := os.Stat(p); err == nil && s.Mode().IsRegular() {
			if full, err := filepath.Abs(p); err == nil {
				out = append(out, register(full, isProject(full)))
				remember(full)
			}
		}
	}
	return out
}

// The structure of the Windows file dialogs.
type dialog struct {
	size                     uint32
	owner, instance          windows.Handle
	filter, custom           *uint16
	maxCustom, filterIndex   uint32
	file                     *uint16
	maxFile                  uint32
	title                    *uint16
	maxTitle                 uint32
	folder, caption          *uint16
	flags                    uint32
	offset, extension        uint16
	end                      *uint16
	data, hook               uintptr
	template                 *uint16
	reserved                 uintptr
	reserved2, extendedFlags uint32
}

func filter(pairs ...string) *uint16 {
	list := []uint16{}
	for _, s := range pairs {
		part, _ := windows.UTF16FromString(s)
		list = append(list, part...)
	}
	return &append(list, 0)[0]
}

func ask(hwnd windows.Handle, save bool, suggested string) []string {
	if given := testAnswer(save, suggested); given != nil {
		return given
	}
	room := make([]uint16, 32768)
	d := dialog{owner: hwnd, file: &room[0], maxFile: uint32(len(room))}
	d.size = uint32(unsafe.Sizeof(d))
	call := openDialog
	if save {
		name, _ := windows.UTF16FromString(suggested)
		if len(name) < 250 {
			copy(room, name)
		}
		end := strings.TrimPrefix(filepath.Ext(suggested), ".")
		if end == "" {
			d.filter = filter("All files", "*.*")
		} else {
			d.end = text(end)
			label := strings.ToUpper(end) + " file (*." + end + ")"
			if end == "seismodel" {
				label = "SeisModel Studio project (*.seismodel)"
			}
			d.filter = filter(label, "*."+end, "All files", "*.*")
		}
		d.flags, call = 0x0008080E, saveDialog // ask before a file is replaced, keep the working folder
	} else {
		d.filter = filter("Files of this program", "*.seismodel;*.json;*.sgy;*.segy;*.npy;*.bin;*.las;*.txt;*.csv;*.dat;*.xyz;*.grd;*.ts;*.pl;*.png;*.jpg;*.jpeg;*.webp;*.svg",
			"SeisModel Studio projects", "*.seismodel;*.json", "All files", "*.*")
		d.flags = 0x00081A0C // several files, which must exist
	}
	if ok, _, _ := call.Call(uintptr(unsafe.Pointer(&d))); ok == 0 {
		return nil
	}
	// One path, or a folder and the names in it.
	parts, from := []string{}, 0
	for i, c := range room {
		if c == 0 {
			if i == from {
				break
			}
			parts = append(parts, windows.UTF16ToString(room[from:i+1]))
			from = i + 1
			if save {
				break
			}
		}
	}
	if len(parts) < 2 {
		return parts
	}
	for i := 1; i < len(parts); i++ {
		parts[i] = filepath.Join(parts[0], parts[i])
	}
	return parts[1:]
}

// A plain file name, without a folder.
func plain(name string) bool {
	return name != "" && len(name) < 200 && !strings.ContainsAny(name, `<>:"/\|?*`) && name == filepath.Base(name) && filepath.IsLocal(name)
}

func perform(hwnd windows.Handle, r request) (any, error) {
	switch r.Op {
	case "hello":
		engine.Reset()
		out := registerAll(os.Args[1:])
		os.Args = os.Args[:1] // not again after the page starts anew
		return map[string]any{"files": out, "folder": browser.DataPath}, nil
	case "open":
		return registerAll(ask(hwnd, false, "")), nil
	case "save":
		// The further files of one export go beside the first, when nothing has to be replaced.
		if first := files[r.File]; first != nil && first.writable && plain(r.Name) {
			path := filepath.Join(filepath.Dir(first.path), r.Name)
			if _, err := os.Stat(path); errors.Is(err, os.ErrNotExist) {
				return register(path, true), nil
			}
		}
		if got := ask(hwnd, true, r.Name); len(got) == 1 {
			return register(got[0], true), nil
		}
		return nil, nil
	case "recent":
		list := []map[string]any{}
		for _, f := range recall().Recent {
			_, err := os.Stat(f.Path)
			list = append(list, map[string]any{"name": filepath.Base(f.Path), "folder": filepath.Dir(f.Path), "date": f.Date, "there": err == nil})
		}
		return list, nil
	case "reopen", "forget":
		list := recall().Recent
		if r.Index < 0 || r.Index >= len(list) || filepath.Base(list[r.Index].Path) != r.Name {
			return nil, errors.New("The list has changed. Open it again.")
		}
		if r.Op == "forget" {
			keep(func(m *memory) {
				if r.Index < len(m.Recent) {
					m.Recent = append(m.Recent[:r.Index], m.Recent[r.Index+1:]...)
				}
			})
			return true, nil
		}
		if got := registerAll([]string{list[r.Index].Path}); len(got) == 1 {
			return got[0], nil
		}
		return nil, errors.New("The file is no longer there.")
	case "reveal":
		if f := files[r.File]; f != nil {
			windows.ShellExecute(hwnd, text("open"), text("explorer.exe"), text(`/select,"`+f.path+`"`), nil, windows.SW_SHOWNORMAL)
		}
		return true, nil
	case "title":
		dirty, project = r.Dirty, r.Name
		showTitle(hwnd)
		return true, nil
	case "theme":
		darkTitle(hwnd, r.Dark)
		return true, nil
	case "zoom":
		return true, zoom(r.Value)
	case "quit":
		dirty = false
		postMessage.Call(uintptr(hwnd), 0x0010, 0, 0)
		return true, nil
	}
	return nil, errors.New("Unknown request")
}

// Dialogs may not open inside a call of the page, so the requests wait for the next message of the window.
func work(hwnd windows.Handle) {
	if working {
		return
	}
	working = true
	for len(jobs) > 0 {
		r := jobs[0]
		jobs = jobs[1:]
		value, err := perform(hwnd, r)
		reply := map[string]any{"value": value}
		if err != nil {
			reply = map[string]any{"error": err.Error()}
		}
		if out, err := json.Marshal(reply); err == nil {
			browser.Eval(fmt.Sprintf("studioHost.answer(%d,%s)", r.ID, out))
		}
	}
	working = false
}

// The data that the page sends with a request.
func content(r *edge.ICoreWebView2WebResourceRequest) ([]byte, error) {
	body, err := r.GetContent()
	if err != nil || body == nil {
		return nil, err
	}
	defer body.Release()
	out, piece := []byte{}, make([]byte, 1<<20)
	for len(out) <= largestPiece {
		n, err := body.Read(piece)
		out = append(out, piece[:n]...)
		if err == io.EOF || err == nil && n == 0 {
			return out, nil
		}
		if err != nil {
			return nil, err
		}
	}
	return nil, errors.New("The piece is too large")
}

// 3D waves on all cores, outside the page.
func compute(address string, r *edge.ICoreWebView2WebResourceRequest) ([]byte, error) {
	return pass(engine.Handle, address, r)
}

// The language model that the user named.
func converse(address string, r *edge.ICoreWebView2WebResourceRequest) ([]byte, error) {
	return pass(model.Handle, address, r)
}

func pass(to func(string, bool, []byte) ([]byte, error), address string, r *edge.ICoreWebView2WebResourceRequest) ([]byte, error) {
	method, err := r.GetMethod()
	if err != nil {
		return nil, err
	}
	var body []byte
	if method == "POST" {
		if body, err = content(r); err != nil {
			return nil, err
		}
	}
	return to(address, method == "POST", body)
}

// The samples of a file: host/read/NUMBER/FROM/LENGTH, host/write/NUMBER, host/done/NUMBER and host/drop/NUMBER.
func transfer(address string, r *edge.ICoreWebView2WebResourceRequest) ([]byte, error) {
	p := strings.Split(address, "/")
	method, err := r.GetMethod()
	if err != nil || len(p) < 2 || files[p[1]] == nil {
		return nil, errors.New("Unknown file")
	}
	f := files[p[1]]
	if p[0] == "read" && len(p) == 4 && method == "GET" {
		from, err1 := strconv.ParseInt(p[2], 10, 64)
		size, err2 := strconv.ParseInt(p[3], 10, 64)
		if err1 != nil || err2 != nil || from < 0 || size < 1 || size > largestPiece {
			return nil, errors.New("Wrong place in the file")
		}
		h, err := os.Open(f.path)
		if err != nil {
			return nil, err
		}
		defer h.Close()
		piece := make([]byte, size)
		n, err := h.ReadAt(piece, from)
		if err == io.EOF {
			err = nil
		}
		return piece[:n], err
	}
	if method != "POST" || !f.writable || len(p) != 2 {
		return nil, errors.New("Not allowed")
	}
	// A file is written beside its final place and takes the name only when it is complete.
	drop := func() {
		if f.part != nil {
			f.part.Close()
			os.Remove(f.part.Name())
			f.part = nil
		}
	}
	switch p[0] {
	case "begin":
		drop()
		f.part, err = os.CreateTemp(filepath.Dir(f.path), "."+filepath.Base(f.path)+".*.part")
		return nil, err
	case "write":
		if f.part == nil {
			return nil, errors.New("The file is not open")
		}
		body, err := r.GetContent()
		if err != nil || body == nil {
			return nil, errors.New("The data did not arrive")
		}
		defer body.Release()
		piece := make([]byte, 1<<20)
		for total := 0; total <= largestPiece; {
			n, err := body.Read(piece)
			if n > 0 {
				if _, wrong := f.part.Write(piece[:n]); wrong != nil {
					drop()
					return nil, wrong
				}
				total += n
			}
			if err == io.EOF || err == nil && n == 0 {
				return []byte(strconv.Itoa(total)), nil
			}
			if err != nil {
				drop()
				return nil, err
			}
		}
		drop()
		return nil, errors.New("The piece is too large")
	case "done":
		if f.part == nil {
			return nil, errors.New("The file is not open")
		}
		name := f.part.Name()
		err := f.part.Sync()
		if wrong := f.part.Close(); err == nil {
			err = wrong
		}
		f.part = nil
		if err == nil {
			err = os.Rename(name, f.path)
		}
		if err != nil {
			os.Remove(name)
			return nil, err
		}
		remember(f.path)
		return nil, nil
	case "drop":
		drop()
		return nil, nil
	}
	return nil, errors.New("Not allowed")
}
