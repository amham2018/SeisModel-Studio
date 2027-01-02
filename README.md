<div align="center">

<img src="logo.svg" width="72" alt="">

# SeisModel Studio

**Build an earth. Shoot it. See what seismic would show.**

A workstation for geological modelling and synthetic seismic that runs in the browser.<br>Nothing to install, and your data stays on your computer.

### [Open the app](https://amham2018.github.io/SeisModel-Studio/online.html)

[A tour](https://amham2018.github.io/SeisModel-Studio/tour.html) · [Manual](docs/manual.md) · [Tutorial](docs/tutorial.md) · [How it was checked](VALIDATION.md) · [What is new](CHANGELOG.md) · [Cite it](#cite)

</div>

![Sediment sinks into a layer of salt, and the salt rises between the minibasins](docs/v10/moving-salt.gif)

*Salt flows away under its load. Nothing here is drawn: the minibasins and walls grow by themselves.*

![The workspace: earth model with the wave video, shot record, seismic and 3D view](docs/v10/workspace.png)

## What it does

| | |
| --- | --- |
| **Earth** | Salt basins, deltas, reefs, rifts, thrust belts, volcanic margins and more, on a grid, with Vp, Vs, density, Q and anisotropy. Edit them, build your own, or let a basin grow through time. |
| **Oil, gas and pressure** | Heat, maturity, migration, traps and seals through the history of the basin. Chance of a find, volumes, trapped water and the drilling window. |
| **Waves** | Convolution, rays, eikonal, Born, one-way, and acoustic or elastic wave equation in 2D and 3D, with anisotropy and absorption, on the processor or the graphics card. |
| **Other fields** | Gravity, magnetics, magnetotellurics and controlled-source soundings on the sea bed, over the same earth. |
| **Wells** | Plan a well to any target, straight or horizontal, with the rocks, logs, pressures, mud, pipe and dangers on its way. LAS logs, paths, tops, checkshots, ties and borehole seismic. |
| **Surveys** | Marine, land and ocean-bottom shots, prestack lines and volumes, vertical seismic profiles, repeated surveys over a reservoir. |
| **Noise** | Swell, cable, vessel, ground roll, machines, bursts, weak and dead traces, added to every shot and carried through the image. |
| **Earth to decision** | One button: traps, targets, volumes, seismic, survey and well of the best target on one board, with its report. |
| **Fill the traps** | Oil and gas rise through the sands of any earth and fill them to the spill point. |
| **Like my data** | Measures a real section and gives your model the same wavelet, attenuation, noise and trace changes. |
| **Study a target** | One page about one bed: is it seen, how thick, which fluid, which survey, can it be drilled. As PDF or slides. |
| **How sure is the depth?** | Many possible depths that agree with the wells: the chance that a trap closes, how much it holds, and the best place for the next well. |
| **Volumes and risk** | P90, P50 and P10 of each target from its own shape, what drives them, and the chance that it is there. |
| **Worth of the seismic** | Drill now, shoot first or leave it: what a survey is worth before the well, in money. |
| **Sweeps and shots at once** | Vibrator sweeps with harmonics, slip-sweep and overlapping shots, separated again and imaged. |
| **Small quakes** | Microseismic events of fracturing, CO₂ storage and geothermal wells: recorded, placed and compared with the truth. |
| **Shallow site survey** | Boulders below a shallow sea: which ones sparker, boomer or chirp lines find, the best distance between lines, the risk for a pile, and a cone log. |
| **Near surface from first arrivals** | Weathered ground, buried valleys and frozen lenses; travel-time tomography on the model or on your own picks; the delays and their effect on the image. |
| **Survey for a target** | Point at a bed: frequency, offsets, spacing, line length and record it takes, ready to shoot. |
| **Interactive pages** | Earth and seismic in one file that anyone can open, zoom, read and swipe. [See one](https://amham2018.github.io/SeisModel-Studio/docs/pages/salt-walls.html). |
| **Your own functions** | A few lines of code on a trace, a section or the rock of every cell, seen as you type, kept and shared as files. |
| **Results** | Migrated sections, SEG-Y, NumPy and Parquet, figures with their data and a script that draws them again, movies, a PDF report, and labelled training data. |

## See it

| | |
| --- | --- |
| ![Carbonates below layered salt: the earth, a shot, the ideal section and its image](docs/v10/layered-salt.png)<br>**Earth to image.** Shoot a line over an earth, add noise, migrate it, and get one figure for a paper. | ![A basin with salt, its oil and gas, and the way they took](docs/v10/oil-and-gas.png)<br>**Oil and gas** rise from the source rock, fill traps to the spill point, and escape again when a trap tilts. |
| ![Pressure in a fast delta, the drilling window and the speed of the rock](docs/v10/pressure.png)<br>**Pressure** below a fast delta, with the drilling window and the pipe strings of any well. | ![The chance of oil or gas in sixty versions of one basin](docs/v10/chances.png)<br>**Where would you drill?** Sixty versions of one basin, the chance of a find, and what decides it. |
| ![Shots with several of 34 kinds of noise](docs/v10/noise-shots.png)<br>**Noise in the shots**, as it is recorded, and what is left of it in the image. | ![Beds as surfaces around a salt diapir, with seismic sections](docs/v10/space-beds.png)<br>**3D view** with beds, bodies, sections, wells, shots and rays. |

## Write your own wave equation

Type the equation, press **Shoot**, and it runs through your earth. The engine places the grid, finds the time step, absorbs the edges and writes machine code in the browser. Nothing to install.

    p.tt = vp^2 * (dx(dx(p)) + dz(dz(p)) + source)

**A library of 60 equations** is ready, 11 of them in 3D on the processor or the graphics card: elastic, shale (VTI and TTI), fractures, shear wave splitting, Love waves, Q, Biot’s porous rock, earthquakes, 4D and Born scattering. Each names its source and how it was checked. **Inversion with your equations** turns them around: it finds P and S velocity, density or anisotropy from the records, and shows what happens when the search uses simpler physics than the earth.

![Seven elastic earths, each searched with three kinds of physics](docs/v10/compare-physics.webp)
 Keep your own, or share them as a link.

![The library](docs/v10/equation-library.webp)

Acoustic and elastic shots over a salt body agree with Devito, an independent program, within 0.3 % at every receiver. [How it was compared](VALIDATION.md). Open **Waves → Equation engine**.

**Every result kept, in 3D.** Each model and each run is stored on your disk and listed in folders in the 3D view. Tick as many as you like to see them together.

**Change the earth in words.** *Put a salt dome 2 km wide at 6 km. Add a gas sand 60 m thick, 1800 m deep.* The assistant draws it, works offline, and **View → History** takes you back to any state by its picture.

**An assistant with its own language model.** Trained from nothing for this program, 3 MB, on your computer. It turns free wording in English, French, Spanish and German into steps, works offline, and asks before it changes anything.

**From a section to an earth.** Networks trained on earths made here remove noise, find salt and read soft and hard beds. **Interpret → Section to earth** turns that into a model whose synthetic fits your section.

**Errors that mend themselves.** When something does not fit, the app says what is wrong, offers a fix it has already tried, and makes it when you say yes.

**A shot in its parts.** One shot splits into direct waves, primaries, internal multiples, ghosts and surface multiples that add up exactly. See them as records and as waves in the earth. **Waves → A shot in its parts**.

**Born modeling.** Turn the depth image into the gathers that would give it, for one event or for the line without it, and migrate them back, all nodes or one alone, with least squares if you like. Any model of the library, in ISO, VTI or TTI with the anisotropy of the rock, with nodes or receivers at the surface. **Waves → Born modeling**.

**Which physics matters.** The same shot with everything and without shear waves, density, anisotropy, absorption or the free surface, to see what your target needs. **Waves → Which physics matters**.

**What the rock above takes.** How much of the wave lava, coal, salt and thin beds send back or absorb above a target, where, and at which frequency. **Waves → What the rock above takes**.

**Outcrop to seismic.** One piece of the earth as rock and as its migrated image at four frequencies, with the thinnest bed and the narrowest body each can show. **Waves → Outcrop to seismic**.

**Which noise hurts most.** Every noise goes alone into the shots over a target. See what the filter and the stack leave of it, and how many traces it takes. **Noise → Which noise hurts most**.

**Energy from beside the line.** A dome or a canyon that a 2D line never crosses still shows on it. See the false event, where a 2D migration puts it, and the patch of ground it came from. **Waves → Energy from beside the line**.

**Say what to do.** Press Ctrl K and type *Salt model in 200 m of water, 20 Hz and 10 % noise, then shoot at 5 km with elastic waves at 6 Hz*. The app lists the steps, runs them on your word, and can undo them all. It works offline and names the words it does not know.

![A wave from a typed equation](docs/v10/equation.webp)

## Five designs, one model

Choose the window you like in **File → Preferences**. The model and all functions stay the same. Open one now: [Earth block](https://amham2018.github.io/SeisModel-Studio/online.html?design=block), [Signal chain](https://amham2018.github.io/SeisModel-Studio/online.html?design=chain) or [Single sheet](https://amham2018.github.io/SeisModel-Studio/online.html?design=sheet).

![Designs of the main window](docs/v10/designs.png)

## Recover the velocity from the waves

Full-waveform inversion in the browser. Shoot your earth, start from a smooth velocity, and watch the layers and faults come back band by band. Try fewer shots, shorter offsets, missing low frequencies or noise, and see what is lost. **Waves → Full-waveform inversion**, or [see it run now](https://amham2018.github.io/SeisModel-Studio/online.html?view=inversion).

![The velocity comes back step by step, beside the true one](docs/v10/inversion.gif)

## Turn a picture into seismic

Load a drawing of a section or a photo of a cliff. Every colour becomes a rock, lines and words are filled from their surroundings, and you see at once how seismic would show it. **Earth → Picture to earth**

![A drawn section with a fault and salt, its rocks and its seismic](docs/v10/picture-to-earth.png)

## Find the oil

[**Play the basin of the day.**](https://amham2018.github.io/SeisModel-Studio/online.html?find=today) You get the seismic of a hidden basin, a budget and five wells. Buy better data or drill at once. At the end the basin shows its oil, and what the best wells would have earned. The same number always gives the same basin, so a class or a team can compare.

![A finished game: the wells, the oil and gas in the basin, and the best wells](docs/v10/find-the-oil.png)

## Can you trust it?

One click on **Results → Proof** solves twelve problems with exact answers on your own computer and draws the answers of the program over them. The largest difference is below 3 %, and most are below 1 %. Waves in layered rock were also compared with SPECFEM2D and Devito, two independent programs. A 3D shot over a salt ball agrees with Devito within 1 % at every receiver. [Results, limits, and what is not checked](VALIDATION.md).

![Answers of the program over exact answers](docs/v10/proof.png)

## Start with an example

Each link opens a finished model. Change anything.

| | | |
| --- | --- | --- |
| [![Salt basin](docs/examples/salt-basin-with-diapirs.png)<br>Salt basin with diapirs](https://amham2018.github.io/SeisModel-Studio/online.html?example=salt-basin-with-diapirs) | [![Deep-water channels](docs/examples/deepwater-channels-and-lobes.png)<br>Deep-water channels and lobes](https://amham2018.github.io/SeisModel-Studio/online.html?example=deepwater-channels-and-lobes) | [![Thrust belt](docs/examples/fold-and-thrust-belt.png)<br>Fold and thrust belt](https://amham2018.github.io/SeisModel-Studio/online.html?example=fold-and-thrust-belt) |
| [![Storage site](docs/examples/co2-storage-site.png)<br>CO₂ storage site](https://amham2018.github.io/SeisModel-Studio/online.html?example=co2-storage-site) | [![Carbonate platform](docs/examples/carbonate-platform-with-intrusions.png)<br>Carbonate platform with intrusions](https://amham2018.github.io/SeisModel-Studio/online.html?example=carbonate-platform-with-intrusions) | [![Growth faults](docs/examples/delta-cut-by-growth-faults.png)<br>Delta cut by growth faults](https://amham2018.github.io/SeisModel-Studio/online.html?example=delta-cut-by-growth-faults) |

[More examples](docs/manual.md#try-an-example)

## Read more

| Guide | |
| --- | --- |
| [Manual](docs/manual.md) | Every window, with pictures |
| [Tutorial](docs/tutorial.md) | Step by step, with exercises |
| [Geology](docs/geology.md) · [Regional models](docs/regional.md) | How the earths are made |
| [Forward modelling](docs/forward-modelling.md) · [Wave equation](docs/wave-modelling.md) · [Anisotropy](docs/anisotropy.md) | The methods and their limits |
| [Effects and noise](docs/advanced-effects.md) · [Processing](docs/processing.md) · [Attributes](docs/attributes.md) | What happens to the data |
| [Graphics card](docs/gpu-user-guide.md) | How to turn it on |

It works in current versions of Chrome, Edge and Firefox. **Help → Install and work offline** gives it its own window and icon, and it then starts without internet. Large 3D runs need a computer with a graphics card.

## Cite

> Hamdane, A. (2026). *SeisModel Studio* [Software]. https://amham2018.github.io/SeisModel-Studio/

GitHub gives BibTeX under **Cite this repository**. **File → Share and cite** in the app adds the version and a link to your model.

## Licence

© 2026 Ameur Hamdane. All rights reserved. You may use the software through the hosted application. See [LICENSE](LICENSE). Your models and files stay on your computer: [Privacy](https://amham2018.github.io/SeisModel-Studio/privacy.html). Published benchmark grids keep their own licences, [listed in the manual](docs/manual.md#published-benchmark-grids).
