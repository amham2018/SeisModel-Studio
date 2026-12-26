# SeisModel Studio for Windows

`SeisModel-Studio-<version>.exe` is the whole application in one file for 64-bit Windows 10 and 11. There is nothing to install: copy it anywhere and start it. It works without an internet connection.

- Projects and settings are kept in the folder **SeisModel Studio data** beside the program. Move both together. In a read-only place they go to the user's local application data.
- It uses the Microsoft Edge WebView2 Runtime, which is part of Windows 11 and of updated Windows 10. The program says so if it is missing.
- The file is not code-signed, so Windows SmartScreen may show "Windows protected your PC" on the first start. Choose **More info → Run anyway** if you trust the source of the file.
- Projects saved in the browser are separate. Save them to a file there and open the file here.

Build it with `sh desktop/build.sh` (needs Go 1.23 or newer). `test.mjs` starts the program on Windows and checks a model run, saved settings and the regional map.

Libraries: go-webview2, go-winloader and golang.org/x/sys. Their licences are in `licenses`.
