//go:build windows

// SeisModel Studio for the Windows desktop: one file with the whole application.
//
// The page is in the program and is handed to the window directly. The program opens no network port,
// and every web request of the page is refused. Links open in the user's own browser.
package main

import (
	_ "embed"
	"encoding/json"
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
	// The page shares memory with its workers, so that the language model can use all cores.
	isolated = "Cross-Origin-Opener-Policy: same-origin\r\nCross-Origin-Embedder-Policy: require-corp\r\n"
	policy = "default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; " +
		"img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; media-src 'self' data: blob:; " +
		"object-src 'none'; frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
	headers = "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n" + isolated + "Referrer-Policy: no-referrer\r\nContent-Security-Policy: " + policy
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
	postMessage  = user32.NewProc("PostMessageW")
	getPlacement = user32.NewProc("GetWindowPlacement")
	setPlacement = user32.NewProc("SetWindowPlacement")
	setAttribute = windows.NewLazySystemDLL("dwmapi.dll").NewProc("DwmSetWindowAttribute")

	browser  *edge.Chromium
	embedded bool

	project, version string
	dirty            bool // the project has changes that are not in a file
)

// Messages of this program to its own window.
const (
	doWork  = 0x8001
	crashed = 0x8002
)

type placement struct {
	Size, Flags, Show uint32
	Min, Max          [2]int32
	Normal            [4]int32
}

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
	case doWork:
		work(hwnd)
		return 0
	case crashed:
		windows.MessageBox(windows.HWND(hwnd), text("The model needed more memory than the computer could give, or the graphics driver stopped.\n\nThe program starts again now. Your last changes are in Projects, under Autosave."), text(title), windows.MB_ICONWARNING)
		dirty = false
		browser.Navigate(origin)
		return 0
	case 0x0010: // the user closes the window
		if dirty && !mayClose(hwnd) {
			return 0
		}
		goodbye(hwnd)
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

func mayClose(hwnd windows.Handle) bool {
	answer := int32(testClose())
	if answer == 0 {
		name := project
		if name == "" {
			name = "this project"
		}
		answer, _ = windows.MessageBox(windows.HWND(hwnd), text("Save the changes to "+name+"?"), text(title), windows.MB_YESNOCANCEL|windows.MB_ICONQUESTION)
	}
	if answer == 6 {
		browser.Eval("studioHost.saveAndQuit()")
	}
	return answer == 7
}

// The next start has the same place on the screen and the same text size.
func goodbye(hwnd windows.Handle) {
	if !embedded {
		return
	}
	p := placement{}
	p.Size = uint32(unsafe.Sizeof(p))
	ok, _, _ := getPlacement.Call(uintptr(hwnd), uintptr(unsafe.Pointer(&p)))
	size, err := browser.GetController().GetZoomFactor()
	keep(func(m *memory) {
		if ok != 0 {
			m.Place = &p
		}
		if err == nil {
			m.Zoom = size
		}
	})
}

func zoom(value float64) error {
	now := 1.0
	if value != 0 {
		var err error
		if now, err = browser.GetController().GetZoomFactor(); err != nil {
			return err
		}
		now = math.Round(now*10+value) / 10
	}
	browser.PutZoomFactor(math.Min(3, math.Max(.5, now)))
	return nil
}

func showTitle(hwnd windows.Handle) {
	name := title
	if version != "" {
		name += " " + version
	}
	if project != "" {
		mark := ""
		if dirty {
			mark = "*"
		}
		name = project + mark + " - " + name
	}
	setWindowText.Call(uintptr(hwnd), uintptr(unsafe.Pointer(text(name))))
}

func darkTitle(hwnd windows.Handle, dark bool) {
	on := int32(0)
	if dark {
		on = 1
	}
	setAttribute.Call(uintptr(hwnd), 20, uintptr(unsafe.Pointer(&on)), 4)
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

// The portable program keeps its data beside itself, or in the user's folder if that place is read-only.
// The installed program, which has an uninstaller beside it, always uses the user's folder.
func dataFolder() string {
	exe, err := os.Executable()
	if err == nil {
		_, err = os.Stat(filepath.Join(filepath.Dir(exe), "unins000.exe"))
		if err != nil {
			err = nil
		} else {
			err = os.ErrExist
		}
	}
	if err == nil {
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
	if address, inside := strings.CutPrefix(address, origin+"host/"); inside && err == nil {
		work := transfer
		if rest, native := strings.CutPrefix(address, "native/"); native {
			address, work = rest, compute
		} else if rest, other := strings.CutPrefix(address, "model/"); other {
			address, work = rest, converse
		}
		kind := "application/octet-stream"
		if rest, mind := strings.CutPrefix(address, "assistant/"); mind {
			address, work, kind = rest, assistant, assistantKind(rest)
		}
		if out, wrong := work(address, request); wrong == nil {
			body, status, reason, head = out, 200, "OK", "Content-Type: "+kind+"\r\nCross-Origin-Resource-Policy: same-origin\r\n"+isolated+"Cache-Control: no-store"
		} else {
			body, status, reason = []byte(wrong.Error()), 400, "Bad Request"
		}
	}
	response, err := browser.Environment().CreateWebResourceResponse(nil, status, reason, head)
	if err == nil && len(body) > 0 {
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
			version = value
			showTitle(hwnd)
		}
	case "ask":
		r := request{}
		if json.Unmarshal([]byte(value), &r) == nil && len(jobs) < 100 {
			jobs = append(jobs, r)
			postMessage.Call(uintptr(hwnd), doWork, 0, 0)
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
	browser = edge.NewChromium()
	browser.DataPath = dataFolder()
	before := recall()
	hwnd := openWindow()
	if p := before.Place; p != nil && p.Size == uint32(unsafe.Sizeof(*p)) {
		if p.Show != windows.SW_SHOWMAXIMIZED {
			p.Show = windows.SW_SHOWNORMAL
		}
		setPlacement.Call(uintptr(hwnd), uintptr(unsafe.Pointer(p)))
	} else {
		showWindow.Call(uintptr(hwnd), windows.SW_SHOWMAXIMIZED)
	}
	setForeground.Call(uintptr(hwnd))
	browser.SetErrorCallback(func(err error) { fail("The window could not be opened: " + err.Error()) })
	// No traffic of its own. The fast graphics card where there are two, and long runs go on behind other windows.
	browser.AdditionalBrowserArgs = append([]string{"--disable-background-networking", "--disable-component-update", "--disable-domain-reliability", "--no-pings",
		"--force_high_performance_gpu", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"}, extra...)
	for kind := edge.CoreWebView2PermissionKind(1); kind <= 5; kind++ { // microphone, camera, location, notifications, sensors
		browser.SetPermission(kind, edge.CoreWebView2PermissionStateDeny)
	}
	browser.MessageCallback = func(said string, _ *edge.ICoreWebView2, _ *edge.ICoreWebView2WebMessageReceivedEventArgs) {
		heard(hwnd, said)
	}
	browser.WebResourceRequestedCallback = answer
	browser.ProcessFailedCallback = func(_ *edge.ICoreWebView2, args *edge.ICoreWebView2ProcessFailedEventArgs) {
		if kind, err := args.GetProcessFailedKind(); err == nil && kind == edge.COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED {
			postMessage.Call(uintptr(hwnd), crashed, 0, 0)
		}
	}
	browser.Embed(uintptr(hwnd))
	embedded = true
	if s, err := browser.GetSettings(); err == nil {
		s.PutAreDevToolsEnabled(len(extra) > 0)
		s.PutAreHostObjectsAllowed(false)
		s.PutIsStatusBarEnabled(false)
		s.PutAreBrowserAcceleratorKeysEnabled(false) // F5 would throw the model away
	}
	browser.PutIsPasswordAutosaveEnabled(false)
	browser.PutIsGeneralAutofillEnabled(false)
	browser.AddWebResourceRequestedFilter("*", edge.COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL)
	browser.Init(script)
	scale(hwnd)
	if before.Zoom >= .5 && before.Zoom <= 3 && before.Zoom != 1 {
		browser.PutZoomFactor(before.Zoom)
	}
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
