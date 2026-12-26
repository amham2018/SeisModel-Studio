//go:build windows

// SeisModel Studio for the Windows desktop: one file with the whole application.
// The page is served to its own window only from this computer. Nothing is sent to the internet.
package main

import (
	"bytes"
	"compress/gzip"
	_ "embed"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"time"
	"unsafe"

	"github.com/jchv/go-webview2"
	"github.com/jchv/go-webview2/webviewloader"
)

//go:embed app.html.gz
var page []byte

const title = "SeisModel Studio"

var (
	user32     = syscall.NewLazyDLL("user32.dll")
	messageBox = user32.NewProc("MessageBoxW")
	showWindow = user32.NewProc("ShowWindow")
)

func fail(text string) {
	t, _ := syscall.UTF16PtrFromString(text)
	c, _ := syscall.UTF16PtrFromString(title)
	messageBox.Call(0, uintptr(unsafe.Pointer(t)), uintptr(unsafe.Pointer(c)), 0x10)
	os.Exit(1)
}

func serve(w http.ResponseWriter, r *http.Request) {
	host, _, _ := net.SplitHostPort(r.Host)
	if host != "127.0.0.1" {
		http.Error(w, "Not found", http.StatusNotFound)
		return
	}
	w.Header().Set("X-Studio", title)
	if r.URL.Path != "/" && r.URL.Path != "/index.html" {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	if strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
		w.Header().Set("Content-Encoding", "gzip")
		w.Write(page)
		return
	}
	z, err := gzip.NewReader(bytes.NewReader(page))
	if err == nil {
		io.Copy(w, z)
	}
}

// The address stays the same between runs, because saved projects and settings belong to it.
func address() string {
	client := http.Client{Timeout: time.Second}
	for port := 47113; port < 47133; port++ {
		at := "127.0.0.1:" + strconv.Itoa(port)
		if l, err := net.Listen("tcp", at); err == nil {
			go http.Serve(l, http.HandlerFunc(serve))
			return "http://" + at + "/"
		}
		// A second window uses the address of the first one.
		if r, err := client.Head("http://" + at + "/"); err == nil {
			r.Body.Close()
			if r.Header.Get("X-Studio") == title {
				return "http://" + at + "/"
			}
		}
	}
	fail("No free local port between 47113 and 47132.")
	return ""
}

// Projects and settings are kept beside the program, or in the user's folder if that place is read-only.
func dataFolder() string {
	if exe, err := os.Executable(); err == nil {
		dir := filepath.Join(filepath.Dir(exe), "SeisModel Studio data")
		if os.MkdirAll(dir, 0o755) == nil {
			probe := filepath.Join(dir, "write-test")
			if os.WriteFile(probe, nil, 0o644) == nil {
				os.Remove(probe)
				return dir
			}
		}
	}
	base, err := os.UserCacheDir()
	if err != nil {
		base = os.TempDir()
	}
	return filepath.Join(base, title)
}

func main() {
	if v, err := webviewloader.GetInstalledVersion(); err != nil || v == "" {
		fail("This program needs the Microsoft Edge WebView2 Runtime, which is part of Windows 11 and of updated Windows 10.\n\nInstall it from:\nhttps://developer.microsoft.com/microsoft-edge/webview2/")
	}
	url := address()
	w := webview2.NewWithOptions(webview2.WebViewOptions{
		DataPath:      dataFolder(),
		AutoFocus:     true,
		WindowOptions: webview2.WindowOptions{Title: title, Width: 1500, Height: 940, IconId: 1, Center: true},
	})
	if w == nil {
		fail("The window could not be opened.")
	}
	defer w.Destroy()
	showWindow.Call(uintptr(w.Window()), 3) // maximised
	w.Navigate(url)
	w.Run()
}
