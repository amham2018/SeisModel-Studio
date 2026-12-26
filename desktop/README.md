# SeisModel Studio for Windows

`SeisModel-Studio.exe` is the whole application in one file for 64-bit Windows 10 and 11. There is nothing to install: copy it anywhere and start it. It works without an internet connection.

- Projects and settings are kept in the folder **SeisModel Studio data** beside the program. Move both together. In a read-only place they go to the user's local application data.
- It uses the Microsoft Edge WebView2 Runtime, which is part of Windows 11 and of updated Windows 10. The program says so if it is missing.
- Projects saved in the browser are separate. Save them to a file there and open the file here.

## Security

- The program opens no network port and makes no connections. Web requests of the page are refused, and there is no visitor counter. Links open in the default browser. The WebView2 Runtime is a Microsoft component and can contact Microsoft by itself, as Windows and Edge do.
- It runs without administrator rights, installs nothing and does not write to the registry or outside its data folder. The WebView2 Runtime keeps its own settings.
- System libraries load only from Windows. Microphone, camera, location, notifications and sensors are refused. Password storage and developer tools are off. A content policy blocks outside scripts, frames and forms.
- Every build is made from this repository on GitHub, checked for known vulnerabilities, scanned with Microsoft Defender and tested. The same source gives the same file, byte for byte.

**Check a download** built from the main branch, with the [GitHub command line](https://cli.github.com):

`gh attestation verify SeisModel-Studio.exe --repo amham2018/SeisModel-Studio`

**The Windows warning.** The file is not code-signed yet, so SmartScreen may say "Windows protected your PC" and Smart App Control may block it. This means that the publisher is unknown, not that something was found.

## Build

`sh desktop/build.sh` needs Go 1.26 or newer. `test.mjs` runs on Windows with the copy from `sh desktop/build.sh inspect`.

## Microsoft Store package

`store/pack.ps1` makes the package on Windows. `store/identity.json` must hold the values of the Product identity page in Partner Center; it has temporary values until then. `store/LISTING.md` has the text of the Store page. The Store signs the package.

Libraries: go-webview2 and golang.org/x/sys. Their licences are in `licenses`.
