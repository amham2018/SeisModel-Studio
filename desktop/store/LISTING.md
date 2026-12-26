# Microsoft Store listing

Text to copy into Partner Center.

**Name:** SeisModel Studio

**Category:** Education

**Price:** Free

**Privacy policy:** https://github.com/amham2018/SeisModel-Studio/blob/main/PRIVACY.md

**Website:** https://amham2018.github.io/SeisModel-Studio/

**Support:** https://github.com/amham2018/SeisModel-Studio/issues

## Short description

Build earth models and see their synthetic seismic response, offline, on your own computer.

## Description

SeisModel Studio is a desktop workshop for earth modelling and synthetic seismic. Build a geological model, choose how it is recorded, and see the seismic section it would give.

Draw layers, faults, folds, salt and other bodies, or start from the built-in analogue models. Set velocity, density and shear velocity. Choose a wavelet with ghosts, bubble and array effects, then add noise, multiples and attenuation. Compare the seismic with the velocity model side by side.

Pick a place on the regional map to build a model from published water depth and sediment thickness, with an assumed geological column. Tie a synthetic to a well, and study amplitude and phase spectra over a window.

Everything runs on your computer. There is no account, and your projects are not uploaded.

The output is synthetic. It is meant for teaching, testing and research, not for drilling or safety decisions.

## Features

- Layers, faults, folds, salt, channels and other geological features
- Several modelling methods, including acoustic and elastic wave equation
- Wavelet design with source and receiver ghosts, bubble and arrays
- Regional map with 98 areas, geological columns and sections
- Well tie, spectra, and filters and transforms
- Works offline

## Search terms

seismic, geophysics, geology, synthetic seismic, earth model, wavelet, well tie

## Submission options: why runFullTrust is needed

SeisModel Studio is a classic Win32 desktop program packaged as MSIX. It needs runFullTrust to start its own executable, which opens one window with the Microsoft Edge WebView2 Runtime and shows the application page contained in the program. It does not ask for administrator rights, installs no services or drivers, and opens no network ports.

## Notes for certification

No account is needed. A first model appears when the program starts. Choose Generate to compute it again. Links open in the default browser.

## Pictures

- `screenshots`: four pictures, 1920 x 1080
- `StoreListing-300.png`: the 1:1 app tile icon, 300 x 300
