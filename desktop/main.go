//go:build windows

// SeisModel Studio for the Windows desktop: one file with the whole application.
//
// The page is in the program and is handed to the window directly. The program opens no network port,
// and every web request of the page is refused. Links open in the user's own browser.
package main

import (
	_ "embed"
	"math"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"unsafe"

	"github.com/wailsapp/go-webview2/pkg/edge"
	"github.com/wailsapp/go-webview2/webviewloader"
	"golang.org/x/sys/windows"
)

//go:embed app.html
var page []byte

const (
	title  = "SeisModel Studio"
	origin = "https://seismodel-studio.invalid/" // A reserved name that cannot exist on the internet.
	policy = "default-src 'none'; script-src 'self' 'unsafe-inline' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; " +
		"img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; media-src 'self' data: blob:; " +
		"object-src 'none'; frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
	headers = "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: " + policy
	// Links go to the browser, and the program hears when the first model is ready.
	script = `(()=>{if(window!==top)return;const send=s=>chrome.webview.postMessage(s);
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(a&&/^https:/.test(a.href)&&!a.href.startsWith(location.origin)){e.preventDefault();send('open '+a.href)}},true);
window.open=u=>{try{send('open '+new URL(u,location.href).href)}catch{}return null};
const t=setInterval(()=>{const b=document.querySelector('meta[name=version]');if(b&&document.getElementById('status')?.textContent.startsWith('Complete')){clearInterval(t);send('ready '+b.content)}},300)})()`
)

var (
	user32           = windows.NewLazySystemDLL("user32.dll")
	registerClass    = user32.NewProc("RegisterClassExW")
	createWindow     = user32.NewProc("CreateWindowExW")
	defWindowProc    = user32.NewProc("DefWindowProcW")
	showWindow       = user32.NewProc("ShowWindow")
	setWindowText    = user32.NewProc("SetWindowTextW")
	getMessage       = user32.NewProc("GetMessageW")
	translateMessage = user32.NewProc("TranslateMessage")
	dispatchMessage  = user32.NewProc("DispatchMessageW")
	postQuitMessage  = user32.NewProc("PostQuitMessage")
	loadImage        = user32.NewProc("LoadImageW")
	loadCursor       = user32.NewProc("LoadCursorW")
	setWindowPos     = user32.NewProc("SetWindowPos")
	setForeground    = user32.NewProc("SetForegroundWindow")

	dpiForWindow = user32.NewProc("GetDpiForWindow")

	browser  *edge.Chromium
	embedded bool
)

type windowClass struct {
	size, style                        uint32
	proc                               uintptr
	clsExtra, wndExtra                 int32
	instance, icon, cursor, background windows.Handle
	menu, name                         *uint16
	small                              windows.Handle
}

type message struct {
	window         windows.Handle
	code           uint32
	wparam, lparam uintptr
	time           uint32
	x, y           int32
	private        uint32
}

func text(s string) *uint16 { p, _ := windows.UTF16PtrFromString(s); return p }

func fail(reason string) {
	windows.MessageBox(0, text(reason), text(title), windows.MB_ICONERROR)
	os.Exit(1)
}

func procedure(hwnd windows.Handle, code uint32, wparam, lparam uintptr) uintptr {
	switch code {
	case 0x0002: // destroyed
		postQuitMessage.Call(0)
		return 0
	case 0x0003: // moved
		if embedded {
			browser.NotifyParentWindowPositionChanged()
		}
	case 0x0005: // resized
		if embedded {
			browser.Resize()
		}
	case 0x0007: // focused
		if embedded {
			browser.Focus()
		}
	case 0x02E0: // moved to a screen with another scale: Windows suggests the new place
		r := (*[4]int32)(*(*unsafe.Pointer)(unsafe.Pointer(&lparam)))
		setWindowPos.Call(uintptr(hwnd), 0, uintptr(r[0]), uintptr(r[1]), uintptr(r[2]-r[0]), uintptr(r[3]-r[1]), 0x0014)
		scale(hwnd)
		return 0
	}
	r, _, _ := defWindowProc.Call(uintptr(hwnd), uintptr(code), wparam, lparam)
	return r
}

// The text size follows the display scale of the screen.
func scale(hwnd windows.Handle) {
	if !embedded {
		return
	}
	if dpi, _, _ := dpiForWindow.Call(uintptr(hwnd)); dpi > 0 {
		if c := browser.GetController().GetICoreWebView2Controller3(); c != nil {
			// The library passes the address of the number instead of the number.
			c.Vtbl.PutRasterizationScale.Call(uintptr(unsafe.Pointer(c)), uintptr(math.Float64bits(float64(dpi)/96)))
		}
	}
}

func openWindow() windows.Handle {
	var instance windows.Handle
	windows.GetModuleHandleEx(0, nil, &instance)
	icon, _, _ := loadImage.Call(uintptr(instance), 1, 1, 0, 0, 0x8040)
	cursor, _, _ := loadCursor.Call(0, 32512)
	class := windowClass{proc: windows.NewCallback(procedure), instance: instance, icon: windows.Handle(icon), small: windows.Handle(icon), cursor: windows.Handle(cursor), name: text("SeisModelStudio")}
	class.size = uint32(unsafe.Sizeof(class))
	registerClass.Call(uintptr(unsafe.Pointer(&class)))
	const any = 0x80000000
	hwnd, _, _ := createWindow.Call(0, uintptr(unsafe.Pointer(class.name)), uintptr(unsafe.Pointer(text(title))), 0x00CF0000, any, any, 1500, 940, 0, 0, uintptr(instance), 0)
	if hwnd == 0 {
		fail("The window could not be opened.")
	}
	return windows.Handle(hwnd)
}

// Projects and settings are kept beside the program, or in the user's folder if that place is read-only.
func dataFolder() string {
	if exe, err := os.Executable(); err == nil {
		dir := filepath.Join(filepath.Dir(exe), "SeisModel Studio data")
		if os.MkdirAll(dir, 0o700) == nil {
			if f, err := os.CreateTemp(dir, "write-test"); err == nil {
				f.Close()
				os.Remove(f.Name())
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

// The page, and nothing else.
func answer(request *edge.ICoreWebView2WebResourceRequest, args *edge.ICoreWebView2WebResourceRequestedEventArgs) {
	address, err := request.GetUri()
	if err == nil && !strings.HasPrefix(address, "http:") && !strings.HasPrefix(address, "https:") {
		return // Data and files that the page made itself.
	}
	body, status, reason, head := []byte("Refused"), 403, "Forbidden", "Content-Type: text/plain"
	if err == nil && strings.SplitN(strings.SplitN(address, "#", 2)[0], "?", 2)[0] == origin {
		body, status, reason, head = page, 200, "OK", headers
	}
	response, err := browser.Environment().CreateWebResourceResponse(nil, status, reason, head)
	if err == nil {
		err = response.PutByteContent(body)
	}
	if err != nil {
		fail("The application page could not be loaded: " + err.Error())
	}
	defer response.Release()
	args.PutResponse(response)
}

func heard(hwnd windows.Handle, said string) {
	kind, value, _ := strings.Cut(said, " ")
	switch kind {
	case "open":
		// Only web links, never files or programs.
		if u, err := url.Parse(value); err == nil && u.Scheme == "https" && u.Host != "" && u.User == nil && len(value) < 2000 {
			windows.ShellExecute(hwnd, text("open"), text(u.String()), nil, nil, windows.SW_SHOWNORMAL)
		}
	case "ready":
		if len(value) < 20 {
			setWindowText.Call(uintptr(hwnd), uintptr(unsafe.Pointer(text(title+" "+value))))
		}
	}
}

func main() {
	runtime.LockOSThread()
	// Load system libraries only from Windows itself, not from the folder of the program.
	windows.SetDefaultDllDirectories(windows.LOAD_LIBRARY_SEARCH_SYSTEM32)
	windows.CoInitializeEx(0, windows.COINIT_APARTMENTTHREADED)
	if v, err := webviewloader.GetAvailableCoreWebView2BrowserVersionString(""); err != nil || v == "" {
		fail("This program needs the Microsoft Edge WebView2 Runtime, which is part of Windows 11 and of updated Windows 10.\n\nInstall it from:\nhttps://developer.microsoft.com/microsoft-edge/webview2/")
	}
	hwnd := openWindow()
	showWindow.Call(uintptr(hwnd), windows.SW_SHOWMAXIMIZED)
	setForeground.Call(uintptr(hwnd))
	browser = edge.NewChromium()
	browser.SetErrorCallback(func(err error) { fail("The window could not be opened: " + err.Error()) })
	browser.DataPath = dataFolder()
	browser.AdditionalBrowserArgs = append([]string{"--disable-background-networking", "--disable-component-update", "--disable-domain-reliability", "--no-pings"}, extra...)
	for kind := edge.CoreWebView2PermissionKind(1); kind <= 5; kind++ { // microphone, camera, location, notifications, sensors
		browser.SetPermission(kind, edge.CoreWebView2PermissionStateDeny)
	}
	browser.MessageCallback = func(said string, _ *edge.ICoreWebView2, _ *edge.ICoreWebView2WebMessageReceivedEventArgs) {
		heard(hwnd, said)
	}
	browser.WebResourceRequestedCallback = answer
	browser.Embed(uintptr(hwnd))
	embedded = true
	if s, err := browser.GetSettings(); err == nil {
		s.PutAreDevToolsEnabled(len(extra) > 0)
		s.PutAreHostObjectsAllowed(false)
		s.PutIsStatusBarEnabled(false)
	}
	browser.PutIsPasswordAutosaveEnabled(false)
	browser.PutIsGeneralAutofillEnabled(false)
	browser.AddWebResourceRequestedFilter("*", edge.COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL)
	browser.Init(script)
	scale(hwnd)
	browser.Show()
	browser.Resize()
	browser.Navigate(origin)
	browser.Focus()
	var m message
	for {
		if r, _, _ := getMessage.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0); int32(r) <= 0 {
			break
		}
		translateMessage.Call(uintptr(unsafe.Pointer(&m)))
		dispatchMessage.Call(uintptr(unsafe.Pointer(&m)))
	}
}
