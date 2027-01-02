# SeisModel Studio for Windows

For 64-bit Windows 10 and 11. It works without an internet connection.

- **`SeisModel-Studio-Setup.exe`** installs the program for the current user, without administrator rights: Start menu, desktop icon, `.seismodel` projects by double click, and **Open with** for SEG-Y and LAS files. Data is kept in `%LOCALAPPDATA%\SeisModel Studio`. Remove the program in the Windows settings; the data stays.
- **`SeisModel-Studio.exe`** is the same program as one portable file. Projects and settings are kept in the folder **SeisModel Studio data** beside it. In a read-only place they go to the user's local application data.

Both use the Microsoft Edge WebView2 Runtime, which is part of Windows 11 and of updated Windows 10. The program says so if it is missing. Projects saved in the browser are separate. Save them to a file there and open the file here.

## 3D waves on all cores

Folder `engine`. The program has its own engine for 3D acoustic and elastic waves, in C. Acoustic waves run for isotropic, VTI and TTI rock, with attenuation, a free surface, zero-offset volumes and reverse time migration. Elastic waves take the same rock, with an explosion or a vertical force, and give pressure and three velocities. It uses the same equations as the page and gives the same records, to about one part in a million. Three versions are inside, for SSE2, AVX2 and AVX-512, and the program takes the one that suits the processor. Several time steps run through the grid together, and the first steps of a run try how many suit the cache. The grid may fill most of the free memory of the computer.

Elastic shots can be imaged as well, in two images: from P waves, and from P waves that came back as S. `node tests/native-image.mjs` checks the depth and sign of a reflector, and that in water the image equals the acoustic one.

`node tests/native-waves.mjs` compares it with the engine of the page, and `node tests/native-elastic.mjs` compares elastic waves with the engine of the graphics card and with the exact solution of Stokes.

## Security

- The program opens no network port. It makes one kind of connection, and only when you ask: to the language model that you connect in the assistant. Opening that panel also looks for Ollama and LM Studio on this computer. Outside your own network the address must use https, only the requests of a chat are possible, and a server cannot redirect them. All other web requests of the page are refused, and there is no visitor counter. Links open in the default browser. The WebView2 Runtime is a Microsoft component and can contact Microsoft by itself, as Windows and Edge do.
- It runs without administrator rights, and writes only to its data folder and to the files that you choose. Opened and saved projects are added to the recent files of Windows. Only the installer writes to the registry, for the file types.
- The page never names a path. It gets a number for each file that you chose in a Windows dialog, opened by double click or took from the recent files, and can write only to projects and to files chosen for saving.
- The WebView2 Runtime keeps its own settings.
- System libraries load only from Windows. Microphone, camera, location, notifications and sensors are refused. Password storage and developer tools are off. A content policy blocks outside scripts, frames and forms.
- Every build is made from this repository on GitHub, checked for known vulnerabilities, scanned with Microsoft Defender and tested. The program itself opens no port for the engine: the page hands over the model inside the program.

**Check a download** built from the main branch, with the [GitHub command line](https://cli.github.com):

`gh attestation verify SeisModel-Studio.exe --repo amham2018/SeisModel-Studio`

**The Windows warning.** The files are not code-signed yet, so SmartScreen may say "Windows protected your PC" and Smart App Control may block it. This means that the publisher is unknown, not that something was found.

## Build

`sh desktop/build.sh` needs Go 1.26 or newer. `setup.iss` makes the installer with Inno Setup 6. `test.mjs` runs on Windows with the copy from `sh desktop/build.sh inspect`.

Libraries: go-webview2 and golang.org/x/sys. Their licences are in `licenses`.
