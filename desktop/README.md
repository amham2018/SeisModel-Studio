# Windows desktop edition

The Windows installer wraps the existing self-contained web application in Electron, with a loopback-only HTTP origin for browser APIs. It does not change the numerical engine.

Run the Windows desktop installer workflow in GitHub Actions and download the Windows x64 artifact. Extract the ZIP and run the Setup.exe. The build is unsigned, so Windows may display a reputation warning. Verify the source and artifact before installing.

Core modeling works offline; remote regional datasets and external references still require internet. GPU acceleration depends on drivers and Chromium support. Validate modeling, workers, WebGPU and export dialogs on a real Windows workstation before distribution. Dependencies are not yet lockfile-pinned.
