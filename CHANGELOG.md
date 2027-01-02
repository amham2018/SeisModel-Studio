# Changelog

## v16.18.0 — The assistant has its own language model

**The assistant now has its own language model.**

- **Made for this program.** A small model of 3 MB, trained from nothing on sentences about SeisModel. It turns free wording into steps in English, French, Spanish and German: *put some oil in there, 40 m thick, 2.2 km down around kilometre 6*.
- **It asks first.** The steps are listed, and nothing changes before you say yes. It takes every number from your sentence and cannot invent one. When it is not sure, it says so.
- **Works offline and at once.** Nothing leaves the computer.
- **A large model as an option.** *Language model → Large* runs Qwen3 1.7B, a free model of 1.1 GB, inside the program on the graphics card or the processor. It knows more languages and also answers questions in its own words.
- The fixed rules, and a language model of your own by address, stay as they were.

## v16.17.0 — A quieter main window

**A quieter main window.** One line of tools at the top, one line for each panel, and the picture gets the room.

- The stage bar and the tool bar are one line. View › Stage bar brings the six stages back.
- Display settings of the sections open from a small button in their header. Three dots beside it list every function.
- The result panel shows the result, two choices and the picture. Display opens files, colours, gain and zoom.
- The 3D view keeps its controls on one line. Show lists corner, block, volume, sweep, measure, fit and sliders.
- The project tree lists only folders that hold something. The value under the pointer stands in the status bar.
- Explanations are hidden. View › Explanations shows them again. Smaller text, icons and rows throughout.
- The status bar no longer keeps an old imaging percentage.

## v16.16.0 — Assistant that works, elastic images

**An assistant that works through a task, and images from elastic shots.**

- **Assistant with a language model.** Connect one of your own, such as in Ollama or LM Studio. The assistant then understands free questions, looks up the model, the rock and the manual, calculates, tries changes in a copy, looks at the seismic, and does the work step by step. Changes run only on your word, or without questions if you choose so.
- **Find one on this computer** connects it with one click, and a model can be downloaded from the same panel. In the Windows program this connection could not work before. Now it does.
- **Without a language model** the assistant reads words with writing mistakes, and says what it read.
- **Elastic imaging.** The Windows program images 3D elastic shots and gives two images: from P waves, and from P waves that came back as S. Receivers may stand in water or in rock, and the rock may be tilted.

## v16.15.1 — Born modeling, image strength

**Born modeling: the remigrated image has the right strength again.**

- With a seabed between about 120 m and half a wave deep, the shots left a strong mark at the surface. It ruled the scale, so the real events were shown at about a tenth of their strength. That mark is gone. In the repeated case the correlation with the input image goes from 0.32 to 0.88.
- The scale of the comparison now comes from the strong events, so noise elsewhere cannot make them weak.
- A new check covers shallow water.

## v16.15.0 — Smaller type and icons

**Smaller type and icons, and the look of a desktop program.**

- Text, icons, rows and buttons are smaller everywhere, so more of the screen is left for the sections.
- The six steps of the work take one line instead of two.
- Windows uses its own system font, labels are plain text, corners are square and sliders are flat.
- The toolbar of the 3D view is smaller too.
- Larger sizes are still there, under settings: **Interface density**, **Text size** and **Control height**.

## v16.14.0 — 3D elastic waves in the native engine, and networks that learn from your marks

**3D elastic waves without a graphics card, and networks that learn what you mark.**

- **3D elastic waves in the native engine** of the Windows program: P, S and surface waves on all cores, for isotropic, VTI and TTI rock, with attenuation and a free surface.
- **Larger elastic models.** The grid may use most of the free memory of the computer. The graphics card engine stops at 40 million cells.
- **If the graphics card stops**, an elastic run goes on with the native engine.
- **Mark and teach**, under Results → Neural networks. Draw over what you look for, or choose a rock of a detailed earth, and a ready network learns it in a minute or two.
- Marks held back from the training tell how good the network is. It runs on all lines and real sections, and is saved as ONNX.

## v16.13.0 — Native 3D wave engine in the Windows program

**A compute engine of its own for the Windows program.**

- **3D waves on all cores.** Isotropic, VTI and TTI rock, attenuation, free surface, zero-offset volumes and reverse time migration run in native code, outside the page.
- **The same numbers.** Records agree with the engine of the page to about one part in a million.
- **Larger models.** The grid may fill most of the free memory of the computer. The limit in the page was 40 million cells.
- **It suits the computer.** The program chooses SSE2, AVX2 or AVX-512 code, and tries how many time steps at once suit the cache.
- **Automatic** uses it without a fast graphics card, and for grids that are too large for the card.

## v16.12.0 — Windows program with an installer

**A real Windows program.**

- **Installer.** `SeisModel-Studio-Setup.exe` adds the program to the Start menu and the desktop, without administrator rights. The portable file is still there.
- **Projects are files.** Ctrl+S writes the same file again. A double click on a `.seismodel` file opens it, and closing asks before changes are lost.
- **Recent files** in the File menu and on the taskbar icon.
- **Exports ask where to save**, with the Windows dialog.
- The window, its place and the text size stay for the next start.
- Long runs continue behind other windows, and computers with two graphics cards use the fast one.
- SEG-Y and LAS files offer the program under **Open with**.

## v16.11.0 — Born modeling rebuilt

- **Born modeling has a new engine.** The grid follows the wavelet, so gathers hold real frequencies with clean arrivals, and the migrated image shows the beds and faults of the input.
- **Any model.** Choose the model on display, a preset or an earth of the library, and a part of the line.
- **VTI and TTI from the model.** Epsilon, delta and the tilt of the beds follow the rock, and can be viewed.
- **Images of single nodes.** One node alone, or node by node side by side.
- **On the graphics card.** ISO, VTI and TTI run there when the browser offers it, with the numbers of the processor engine.

## v16.10.0 — A portable Windows program

- **Install** now offers a **portable Windows program**: one `.exe` with the whole application, without internet and without an installer. Every release brings a new one, built, scanned and tested by GitHub.
- The app through Edge or Chrome is offered beside it.

## v16.9.2 — Install from every browser

- **Install** is always in the top bar, in every browser. In Edge and Chrome one click installs the program, or the window shows where the browser keeps the command.
- In Firefox on Windows, which cannot install web apps, **Open in Edge** goes straight to the install there.

## v16.9.1 — Cancel and the Windows program

- **Cancel** in the wavelet, method and geology windows no longer undoes a change made right after it on a slow computer.
- The Windows program no longer tries to store itself for offline use. It never needs the internet.

## v16.9.0 — Born modeling in the workspace

- **Born modeling** now looks and works like every other window: its own tab, light and dark colours, palette and gain by right click, feet or metres, and help in the manual.
- Drag over an event and the rest of the image fades. Gathers, prediction, residual and the misfit of each iteration stand side by side.
- Its gathers are kept under **Saved data**, and the result goes into the report.

## v16.8.1 — An icon for every command

- **Every command has its own icon.** No two entries in the menus share one.
- The project tree and the title of each window show the icon of the menu entry that opens them.
- **Born modeling** (Waves) is now part of the app itself: it also opens at the short address and without internet.

## v16.8.0 — Desktop app, cleaner panels and which physics matters

- **Desktop app:** an **Install** button in the top bar of Edge and Chrome, also from the short address, with its own icon, a list of shortcuts, a start without internet and a check of this computer.
- **Ormsby and other wavelets** draw at once. Their own default values were refused before.
- **Method and Wavelet** are two separate tabs of one panel. The large wavelet window opens from its button.
- **Noise is tidier:** one line for each kind, with more settings behind the … on its own row.
- **Corrections** show on the displayed section while you change them. Apply runs them on the whole volume.
- New: **Which physics matters** shoots a model with and without shear waves, density, anisotropy, absorption and the free surface, and tells which ones a target needs.
- New icons: tools beside each other no longer share one.

## v16.7.0 — Flood basalts and a coal basin

- Two new detailed earths, 29 in all: **Flood basalts over a rift**, with some thirty lava flows, feeder dykes, sills and tilted blocks below, and a **Coal basin with old workings**, with seams, old rivers, small faults and mined panels.
- Ask for them in words: "Lava flows with shots", "Coal basin at 80 Hz".
- The manual now gives the quality of the salt network measured on 120 unseen sections.
- A frequency that needs finer samples now sets them by itself, also just below the limit.

## v16.6.0 — Sea ice, clocks and old recorders

- Four new kinds of noise, 34 in all: **cracking sea ice** with its falling whistles, **drifting clocks**, a **wandering zero line**, and records **clipped by the recorder**.
- Two new ready conditions: **Under sea ice** and **Old land instruments**.
- The ranking of noise includes them, and the assistant knows them: "Put the noise under sea ice in the shots".
- The project map fits on one screen again.

## v16.5.0 — What the rock above takes

- **What the rock above takes** (Waves): how much of the wave lava, coal, salt and thin beds send back or absorb above a target, where on the line, and at which frequency.
- Every echo between the beds counts. Echoes and absorption are kept apart, and the worst stretch of depth is marked.
- Click any point of the map to study it, and take the frequency that loses 6 dB less back to the model.
- Checked against exact formulas for one boundary, for a plate, for energy and for Q.
- A missing icon in the Noise menu is fixed.

## v16.4.0 — Lava, coal, dissolved salt, coral and shallow gas

- Five new events in the geology builder: **stacked lava flows**, **coal seams with washouts**, a **salt edge dissolved by water**, **cold-water coral mounds** and **shallow gas pockets**. The builder now has 80.
- Four new ready histories: Oil hidden under lava flows, Coal basin cut by old rivers, Salt eaten by water, Coral mounds over shallow gas.
- Say it in words: "Stacked lava flows over fault blocks" or "Coral mounds and shallow gas".

## v16.3.0 — Outcrop to seismic

- **Outcrop to seismic** (Waves): one piece of the earth as rock, and as its migrated image at four frequencies.
- For each frequency: the thinnest bed, the narrowest body and the share of beds that show with a top and a base of their own.
- The steepest dip that the survey images shapes the picture, so you see why short lines make wide edges.
- Take the frequency you like back to the model with one click. The window warns when the cells of the model are too coarse for it.
- A canyon or ridge placed beside the line by the assistant now runs along the line and stays at the distance you asked for.

## v16.2.0 — Which noise hurts most

- **Which noise hurts most** (Noise): every layer of noise goes alone into the shots over a target. See what is left on one trace, after a filter and after the stack.
- It says how many traces the stack needs to reach the signal to noise you want, and when stacking will not do it.
- **Switch off the worst** and rank the rest. The noise window has a button for it, and the report a chapter.
- The assistant answers "Which noise hurts the target most in the desert?" and "How many folds do I need?".

## v16.1.0 — Energy from beside the line

- **Energy from beside the line** (Waves): a dome, reef, ridge, canyon or step that a 2D line never crosses still shows on it. See the line with and without it, and where a 2D migration puts the false event.
- **Where it comes from**: click any moment of the section, and the map shows the patch of ground that sent it, its distance from the line and its depth.
- A 3D model brings its own shape beside the line. Save the sections as SEG-Y.
- The assistant answers "What comes from beside the line?" and "A reef 500 m beside the line".

## v16.0.0 — Five rarer earths

- **Five rarer earths** among the detailed earth models: an Arctic shelf with permafrost, carbonates under a dune sea, mud volcanoes over folds, a buried impact crater and a pull-apart basin on a great fault. There are 27 now, each as a line or a volume, with any seed.
- **Five new rocks**: dune sand, frozen ground, mud breccia, impact breccia and impact melt, with their own speeds, density, resistivity and magnetisation.
- The neural networks train on the new earths too.

## v15.99.0 — A shot in its parts

- **A shot in its parts** (Waves): one shot splits into direct waves, primaries, internal multiples with losses, ghosts and surface multiples. The five parts add up to the whole shot.
- See them as records, as waves in the earth, at one receiver, or as strength against time. Untick a part to see the shot without it.
- Save all parts as SEG-Y, for training or for a talk, or the waves as a video.
- The assistant does it too: "Take a shot apart into primaries and multiples".

## v15.98.0 — Noise of the field, twice as rich

- **15 new kinds of noise in the shots:** guided waves of shallow water, mud roll, the shot before, echoes from objects, drillship, cable strum, whale calls, scattered ground roll, traffic, rain, ringing receivers, wind turbines, a distant earthquake, and the shaken box and fading light of a fibre. There are 30 now.
- **8 new conditions:** shallow water, cable on a soft seabed, beside a drillship, whales near the line, city, storm on land, wind farm and fibre in a trench.
- **Ask for it:** "Put the noise of a wind farm in the shots" or "Add whale calls to the shots".

## v15.97.0 — Rarer geology, and geology in words

- **13 new geological events:** impact crater, mud volcano, gas pipes with pockmarks, collapse pipes, kimberlite pipe, iceberg furrows, pull-apart basin, gravity rafts, laccolith with forced fold, layered intrusion with ore, stringers in salt, fracture corridors and permafrost. The geology builder now has 75.
- **9 new scenarios** use them, from an impact crater under quiet beds to kimberlites below permafrost.
- **Geology in words:** ask the assistant for "a model with a gas reservoir under a salt dome". It orders the events and fills the trap to its spill point.
- The assistant also answers "How deep is the salt?" and "What is the biggest risk?", and "Make the image sharper" now does it.

## v15.96.0 — How sure is the depth?

- New **Interpret › How sure is the depth?** Draws hundreds of possible depths of a surface that agree with the wells, and searches each one for the trap.
- Maps of the chance to lie in the trap and of the doubt, possible depths in section, P90, P50 and P10 of the rock above the spill point.
- It marks the place where one more well helps most, and goes on in *Plan a well*.
- Works on library earths, layered models and loaded depth surfaces, on lines and in 3D. It has a card on the Project map, a page in the report, and CSV files.
- Ask the assistant: *How sure is the depth of this trap?*, *Possible depths with an error of 4 %*.

## v15.95.0 — Project map with the newer windows

- **Project map** now holds the newer windows: Volumes and risk, Near surface, Shallow site survey, Sweeps and shots at once, Small quakes, and Earth to decision. Each card tells what it found and whether it still fits the model.
- **Update** and **Update everything** run them again after a change of the model.

## v15.94.0 — Shallow site survey

- New **Survey › Shallow site survey**: boulders below a shallow sea, for wind turbines and platforms. Sail sparker, boomer, chirp or small air-gun lines and see which stones they find.
- A map with the stones found and missed, the section of every line, the ground at the pile with a cone log, and the best distance between lines.
- The chance that a pile meets a stone, with and without the survey, and a button that finds a clear place nearby.
- Save the stones, the cone log and the line (SEG-Y). The report has a page for it.
- Ask the assistant: *Find boulders with lines 10 m apart*, *Find a clear place for the pile*.

## v15.93.0 — An assistant that does more

- **The assistant works in the newer windows.** *Record with two boats at once*, *Can a surface array hear magnitude -1?*, *Find the near surface from first arrivals*: it sets them up, runs them, and answers with numbers and a picture.
- It understands *make the water deeper*, *double the frequency*, *show me a shot over the salt*, *compare 20 Hz and 30 Hz*, and orders joined by *then*.
- Overlapping shots come apart more safely: what the other shots add is taken from the records, so a light overlap should lose less detail.
- The network that finds salt was trained longer. On 30 other synthetic sections its overlap rose from 46 to 48 %. The manual now gives this number too, and says what it mistakes for salt.
- *Worth of the seismic* explains itself on the regional model in place of an error.

## v15.92.0 — Near surface from first arrivals

- **Near surface from first arrivals.** Put weathered ground, a buried valley or a frozen lens on your model, shoot a line, and find the velocity again from the first arrivals.
- See the delay of every place, what it does to the image, and what remains after correction.
- Load the picks of your own line and run the same inversion. Velocity and delays save as tables.

## v15.91.0 — Small quakes

- **Small quakes.** Microseismic events of a fractured well, a CO₂ store or a geothermal well in your model: recorded by your array, placed from their arrival times, and compared with the truth.
- See what a velocity error does to the places, and how perforation shots repair it. Map the smallest magnitude that an array hears.
- Any event opens in Borehole seismic for the full wavefield.

## v15.90.0 — Sweeps and shots at once

- **Sweeps and shots at once.** See your line as a crew records it: vibrator sweeps with harmonics and slip-sweep, or air guns that fire before the last record has ended. Then take the shots apart again and compare three images: clean, as recorded, separated.
- A quick line of your model is there at once. The shots of the prestack line work too, and the separated ones can go back into it.
- *Shoot and image* in Earth to decision runs behind its own window.

## v15.89.0 — Worth of the seismic

- **Worth of the seismic.** *Volumes and risk* now tells what a survey is worth before the well: drill now, shoot first, or leave it. It takes the chance of the target, how often the seismic of this model is right, and your prices, and shows where the choice turns.
- *Earth to decision* and its report carry the answer. Ask the assistant: *Is the seismic worth it?*

## v15.88.0 — From a real line to a target

- **From a real line to a target.** *Section to earth* now names the rocks: the soft or the hard beds are sand, the hardest few limestone, the rest shale. *Use and find the best target* fills the traps of your own line and ranks them.
- **Velocity from your wells.** The trend of the new earth comes from your well logs, from a table, from your present model, or from two numbers as before.
- Filling a trap keeps the texture of the sand in it.

## v15.87.0 — Earth to decision

- **Earth to decision.** One button fills the traps, finds and ranks every target, and works out volumes, seismic, survey and well for the best one. One board says what speaks for and against it. Click a row for another target, a card to go on in its window, and save it all as PDF or slides. It starts from the start page too.
- **The assistant answers *What should I drill?*** with the same board.

## v15.86.0 — Volumes, risk and better salt

- **Volumes and risk.** P90, P50 and P10 of the oil, gas or CO₂ in a target, from its own shape down to the spill point and a low and high guess for everything else. Bars show what drives the answer. The chance that the target is there rises when the seismic shows it. All targets can be added up, with the chance that all are dry.
- **A much better salt network.** It now looks at a coarse picture of the section and sees whole salt bodies: 75 % overlap with the true salt on earths it has never seen, 65 % before. Training your own salt network starts from it.

## v15.85.0 — Synthetics that look like your data

- **Like my data.** Measures a real section and gives your model the same character: the spectrum of the wavelet, the loss of high frequencies as Q, the strength and band of the noise, and the gains and shifts from trace to trace. A table and the spectra show your data beside the model, before and after.
- **Training data like your own section.** The same character, varied a little, for every model of a training set.
- Small noise and trace changes keep their decimals when a kind of data is applied or a project is loaded.

## v15.84.0 — Fill the traps, rank the targets

- **Fill the traps.** Oil and gas rise through the connected sands of any detailed earth or grid and fill them to the spill point, or until the seal gives way. Oil, gas, or gas over oil. Click a trap to fill or empty it, or tell the assistant: *Fill the traps with gas over oil*.
- **All targets.** Study a target now finds every body of oil, gas and CO₂, in a line or a volume, and ranks them on a map: area, amount in place, class, the chance to see each one and the chance to tell its fluid from water.
- Plan a well follows the line on view in a volume.

## v15.83.0 — Study a target

- **Study a target.** One page about one bed: does it show, can its thickness be read, does the fluid show, is the survey good enough, would an electrical survey help, can it be drilled. With the traces, the reflection by angle for oil and for water, and every frequency. Save it as PDF or slides, with the survey and the well for the same target.
- The assistant understands *Study the oil sand*. A right-click on a section offers *Study this bed*.
- *Find the thickest oil or gas* takes the middle of a wide sand.

## v15.82.0 — Survey for a target

- **Survey for a target.** Point at a bed and get the frequency, farthest offset, receiver and shot spacing, line length, record and source depth it takes, from rays through the rocks above it. One press puts it into the shots, the prestack line or the wavelet. Also by right-click on a section, or ask the assistant: *Design a survey for a 15 m sand*.
- **Long lines of shots.** "Only the earth around each shot" gives every shot its own piece of the model. Records are the same, long lines run several times faster, and higher frequencies fit.
- The network that finds salt has learned more.

## v15.81.0 — Interactive pages

- **Interactive page.** Velocity, density, rocks, the seismic and any result in one HTML file. Readers zoom, read values and rocks, compare two panels or swipe between them, and go through the lines of a volume, without this program and without the internet. It can hold a link that opens your model. [Example](https://amham2018.github.io/SeisModel-Studio/docs/pages/salt-walls.html).

## v15.80.1 — Fix for the other designs

- Fixed: with a design other than the first one, menus and steps could stay unfinished when the page opened.

## v15.80.0 — Your own functions

- **Your own functions.** Write a few lines that run on a trace, a section or the rock of every cell. Before, after and the difference follow as you type. Ten examples to start from, fields made from comments, errors with their line.
- Keep functions in the browser or share them as files. A function runs apart from the page and without the internet, and one from a file waits until you press Run.
- The result goes to the main window, or becomes your earth over all its lines. The assistant knows functions by name: *apply automatic gain*.

## v15.79.0 — What if

- **What if?** Ask the assistant *What if the oil sand was brine sand?*, *What if there was no salt?* or *What if I used 40 Hz?* It makes the change, draws the seismic before, after and the difference, says how much changes and where, and puts the model back. One button keeps the change.
- A wavelet that is too sharp for the samples of the model now gets finer samples when you ask in words.

## v15.78.0 — Plan a well

- **Plan a well.** Point at a target and see the path, the rocks and logs it would meet, pressures, mud weight, strings of pipe, and dangers such as shallow gas and rising pressure. Move the target, the well head and the turn by hand.
- Horizontal wells steer to stay in the rock of their target.
- **Add to my wells** gives the plan to the project with tops, times and logs. **Borehole seismic in it** shoots into it.
- Ask the assistant *Where should I drill?*, or right-click a section: **Plan a well to this point** and **Can a sand be seen here?**
- Fixed: the Stop button of Project map or Reservoir model could act on the other window, and a note in Detailed earth models could show the text of Electrical surveys.

## v15.77.0 — Can I see it?

- **Can I see it?** Ask the assistant *Can I see a 20 m gas sand 1800 m deep?*, *How thin can an oil sand be?* or *What frequency do I need?* It tries the body in a copy of your earth, at your frequency and noise, and answers with the traces, a table and what would help. One button puts the body into the model.
- For oil, gas and salt below the sea the answer also says whether an electrical survey would find it.

## v15.76.0 — Slides

- **Slides.** The report can be saved as a PowerPoint file, with editable text and tables and one slide for each figure.
- **Electrical surveys** are part of the report.
- Fixed: the report gave a water depth of zero for changed earths.

## v15.75.0 — Talk to the earth, 3D equations, networks, electrical surveys and a project map

- **Change the earth in words.** Tell the assistant to put a salt dome, a gas sand, a channel or a coal seam into the model, replace one rock by another, or make it faster.
- **History.** Every state of the model with its name and a picture. One click goes there. Changed earths stay on this computer, so undo and drafts never ask for a file.
- **Equation engine in 3D.** Your own equations run in a box around the shot, on the processor or the graphics card, with 11 equations ready and a picture you can turn.
- **Neural networks.** Remove noise, and read soft and hard beds on any section. A third one finds salt; it is a first version and still misses a lot. Train them further on your own earths, and export ONNX.
- **Section to earth.** A model is built from a section until its synthetic fits.
- **Electrical surveys.** Resistivity of every rock, magnetotellurics in 2D and a source on the sea bed, with and without the oil, and EDI files.
- **Project map.** What feeds what, what is out of date, and one button that updates everything.
- **Saved data.** A gallery of every result: compare two with their difference, bring back the model that made one, and write SEG-Y.
- **Send to.** Any section or velocity goes straight into another tool.
- **Open any file.** Drop a file on the program and it finds the right place.
- **Assistant.** Solves the equations of the library and passes results on when asked, and names the rock at a point.
- Fixed: unnamed beds of drawn earths were listed under a wrong rock name.
- **Notes on the sections.** Press N and draw arrows, boxes and words on the seismic or the earth. They stay with the ground and are saved.

## v15.74.0 — Automate

- **Automate** (Results): write the steps in plain English, put several values in braces, and every combination runs by itself. Pictures, a chart and a table stand side by side, and go into the report
- Six ready scripts, from frequency against noise to one survey over four earths. Your own are kept, and **Record what I change** writes them for you
- Any run can become the open model. Otherwise your own model comes back at the end
- The assistant starts it: *Try 10, 20 and 40 Hz*
- A **?** in the title of every window tells what the window is for

## v15.73.0 — The assistant

- **Assistant** (Ctrl J): a conversation beside the model. It builds earths, sets and shoots, explains what is open, and answers from the manual. It works without the internet
- **Explain this point** on a right click: the rock, the bed, whether it is thick enough to be seen, the nearest reflector, and echoes of the sea bed that arrive at the same time
- **Review my model**: what keeps a model from looking like a real survey, each with a button that mends it
- More than 50 words of the trade explained, with the numbers of your own model
- A language model of your own can be connected, on your computer or a server. What it wants to do runs only when you press the button

## v15.72.0 — Inversion in detail, and saved data on the desktop

- Inversion, Records: observed, modelled and difference of a shot side by side on one scale, or observed and modelled in turns. Click a receiver to lay both traces over each other and read the time shift. Save the records makes one picture for a paper.
- Inversion with your equations: choose acoustic or elastic waves, and isotropic, VTI or TTI rock. Four new equations read epsilon, delta and dip from your earth. A model without anisotropy can take a typical shale for the study.
- Several properties at once: P velocity with density, S velocity, epsilon and delta. Compare parameters shows what each of them adds. Everything else can be known exactly or only smoothed.
- Details lists the engine, the grid, the wavelet and the method of each inversion.
- Saved data: all folders now stand in the Project tree of the main window as well. Click a name to see it, tick it for the 3D view. Inversions, equation shots and processed seismic are saved too.

## v15.71.0 — Kept data on disk, in folders in the 3D view

- Kept data: every model and every run is stored on the disk of your computer and listed in folders in the 3D view. Tick any number of them to see them together, one behind the other or in place.
- Stored data is read from disk in parts, so the list may be much larger than the memory. It is there again when you come back.
- View opens a stored section flat in the seismic panel. Nothing is deleted by itself.

## v15.70.0 — Errors that mend themselves

- Errors that mend themselves: when something does not fit, a window says what is wrong, names the fix and asks. Yes makes the change and calculates again, No leaves everything as it is, Undo takes the fix back.
- Fixes for the model are tried with the checks of a calculation before they are offered. In the tool windows the old values return when a fix does not hold.

## v15.69.0 — Say what to do, and S velocity from the rock

- Say what to do: Find a tool (Ctrl K) takes a request in plain English, shows the steps, runs them on your word and can undo them all. It works offline and names the words it does not know.
- New models take the S velocity of the rock, slow in soft beds, in place of Vp / 1.8. Saved projects and links keep their values. Both rules can be chosen.
- Seabed stiffness: one click shows how stiff the seabed may be before an acoustic inversion harms the rock.
- Ctrl K also works while a tool window has the focus.

## v15.68.0 — Compare physics over several earths

- **Compare physics over several earths**: tick up to six ready-made earths next to your own, and one table shows where simpler physics helps the rock and where it harms it. Your model stays as it is.
- The numbers of all earths go into one file, and the project report holds every earth with its pictures.

## v15.67.0 — What simpler physics costs

- **Compare physics** in Inversion with your equations: one earth, searched with up to six kinds of physics. A table and pictures show how wrong the velocity is and how much of the records stays unexplained.
- All searches share the start, the grid and a fitted wavelet. The table can be saved, and the project report can hold the comparison.

## v15.66.0 — Inversion with your own equations

- **Inversion with your equations** (Waves, Study): finds P and S velocity, density or anisotropy from the records with any equations of the engine, also your own. The gradient is made from the equations themselves.
- The records can come from other physics than the search, for example an elastic earth and an acoustic search. A wavelet is fitted for every shot, and the app says when a better fit made the rock worse.
- The Equation engine is up to twice as fast on the processor.

## v15.65.1 — Cancel restores at once

- Repaired: **Cancel** in the setup windows brings your settings back at once. Before, they came back a moment after the window closed.

## v15.65.0 — Your own equations on the graphics card

- **Equation engine on the graphics card**: every equation, also your own, is turned into a program for the graphics card. **Runs on** chooses the card, the processor, or automatic.
- All 49 equations of the library give the same records on both.
- A shot is prepared about twice as fast, and the check for unstable equations now looks at the whole wavefield.

## v15.64.1 — Runs that no longer stop each other

- Repaired: a preview could stop at "Modelling cancelled" and stay there when the section was updated at the same time.
- Repaired: **Compare methods** and other long runs could wait for ever when the section was generated meanwhile. Runs now share the workers, and stopping one leaves the others alone.

## v15.64.0 — A library of wave equations

- **Equation engine, library**: 49 ready wave equations with their wavefronts, source in the literature and how each was checked. Shale and tilted rock, fractures, shear wave splitting, Love waves, other sources, Q, Biot's porous rock, 4D, Born scattering and more.
- Keep your own equations in the library, open them from a text file, or share them as a link.
- New words: `m.t = …` for a memory of the rock, `smooth(vp, 300)`, `xs`, `zs`, `hz` and `pi`, and a free surface for SH waves.
- Every equation is tested against exact waves, exact speeds, separate runs or another program.

## v15.63.0 — Write your own wave equation

- **Waves → Equation engine**: type a wave equation and shoot your earth with it. The engine places the staggered grid, finds the time step, absorbs the edges and writes machine code in the browser. Six equations are ready: acoustic, changing density, elastic, VTI, TTI and loss.
- Movie, record, wavefronts from the equations, and the code that was written. Keep a record to compare two equations.
- Checked against Devito, an independent program: acoustic and elastic shots over a salt body agree within 0.3 % at every receiver, tilted anisotropy within 1.5 %. See VALIDATION.md.

## v15.62.0 — 3D waves against an independent program

- The **3D waves** are now compared with an independent program, Devito: a shot over a dipping bed and a salt ball agrees within 1 % at every receiver. See VALIDATION.md for the table, the limits, and how to repeat it.

## v15.61.0 — A safer start for the inversion

- **Full-waveform inversion** that starts too far off now says which lowest band would be safer, with a button that starts again there. It says so when no useful band is low enough.

## v15.60.0 — Privacy

- **Help → Privacy**: a page that says what stays on your computer and what is sent. Models, SEG-Y files, wells and results are never uploaded. The one outside request of the program is the visit counter.

## v15.59.0 — Links to a design

- A link can open the program in one design, for a post or a talk: `online.html?design=block`, or `original`, `chain`, `sheet`. The design you chose for yourself stays.

## v15.58.0 — Five designs

- **File → Preferences** has five designs of the main window, each with a small drawing: **Workspace**, **Original**, **Signal chain**, **Single sheet** and **Earth block**. They are also under View. One click changes the window. The model, the settings and open work stay.
- **Original** has a ribbon with one tab for each menu. **Signal chain** shows the steps from earth to record as pictures of your model. **Single sheet** puts seismic, well and velocity on one sheet. **Earth block** shows the model as a solid that you turn and cut.
- Every function is in every design, the new ones too. Windows and pages of settings take the place of the step and give it back when they close.
- Earth block and the steps list the rocks of a detailed earth, and a click shows one in 3D.
- Each design keeps its own layout and colours, and your choice opens again next time.

## v15.57.0 — Inversion on land

- **Full-waveform inversion** works on hilly land. Air and loose ground above the hills are filled with the rock below, so the shots stand on rock.

## v15.56.0 — Inversion by one click

- The start page has a card **Recover the velocity**. It runs the inversion of the present earth by itself.
- **File → Guided work → Test an inversion** leads from the earth to the inversion, the images and the report.
- The link `online.html?view=inversion` opens the program and starts the inversion, for a post or a class.
- The Guided work window is as tall as its content.

## v15.55.0 — Images with every velocity

- **Full-waveform inversion** has an **Images** tab. It shoots your earth at a higher frequency and migrates the same shots with the starting, the recovered and the true velocity, so you see what a better velocity is worth.
- Each image says how much it agrees with that of the true velocity. The images go into the report as well.
- More memory for the waves that the inversion keeps, so large earths lose less detail.

## v15.54.0 — Inversion as a movie

- **Full-waveform inversion** has a **Movie** button. It plays the velocity as it comes back, beside the true one, and saves it as a video or a GIF.
- The same movie is in the list of **Results → Movie for a talk or post**.

## v15.53.0 — Full-waveform inversion

- **Waves → Full-waveform inversion** is new. It shoots your earth, starts from a wrong velocity, and brings the layers and faults back band by band, on all cores of the processor. You see the velocity after every step.
- Choose the start, the shots, the offsets, the lowest and highest band, and noise. The window warns when too many arrivals start half a cycle away from the records.
- See what is still wrong, how the misfit falls, and what the records still hold. Take the result as your earth, save the picture or the numbers, or add it to the report.
- **Results → Benchmarks** opens on its settings again.

## v15.52.0 — Paper package

- **Results → Figure for a paper** has a **Paper package** button. One zip holds the figure (PNG and SVG), the numbers of every panel as NumPy files, a Python script that draws the panels again, the model file, a link that opens the model in the browser, a methods paragraph and the citation.
- The methods paragraph names the model, the method, the sampling, the wavelet, the noise and its seed as they were used.

## v15.51.0 — Firefox polish

- Sliders in Firefox now look like the rest of the workstation, in every window and in the 3D bar. Before, Firefox drew them with a white track.

## v15.50.0 — Fractures and azimuth

- **Fractures and azimuth** (Waves menu): the exact reflection from a bed with one or two sets of vertical fractures, in every direction. Gas, oil, water or empty cracks.
- A gather by azimuth with the top and base of the bed, maps of amplitude and delay in all directions, and the speeds of P and both shear waves.
- **Can a survey read it?** 400 surveys with other noise show how often amplitudes and times give the right direction.
- Take the rocks from your own earth, save the amplitudes as CSV, or add the gather to the report.

## v15.49.0 — Picture to earth

- **Picture to earth** (Earth menu and start page): load, drop or paste a drawing of a section or a photo of a cliff. Its colours become rocks, and the seismic is shown at once.
- Lines and words are found and filled from their surroundings. Click an area to change only that one, for example to gas sand.
- Velocity, S-wave velocity and density follow from the rock and its depth. Thin beds follow the rocks, and a photo can lend its light and dark.
- Use the earth in the main window, shoot it, or go on in the Earth editor. The picture never leaves the computer.

## v15.48.0 — Menus in order

- The menus are grouped by what you want to do, with a heading on every group. All 138 functions are listed once.
- The Earth menu now reads: ready earths, build your own, change it, rocks, wells.
- The guides name the menus as they are today, and a test keeps it so.
- New figure of carbonates below layered salt in the README and the manual.

## v15.47.0 — Find the oil

- **Find the oil** (File menu and start page): the seismic of a hidden basin, a budget and five wells. Every basin has grown, sunk, got warm and filled its traps by the rules of Basin through time.
- Buy sharper seismic, a fluid section or a heat study before you drill. Each well shows its rocks and says why it is dry.
- The answer shows the oil and gas, the ways they took, and the wells that would have earned most.
- Everyone gets the same basin of the day. Share the result with a link, save the picture, or take the basin as your earth and shoot it.

## v15.46.0 — New earths, and the app without internet

- Three new detailed earths. **Carbonates below layered salt**: lake carbonates on rift highs under folded halite, anhydrite and potash salts. **Contourite drift and sediment waves**: a mound, a moat, climbing waves, slumps, coral mounds, gas pipes and hydrate. **Shale play with broken zones**: a slow source shale on land with collapsed caves, strike-slip faults and fracture swarms.
- New study **Do layers inside salt matter?** It draws the carbonates with one velocity for all the salt and measures the false relief.
- **Install and work offline** (Help): its own window and icon through the browser, without a download or a warning, and it starts without internet.
- **A tour** (Help): one page that follows a basin from the river to the image.
- Earth to image shows how far a run is and about how long it still takes.
- Fixed: an error when the Training data window left its first picture.

## v15.45.0 — A clear front page

- The **front page on GitHub** is new: what the program does on one screen, with pictures, examples and the exact checks. The long text is now the manual in `docs/`, and old notes are in `docs/history/`. All links were checked.
- **Earth to image** and **Noise in the shots** show your earth and its ideal seismic before the first run.
- The menu item **Image quality** now opens a window with the same name.
- The Save picture button of the Proof window worked on another window. It now saves its own picture.

## v15.44.0 — Proof

- **Proof**, a new window under Results. One click solves twelve problems with exact answers on your computer and draws the answers of the program over them: waves in 2D and 3D, ghost, reflection, absorption, reciprocity, energy at an interface, travel times in shale, gravity, trapped water and moving salt. The largest difference is below 3 %, most are below 1 %.
- Two more checks compare your **graphics card** with the processor and with an exact 3D wave.
- Save the table or a white sheet with all pictures for a paper. The report has a section for it.

## v15.43.0 — Pressure

- **Pressure**, a new tab of Basin through time. Mud that is buried fast cannot let its water out, so pressure builds up. The program follows this layer by layer through the history of the basin, with sands that lead water sideways.
- Click the section to place a well: **drilling window**, mud weight and the strings of pipe it needs, and the speed of the rock with and without the pressure. Save the numbers as a table, or the history as a movie.
- **The seismic feels it.** Rock under pressure is softer, slower and lighter in the earth that you shoot. A tick switches this off.
- New basin: **Fast delta on soft mud**, also as an example on the start page.
- Sinking of a basin can be set up to 3,000 m per million years.

## v15.42.0 — Every window opens with your earth

- **No more black windows.** Wave equation, Field survey, Prestack line, Borehole seismic, Compare methods, Compare runs, Output set, Training data, Test many models, Rocks and angles, Well panel and Surfaces open with your present earth, and with the plan of the run drawn on it: shots, receivers, wells and channels move as you change the settings.
- **Wells** on a single line stand in their earth. A volume keeps its map.
- **Report** makes its preview by itself.
- **Rocks and angles** has a button that opens a detailed earth when the present one has no named rocks.
- **Can it be seen?** The angle labels no longer lie on top of each other.

## v15.41.0 — Where would you drill?

- Chances: sixty versions of one basin with uncertain heat, source rock, seals and sands show where oil or gas is likely
- Click the section to place a well: the chance of a find, how much oil and gas it meets, and at what depth
- Volumes in traps for P90, P50 and P10, and a chart of what decides them, all as numbers for a spreadsheet
- The map grows case by case while it calculates
- Two new examples on the start page: follow oil into its traps, and where would you drill?

## v15.40.1 — Back where you were

- Closing a window that was opened from another window brings you back to that one, not to the model
- The SEG-Y window keeps its survey while you look at the volume or at another tab
- A tidy title bar on small screens

## v15.40.0 — Traps that fill

- Oil and gas through time: drag the time or press Play, and watch the source rock give oil, the oil climb and the traps fill
- Oil that is already in a trap starts again when the trap tilts, breaks or is buried, so what is there today depends on the whole history
- A chart shows how much oil and gas is in traps, how much was left behind and how much escaped, and the movie window can save it all as a video or GIF
- Sands of grown basins are now beds that reach for kilometres and follow the sea level: sand while the sea is low, mud and coal while it is high
- When a grown basin is full, the river carries the rest out to sea instead of piling it up
- A better example basin: a row of traps over moving salt

## v15.39.1 — Panels in their place

- The settings panel between the two plots no longer slides under the earth model
- Switching the map on a bed off always removes it from the 3D view, also while it is being made
- The search field leaves room for undo, redo and save in narrow windows

## v15.39.0 — Oil and gas

- **Oil and gas in a grown basin.** Earth → Basin through time has a new tab. It follows the heat and maturity of the source rock while it is buried, lets oil and gas rise along the easiest way, and fills the traps. Gas lies on oil.
- See **maturity, temperature or fluids** on the section. Click a place for its burial history, with the moment of the first oil and gas.
- New ready-made basin **Oil and gas beside salt**: 45 million years, with three filled sands above each other. Used as your earth, its gas and oil sands show in the seismic.
- Maturity uses EASY%Ro (Sweeney and Burnham, 1990). How much oil leaves the source, and how much the shale holds back, are simple rules that you can change.

## v15.38.2 — Previews with settings

- **Right click** on the seismic or velocity preview inside a window opens its view settings, like everywhere else.
- **Wavelet and Method** leave the tab bar after Apply or Cancel.
- The Earth editor has its icon in the menu.

## v15.38.1 — Windows that answer

- **Reservoir model** runs its uncertainty study again. Three of its controls shared a name with the CO₂ monitoring window, so Run, the seed and the table went to the wrong place.
- **Time sections** end just below the model. Changing depth to time used to give 8.8 s of mostly empty record.
- **Escape** puts down the tool in your hand first and then closes the window. It also closes an open menu again.
- **Basins through time** used as an earth no longer have thin rock above the sea.
- **Spectrum** opens beside the seismic in the four views, not on top of it.

## v15.38.0 — Seismic through time

- Seismic through time: the section and the 3D block of a growing basin can show the seismic of every moment. Press Play and watch reflections form, bend and get cut.
- The movies of a basin show it too.

## v15.37.0 — Basin in 3D

- 3D block in Basin through time: the land with its river, a clear sea and the layers on two cut faces. Drag to turn it, use Cut to look inside, and press Play.
- Movie for a talk or post: a basin that fills, in 3D, as a video or a GIF.
- A line becomes a volume by itself when you open the 3D block or the map.

## v15.36.1 — Shots that fit

- Wave equation, 2D: the first frequency and record length now suit the model, so a shot on a regional line runs at once.
- A shot that is too large offers the highest frequency that fits, as a button.
- A line that is too long for elastic waves says so.

## v15.36.0 — Start page

- Start page: six examples that run with one click, ways to begin, and your recent projects. It opens with the program, and a tick turns that off. **File → Start page** brings it back.
- Watch salt rise, shoot through a salt basin, turn a volume in 3D, see what bandwidth shows, find gas in a delta, or make a section look like field data.
- Links to a model still open the model directly.

## v15.35.0 — Moving salt

- Salt that moves: in Basin through time, sediment loads a layer of salt, the salt flows away below it and rises beside it. Minibasins, walls, stocks and turtle folds form by themselves. Set the thickness of the salt and how easily it flows.
- New earth in the library: Minibasins grown on salt, as a line or a volume, with gas in the folds and rift blocks below the salt. Every seed grows other walls.
- The movie of the basin shows the salt rising.
- The volume of the salt is kept until it reaches the surface, where it wears away.

## v15.34.0 — Movies

- New window Movie for a talk or post (Results menu). Four movies: waves through the earth with the growing record, low to high frequency, a sweep through a volume, and a basin that fills.
- Wide 1920 × 1080, square and tall pictures, with your title and name, on white or in the colours of the screen. Save a video, a GIF or one picture.
- The program starts faster: windows are measured when they open and no longer all at the start.
- Impedance in figures had a colour scale a thousand times too small. It is right now.
- Horizons of the grown earths have short names.

## v15.33.0 — Earths grown through time

- Two new earths grown through time: Shelf grown through time, and Reef platform buried by a delta. Both lie over tilted rift blocks with sandstone, coal, marl, limestone and anhydrite.
- They work in every window: library, Earth editor, training sets, scenarios, studies, Earth to image, output set and links. Every seed is another history.
- Their horizons are the sea floors of the past, so interpretation and training get true sequence boundaries.
- Structure sets how far the sea swings, Sand sets the load of the river, and gas can sit in deep-water sands.

## v15.32.0 — Basin through time

- New window Basin through time (Earth menu): a river, a sinking floor and a moving sea build the layers step by step.
- Six kinds of basin: sand and mud shelf, ice ages, quiet greenhouse sea, drowned delta, carbonate platform, and reefs buried by a delta.
- Play the filling as a movie, with lines of equal age, the sea level and the place of the coast.
- Chart of time and distance (Wheeler diagram) shows where rock was laid down and where it is missing. It can be saved as a table.
- Lines and volumes. In a volume the river wanders and the map shows land and sea.
- Use as my earth: velocity, shear velocity, density and rock of every cell, ready for all surveys and wave methods.

## v15.31.0 — Gravity and magnetics

- New window, Gravity and magnetics: what a gravity meter, gradiometer and magnetometer read over your earth, along the line or as maps. Free air or Bouguer, any height, field strength and inclination, with noise.
- Take one rock out, such as salt or basalt, to see how much of the signal it makes. The susceptibility of every rock can be changed.
- Two new studies: What does the survey hide? and How wrong may the velocity be?

## v15.30.0 — Elastic waves over detailed earths

- Elastic waves over detailed earths: soft mud no longer forces a tiny grid. The new Slowest shear wave field, in 2D and 3D, sets the floor. Runs that were refused before now fit.
- Earth to image shoots elastic lines as well as acoustic ones, and can migrate with a wrong velocity on purpose. The table compares the match with the ideal section.
- Earth to image lowers the frequency and the number of shots until a run fits, and says so when a run would take too long.

## v15.29.0 — Training data like real surveys

- Training data: every model can take the character of a random kind of survey, at a strength that varies. The clean partner and the labels stay exact.
- The kind is on each example and in the metadata and index of the dataset.

## v15.28.0 — Kind of data

- New window, Kind of data: one click makes your section look like modern broadband marine, a 1980s marine line, shallow water, deep water below salt, ocean-bottom nodes, desert land, a mountain front, a sparker site survey or old surveys merged.
- Every picture in the list is your own model. Noise and multiples are measured on it, so they come out as a share of its signal.
- A strength slider, and every setting stays open for editing.

## v15.27.0 — Regional and detailed earths side by side

- Fixed: opening the regional map while a detailed earth or grid was loaded left every tool waiting for a model. The grid now steps aside and comes back with Inspired models.
- Every window shows amplitudes in the palette of the main display. The Transform lab plots use the height of the window and say when they are calculating.
- The Earth panel of a regional model lists only the tools that work there.
- At most ten windows stay in the tab bar. The one left longest ago closes, unless it is calculating.
- Wells: Drill 5 wells adds wells with logs and tops from the model.

## v15.26.0 — Rocks and angles

- New window, Rocks and angles: near, mid and far stacks of a detailed earth, an intercept and gradient crossplot coloured by rock, and the mix of the two that makes one rock stand out best.
- It says how often a rock ranks above the others and how many false finds come with it.
- Drag a frame in the crossplot to see its points in the section. Points save as CSV and stacks as SEG-Y.
- New study: Do angles find the gas?
- Coal and other dark rocks can be seen on dark colours.

## v15.25.0 — Earth panel and well rates for detailed earths

- On a detailed earth or a grid the Earth panel offers Model, Geology, Draw, Anisotropy and Rock. Tools that need layers are left out.
- Reservoir and 4D seismic on a 3D detailed earth starts with a well rate that fits the size of the reservoir.

## v15.24.0 — Rocks and horizons in the project tree

- The project tree lists the rocks of a detailed earth with their share of the volume, and its horizons.
- Ticks show or hide them in 3D. A click on a name shows that rock or horizon alone.

## v15.23.0 — Compose a basin

- Compose a basin (Earth menu): mix rocks, folds, tilt, erosion, normal, curved and reverse faults, salt domes with overhangs, channels, clinoforms, reefs, sills, slumps and gas traps into a detailed earth, in 2D or 3D.
- Mix at random draws a new basin. Training data from this earth holds geology that never repeats.
- The mix belongs to the id of the model, so projects, links and reports rebuild it exactly.

## v15.22.0 — Anisotropy and attenuation by rock

- Anisotropy by rock in the detailed earths: shale, slate, marl and coal are anisotropic, and sand, salt and granite hardly. Turning on VTI or TTI on such a model picks it.
- Attenuation by rock in the 2D and 3D wave windows: gas, coal, peat and slumps absorb more, and salt and granite less.
- Borehole seismic uses the anisotropy of the model and can include losses.

## v15.21.0 — Studies for storage, wind and minerals

- Three new studies on the detailed earths: how small a CO₂ plume repeat surveys can see, which source a wind site needs, and whether seismic can find ore.
- The New model window has a group for storage, heat, wind and mineral earths.
- Peak frequency up to 600 Hz for shallow, high-resolution models.

## v15.20.0 — Borehole seismic

- New window: Borehole seismic (Waves menu). Shots at the surface into a well (VSP), explosions in the rock, shots down a second well, and slip on a fault for microseismic events.
- Recording by a fibre with a gauge length, or by sensors along the well: motion along the well, vertical, horizontal, and pressure. Wells can bend up to horizontal.
- Down going and up going waves apart. First arrivals with interval velocity beside the model velocity. SEG-Y and CSV files.
- The elastic wave engine radiates moment tensors, on the CPU and the GPU.

## v15.19.0 — Test hundreds of earths against a target

- "Test many geological models" works on detailed earths: structure, fault slip, sand, water depth, velocity, density and fluid vary, and the models are ranked against a hidden test or your real data.
- New way to match: strength of the reflections. It finds the way from further off than matching every wiggle.
- Edited or refilled earths keep the fine sampling of the original.

## v15.18.0 — Wells through detailed earths

- Well panel: "Drill 5 wells across the model" puts five wells in with logs and tops from the model, ready to compare.
- Detailed earths now have tops in the well panel, and a rock column along every well.

## v15.17.0 — CO₂ monitoring with repeated surveys

- CO₂ monitoring (Survey menu): a baseline and four later surveys over a growing plume, with difference sections, the delay below the plume, and maps of thickness and seismic change.
- Tonnes, years, area, NRMS at the store and beside it, and the thinnest CO₂ that stands out of the noise.
- Save the table and SEG-Y of every survey, or open any plume as the model.

## v15.16.0 — Earths for CO₂ storage, wind, geothermal and minerals

- Five new detailed earths: CO₂ storage site, offshore wind site (240 m deep in 1 m cells), geothermal graben, hard rock with ore lenses, and a salt dome with storage caverns.
- New rock types: CO2 sand, glacial till, peat, karst limestone, granite, slate, massive sulphide and brine cavern.
- "Fluids and targets" removes the CO₂, hot water, ore or caverns and leaves the rest of the model as it was, for a baseline survey.
- The 3D view opens with the target bodies shown.

## v15.15.0 — 3D waves inside the 3D view

- 3D waves inside the 3D view: the wavefield of the last 3D shot plays on the sections through the shot, between the salt, sand and other bodies. Time, strength, a depth slice, and a movie.
- "Show in the 3D view" and "Use the whole model" in the 3D waves window.
- A dense carpet of receivers is drawn as its outline.

## v15.14.0 — Benchmarks from detailed earths

- Output set: a detailed earth becomes a complete benchmark. New files are rock type, relative age and fault number as SEG-Y, exact horizons, a fault table, and the recipe that makes the earth again.
- "Can this survey see it?" works on the horizons of detailed earths, in 2D and 3D.
- The card of a study can be dragged aside.

## v15.13.0 — Reservoir models in detailed earths

- The Reservoir model window works on detailed earths. Zones lie between the exact horizons, follow the faults, and leave out salt and other bodies.
- "Starts at" and "Ends at" choose the part of a package that holds the reservoir.
- Rock types, porosity, contacts, volumes and P90 to P10 as before. "Put in the model" writes the rock into the earth in 2D and 3D, for shots, migration and time-lapse.
- Logs read from a detailed earth now have a gamma curve.

## v15.12.0 — Horizons of detailed earths in 3D

- Horizons of detailed earths in the 3D view: the seabed and the top of every package of beds, exact to a metre and cut by the faults of the model.
- Colour them by depth, thickness or amplitude, with contours.
- Maps along a horizon, or between two, now work on detailed earths: amplitude, strongest nearby, energy and likeness of traces.

## v15.11.0 — Training data from detailed earths

- Training data from detailed earths: ten kinds of geology, varied in shape, faults, sand, water depth and position. "All of these" mixes them with the scenarios and structures.
- Exact labels from the generator: fault planes and fault numbers, packages of beds, horizons, relative age, rock class, the rock of every sample, gas and oil.
- "Open this model" brings an example into the main window with its density and shear velocity.
- Relative age is coloured from the youngest to the oldest bed of each example.

## v15.10.0 — Migrated 3D images in a minute

- Migrated 3D images take about a minute where they stopped with "about 2 hours". Volumes have a time budget that sets how finely the earth is sampled between the traces. Accurate still samples finely and takes longer.
- Detailed earths use their density in every wave method. Before, the engines took constant density, so the seabed and many sands were too weak.
- The run details say when sampling was reduced and which dips may alias.

## v15.9.0 — Rocks as bodies in 3D

- Detailed earths show their rocks as bodies in the 3D view: salt, gas and oil sands, channels, reefs, hydrate, gas chimneys, basalt and more. Each has its own switch.
- The bodies stand in the open corner of the block, in front of the sections, or alone.
- The seabed of a detailed earth can be shown as a surface, with depth contours.
- After building a detailed earth the gain is set so that the beds can be seen beside salt and seabed, and the default noise is lower.
- 3D earths start with the trace by trace method, which takes seconds. A migrated 3D image stays a choice.
- When a section cannot be made, the library says why at once.

## v15.8.0 — Figures for papers

- Figure for a paper: earth properties, sections, shots, images, 4D changes and the 3D view side by side, at the width of a journal column or a slide.
- Panels can be drawn in colours, grey, wiggles or wiggles on colours, zoomed with the mouse, and marked with arrows, labels and boxes. One amplitude scale can serve all sections.
- Files: PNG up to 1200 dpi that carries its size, PDF, and SVG with editable text and lines. The caption is drafted from the settings, with the citation on request.
- A "Figure" button on every result brings its panels into the figure.
- The 3D view goes into the figure on white paper and in high resolution.
- The noise study shows the signal to noise of the shots and of the image, and says which noise stays.

## v15.7.0 — Studies

- Studies: six questions on detailed earths that run by themselves. Gas, oil or brine? How thin a bed can you see? Can you watch a gas field empty? Where does the CO₂ go? What hides below salt? How much noise does imaging remove?
- Each study says what to look at and collects the measured answers of its variants in a table, which can be saved as CSV.
- Studies stand on top of the New model window and in the File menu.
- The panel for grids shows the active grid first. Published grids and import are folded below it.
- "Switch to analogue model" shows only when a grid is active.
- A run goes on when you switch to another tab or to the model, and its tab shows a light. Before, leaving the window stopped the run, which also ended Earth to image early. The close button of the tab stops it.

## v15.6.0 — Reservoirs in detailed earths

- Reservoir and 4D seismic work on detailed earths, imported grids with rock types and earths from the Earth editor. The window finds the bodies of connected sand, their gas or oil and their contact.
- Best positions are chosen when the window opens, and the plots zoom to the reservoir.
- "Inject here" and "Produce here" appear for sands of detailed earths.
- Field survey knows the sea water inside a detailed earth: it starts with a streamer instead of a land survey, and ocean-bottom nodes can be used.
- The 4D change can be shown enlarged, so small changes are visible in the main window.
- Flow keeps its volume balance in small cells and closed sands. Before, some fluid could be made when a well slowed down.
- The result pane no longer covers the panels of the Lab.

## v15.5.0 — Earth editor

- **Earth editor** (menu **Earth**). Draw on any model: layered, detailed, regional or an imported grid, in 2D and 3D. The seismic below follows while you draw.
- Tools: brush, outline, ten bodies (salt dome, salt sheet, reef, channel, lens, fan, gas cloud, sill, lava flow, block), fill a bed up to a flat contact, push beds, smooth, and bring back. Every step can be undone.
- 21 rocks with velocity, shear velocity and density that follow depth, or your own velocity.
- **Change** shows the difference in the seismic and the time shift below the change.
- The edited earth works with sections, shots, migration, noise and Earth to image. It is saved in the project file with its rock types.

## v15.4.0 — From the earth to its image

- **Earth to image** (menu **Results**). Choose one earth or several and press Run. Each line is shot with the wave equation, noise is added to every shot, and the shots are migrated in depth.
- The outcome is one figure for a paper: earth, shot, noisy shot, ideal section, and the images of the clean and noisy shots. It is saved as PNG or PDF, for paper or for a dark slide.
- A table compares the runs: signal to noise in shots and image, and the match with the ideal section. Every run can write its shots, images, figure and settings to a ZIP file.
- **Prestack line: the strong wave of the first layer is muted before migration.** At far offsets it used to leave strong false events in the image. The new control **Mute the wave of the first layer** turns it off.
- New guide: From the earth to its seismic.
- Fixed: **Import grid** in the start window and some steps of the guides did nothing since version 15.0.
- Window tabs shrink to fit, close with the middle mouse button, and **Close all** returns to the model.
- Fields, buttons and the geological column that stayed white on the dark theme are readable.

## v15.3.0 — Speed

- **Sections of grid models are computed about six times faster** on each processor thread. The pulse is carried from sample to sample instead of being evaluated anew. Values agree with the former ones to 3 parts in 100 million.
- **Detailed earths in 3D are built on all processor threads.** A fine volume with its section took 7 s instead of 21 s on a four-core computer.
- **Adaptive PSF**: the filters need about an eighth of the time. The images are identical.
- **Changes show sooner.** The live update used to wait 0.85 s after every change. It now waits half as long as the last model took, at least 0.12 s.
- Moving through sections redraws in less than half the time.
- Run-time estimates of the wave equation are measured on your computer and kept for the next visit.
- The caption of a grid model gives its cells instead of the number of layers.

## v15.2.0 — Noise in the shots

- **Noise in the shots** (menu **Noise**). Noise is added to every shot and carried through the migration of the line. Clean, noisy and noise-only results stand side by side, for the shot and for the image.
- Fifteen kinds in layers: background, swell, another survey vessel, cable jerk, depth controllers, own vessel, overlapping shots, ground roll, air wave, power line, machine on the line, wind, bursts, weak or dead channels, and noise made from the content of a real section.
- Each layer has a level in dB against the reflections and its own settings. Seven ready conditions: calm sea, rough sea, vessel nearby, blended shots, seabed nodes, desert, oil field.
- The frequency and dip of the shot, and the signal-to-noise ratio of shot and image, are shown.
- **Use the noisy shots** passes them to the main window, AVO, velocity analysis and SEG-Y. The clean shots stay for the way back.

## v15.1.0 — Ten detailed earth models

- **Ten detailed earth models**, in **Earth → Detailed earth models** and in **New model**: salt sheets and minibasins, salt walls under chalk, growth-fault delta, deep-water channels, carbonate platform, rift, thrust belt, volcanic margin, prograding shelf, subduction margin.
- They are built as fine grids, so salt overhangs, thrusts repeat beds and channels cut older rock. Every cell has Vp, Vs, density and a rock type.
- Set the structure, fault slip, sand, texture, water depth and fluids, as a 2D line or a 3D volume. **Another like this** makes a new one with the same style.
- **Use and shoot** builds the earth, its image and a wave-equation shot in one step.
- Click the earth model to read the rock at any point. Projects and links rebuild the same model.

## v15.0.0 — One workspace

- **One workspace.** The earth, the shots, the seismic and the 3D model stand together in four views, with the wave video over the earth model.
- **Six stages in order**: Earth, Survey, Waves, Noise, Image, Output. Each one shows what is set, and turns amber when it waits for an update.
- **A real menu bar** holds every function once, grouped by stage. It replaces the seven tabs of large icons.
- **No more pop-ups for the work.** The 32 large tools open as tabs inside the workspace and keep their settings. A button on each one still opens it in its own window.
- **Settings stay beside the sections** and follow the stage or object you choose. The project tree now lists noise, shots, images, results and real data too.
- New dark and light colours. One design replaces the four earlier ones.

## v14.1.2 — 3D elastic records are never empty

- Hydrophones in the sea stay below the surface when the 3D grid is coarser than their depth. They used to move up to the surface, where pressure is always zero, and the record came out empty.
- With receivers at the surface, the window shows the vertical component, because pressure is zero there.
- The line below Run tells how deep the shot and the receivers are on the grid.

## v14.1.1 — The wave plays by itself

- **Wave video in the main window.** After a 2D or 3D shot, the wave plays over the velocity section, with Play, time and strength above it. **3D video** opens the three planes.
- The video also starts by itself in the shot windows. In the 2D window, Play and the time stand above the picture, so they are always in view. Systems set to less motion start paused.
- **Model from data**: the throw of a fault is right when the surface steps or bends inside the fault gap. It came out too small, most of all on gentle faults.

## v14.1.0 — One wave equation

- **Wave equation** is one entry. Switch between a **2D line** and a **3D volume** inside the window. Waves, source, attenuation, depths and sampling go with the switch.
- **Run always answers.** When the model is not up to date, Run updates it and then shoots. Before, the button stayed grey, also when the window was opened during an update.
- A 3D run goes on when its window is closed or the model changes. The result comes to the main window.
- 3D elastic waves need a GPU. Without one, **Shoot this on a 2D line** makes the same shot with 3D amplitudes. A GPU that was reset is tried once more.
- A browser that does not answer the question for a GPU no longer holds up a run.
- **Run** stays in view in the 3D window.
- Elastic shots start with a lower frequency on slower computers, unless you typed one.

## v14.0.0 — From your own data to a report

- **Model from data** builds a 3D earth model from imported surfaces, fault sticks and well tops. It fits the survey to the data, converts time to depth, measures the fault throw and ties the wells.
- **Well panel**: wells side by side with logs, seismic and model layers. Drag tops, flatten on a top, save a thickness table, make surfaces from tops.
- **Horizon tracking** in 3D on the synthetic or a real volume, with time, amplitude and likeness maps.
- **Real volume**: a 3D SEG-Y survey beside the synthetic, with difference, shift, phase and the match of every trace. It can also set the survey of the model.
- **Test many models**: up to 1,000 versions of the geology, ranked by their match with a real section, a real volume or a hidden test model, with the ranges that the best ones share.
- **Can it be seen?** answers whether a survey sees a target, with a map of the reason and a table by offset and frequency.
- **Land surface**: hills, valleys, dunes or your own elevations, with a slow weathered layer and static shifts. It is an event of the geological history.
- **Map and units**: metres or feet, EPSG code, position from longitude and latitude, corners as CSV or GeoJSON. SEG-Y headers name the coordinate system.
- **Guided work**: five jobs, step by step.
- **Report**: a PDF with the model, settings, figures, volumes and results.
- Surfaces, units and coordinate system are saved in the project.
- A 3D movie that is stopped early keeps its first pictures on slow computers.
- GitHub now runs every test one after another in one run after each release.

## v13.0.0 — Reservoir model

- **Modelling → Reservoir model** fills a zone of your model with rock types, porosity and fluid, on layered cells that follow the beds through folds and faults.
- **Rock types** (sand, silty sand, shale) with the shares, body size and direction that you choose. Every pattern number is another equally likely model. With well logs, every pattern has the logged rock at the wells.
- **Porosity** inside each rock type. It can follow the seismic amplitude of the zone or the depth.
- **Fluid**: oil, gas or CO₂ above a contact, with a transition zone. See how much the fluid alone changes the seismic.
- **Volumes**: rock, net rock, pores and volume in place, with P90, P50 and P10 from hundreds of models, and which input matters most. Make the P90, P50 or P10 case your model with one click.
- **Put in the model**: velocity, density and Vs follow from rock type, porosity, fluid and pressure. All modelling methods, the 3D view, the training data and the reservoir flow window then use this rock.
- **Practice wells** through the reservoir model, with gamma, density, velocity and shear logs. Logs made from the earth model now include gamma where the clay is known.
- Tables of all cells and of all models, and pictures, for reports.

## v12.2.0 — Maps, bodies and rays in 3D, and a 3D file for talks

- **Maps along a bed**: amplitude, strongest nearby, energy nearby, or likeness of neighbouring traces. Move the map up and down, or run it part of the way between two beds.
- **Grow a body** from a click on a section: everything connected to that point and like it, with its depth range and volume. Make it smaller or larger with one click. It works on seismic and on rock properties.
- **Rays** from the shots to a clicked reflector and back up to the receivers, in space.
- **Notes** on any point of the model.
- **Light** from any side. Light from the side brings out small relief.
- **Movie through the saved views**, with the camera and sections moving from one to the next.
- **3D file (.glb)** of the sections, beds, maps, bodies, wells and rays, for presentation and 3D programs. Open corners are cut out of it. The see-through volume is not part of it.

## v12.1.0 — More to do in 3D, and larger surveys

- **Sections anywhere**: click points on the model to cut a section between them, or run one through the wells. Keep copies of inlines, crosslines and depth slices to compare them.
- **Click a bed or body** to read its depth range, volume and velocity, then hide it or show only it.
- **Measure** the distance, depth difference, angle and direction between two points.
- **Volume inside a box** that you change by pulling its handles.
- **Wells coloured by rock.**
- **Views** saves the direction, sections and settings, and brings them back. **Record** saves a picture, a large picture, or a movie of a full turn or of the moving section.
- **Memory budget up to 16 GiB**, which is now the default on computers that report at least 8 GiB. One volume is one block of memory, and most browsers allow about 8 GiB for a block. A clear message says so when the browser refuses.
- **Large surveys move better**: big pictures appear coarse at once and sharpen in short steps, colours and gain are applied by the graphics card, and the volume is built without stopping the window. Close up, a section is drawn from every trace and sample on the screen. On a 3.4 GiB survey a step of the depth slice went from 166 to 44 ms, and the 1 s pause for the volume is gone.
- Thinned sections no longer miss a sample between two rows.

## v12.0.0 — The model in 3D

- **3D view in the main window**, beside the seismic and the earth model, or alone. It opens on the first visit. Choose **3D and sections**, **3D only** or a flat layout in the toolbar.
- **Pull a section by its coloured frame** to move it through the survey. The inline, crossline and depth section beside it follow, and the other way round. Double-click brings all of them to one point.
- **Open corner, solid block, volume**: cut the model open, turn it, or look through the seismic with only the strongest events showing.
- **Beds and bodies as surfaces** with light and depth contours, coloured by rock, depth, thickness or amplitude. Of many beds the ones with the largest change of velocity are shown first.
- **Wells, shots and receivers** stand in the model, with axes, a compass cube, vertical scale and the rock under the pointer.
- **Geology builder**: choose **3D model** under View. Play history runs in 3D, and a click on a rock selects its event.
- **3D button in the pop-up windows**, beside Seismic and Velocity.
- 2D lines are drawn as a strip, and two-way time to its own scale. Right-click for the view settings.

## v11.8.0 — Ice, salt lakes and traps

- **Trap finder** in the geology builder: closures of a layer or of simulated sands, their spill points, height and area. **Fill** puts gas, oil or CO₂ in them. In 3D a depth map shows them in green. Faults leak or seal by which rocks face each other.
- **Two new simulated deposits**: ice sheets with tunnel valleys, and a rift lake that dries out to gypsum and rock salt.
- **Three new events**: sand injections, burial and uplift, and an opal to quartz front.
- **Play history** shows the earth after each event.
- **Click a rock** to select the event that made it, and read its values under the pointer.
- **Checks** find events that do nothing, lie outside the survey or are out of order, and repair them.
- **Another like this** makes a new model of the same kind of geology, and moves the fluids to the new traps.
- Three new scenarios: glaciated shelf, salt lake in a rift, and injected sands under an opal front.

## v11.7.0 — What the survey illuminates

- **Point response from the survey** in the adaptive PSF method. Rays through your model find which dips the shots and receivers record. Salt shadows, weak ends of the line, gaps, steep beds that are missed and the longer wavelet of far offsets appear in the image.
- Set the layout, offsets, largest angle, shots beyond the line and a gap such as a platform. Amplitudes stay as recorded or are balanced.
- **Illumination map** in the Method window, for any dip of the beds.
- **Checks** in the Method window compare the settings with your model: sampling, aperture, record length, dips, density and run time. Most have a button that repairs them.
- **One setting, several values** in Compare methods: frequency, angle, Q, aperture, offset, gap, migration velocity, accuracy and more, side by side.
- Four new setups under **Start from**: streamer survey, short streamer, platform gap, and far angles of a survey.

## v11.6.0 — Training data

- **Training data** is now a window of its own. **Show examples** draws the first models of the dataset with their labels, and any of them opens in the main window.
- **More geology**: 20 geological scenarios that vary from model to model, random structures, both together, or variations of your own model.
- **More answers**: rock class, deposit, gas, oil or CO₂, horizons, reflectivity and a fault mask of any width, next to layers, relative age and rock properties. All of them are on the samples of the seismic.
- **Varied recording**: frequency, phase, wavelet, attenuation, dead traces and field noise change with each model. Choose the seismic method, and add near, mid and far stacks.
- **Goals** select the files for rock and salt, fluids, impedance, velocity, relative age, noise removal or faults.
- **Patches**, amplitude scaling, your own train, validation and test shares, NumPy, NPZ or SEG-Y, and writing straight into a folder.
- Each dataset has a description, statistics, a loader, a small PyTorch U-Net, a scoring script and a **recipe** that makes it again.
- 1D convolution uses all processor cores here.

## v11.5.0 — One model, one set of outputs

- **Output set** (Modelling, or **Use in…** above the seismic) makes everything a model can give in one run, on the same traces and samples: near, mid, far and full stacks, converted waves, an unmigrated section, intercept, gradient, a fluid section, relative impedance, and the true Vp, Vs, density, impedance, Vp/Vs, reflectivity and layers.
- **Fluid section**: A·cos χ + B·sin χ. The angle that removes the background is found for you, and a slider changes it. An AVO crossplot marks the peaks away from the background.
- **Use in…** takes any output to the main window, comparison, well tie, a real section, the spectrum or a SEG-Y file. The same list above the main seismic also leads to horizons, attributes and denoise.
- **Save the set** writes one ZIP: SEG-Y files, horizons in depth and time, all settings, a guide to each file, and a Python script that plots the set.
- Each stack has noise of its own, as in separate data.

## v11.4.1 — Memory budget within reach

- The **model memory budget**, CPU threads and the memory estimate are now in the **Compute** window, next to the memory in use. They were in a panel that no button opened.
- Search for “memory” or “threads” opens them there.

## v11.4.0 — Diffractions in the elastic response

- The elastic method has a **Diffractions** option. **Unmigrated** shows diffractions, bow ties and shifted dips at the angles you choose, for P waves and converted waves, with multiples. **Migrated** collapses them again, in time or depth.
- P and S legs have their own velocities, so converted-wave diffractions have their true shape.
- Works with angle stacks, intercept, gradient and A + B.
- Two new setups under **Start from**: elastic with diffractions, and migrated converted waves.
- Fixed: multiples in converted-wave sections were cut just below the model.
- A converted-wave section with conversions switched off was empty. The window now says what to change.

## v11.3.1 — Browsers that block storage

- Fixed: the results panel and its model tree list did not load in browsers that block site storage.

## v11.3.0 — Elastic method, converted waves and AVO sections

- New method, **Elastic layered response**: P and S waves in the layers below every trace at the incidence angles you choose. Exact reflection coefficients, conversions, transmission losses and internal multiples with their own moveout. Time or depth, with Q, water layer and free surface.
- **Converted-wave (PS) sections**, in P-wave time to compare with PP, or in converted-wave time.
- **Intercept, gradient and A + B sections** for the 1D, PSF, migrated and elastic methods.
- The Method window **previews every method on the line before Apply**. Runs longer than a few seconds show their time instead.
- The window lists **what the section holds and what it leaves out**: multiples, conversions, diffractions, migration effects and more.
- Four new setups under **Start from**: elastic far angles, converted waves, AVO intercept and AVO gradient. **Compare methods** includes the elastic method.
- Fixed: in the 3D wave window, values typed while the graphics card started could be replaced by automatic ones.

## v11.2.0 — Results in the main window

- When a field survey, wave-equation shots, 3D waves, a prestack line or a reservoir run is ready, its window closes and the result fills the seismic panel of the main window, beside the earth model.
- The choices of the window stand above the panel: shot, line, component, gather, date, baseline, monitor and change. **Settings…** opens the window again, and **Save** writes the result.
- The source and the receivers of the record are drawn on the earth model.
- The model tree has a **Results** list. One click changes between the seismic of the model and each result. **Keep** holds a copy for this session, to compare with the next run.
- A result that is older than the model says so.
- Real sections open in the main window too, beside the synthetic of the model.
- Other result plots have **To main window**.
- To keep a window open after its run, clear **Show the result in the main window** beside its Run button.

## v11.1.1 — Long offsets in field surveys

- Shots over ocean-bottom nodes and receivers on land now go past the edges of the model, so records reach their full offset. **Shots past the ends** and **past the sides** set how far. The rock at the edge of the model continues there.
- Suggested offsets follow the depth of the model, up to 6 km. The record length follows the offset.
- Records open with a gain that grows with time and no longer with automatic gain, so amplitudes keep their relation and noise ahead of the first arrivals stays weak. Automatic gain is still in the list.
- A few noisy traces no longer wash out the whole record.
- The record axis shows offset in metres. The map shows the outline of the model.

## v11.1.0 — Richer deposits, connected views

- Three new simulated deposits. **Shoreface and barrier islands**: a coast that builds out in cycles, with stacked sands, barriers, tidal inlets, lagoon mud and coal. **Tidal channels and bars**: channels that widen towards the sea, with mud drapes and tidal flats. **Wind-blown dune field**: climbing dunes with cross-bedded sets and wet periods.
- Three new scenarios: barrier coast with a gas trap, tidal estuary cut by faults, desert dunes sealed by salt.
- **New model** starts from what you want to study, with pictures of the real geology, as a 2D line or a 3D survey. The choices under **Change with time** also run the reservoir. Undo brings the previous model back.
- **What is here**: one click gives the rock at a point, the event that made it, its properties and whether the bed can be resolved. The point is marked on the seismic, the model and the earth block at once.
- **Add geology here** places a fault, salt, deposits or other events at the clicked point, ready to drag. Deposits go in before later folds and faults.
- **Inject here** and **Produce here** open the reservoir window with the rock and the position filled in. Wells of the project can be the injector and the producer. **Best positions** uses the largest connected sand.
- The status bar says when a reservoir run or field survey is older than the model. The reservoir can run again by itself after each change.
- Geological events are listed in the model tree. A click opens the builder at that event.
- In the new designs, every step leads to the next one.
- Fixed: the reservoir step of the new designs did not show the last run.

## v11.0.0 — Four designs of the main window

- The status bar has a **Design** switch: **Original**, **Signal chain**, **Single sheet** and **Earth block**. One click changes the window. The model, the settings and all windows stay as they are.
- **Signal chain** shows the steps from earth to record as pictures of the current model. A step opens its settings and tools beside the sections.
- **Single sheet** lists the steps on the left and puts seismic, well and velocity on one sheet.
- **Earth block** shows the model as a solid. Drag it to turn it, cut it along, across and from the top, and fill it with velocity, density, impedance or the seismic. A click on its front face moves the well.
- Every command of the original window is in a step of the new designs.
- Each design keeps its own layout and colours, and the last design opens again next time.
- The right-click menu no longer closes when the button is released in some browsers.

## v10.38.0 — Ocean-bottom nodes and repeated surveys

- **Field survey** has ocean-bottom nodes: node and shot grids, farthest offset, hydrophone or vertical component, clock errors, and SEG-Y sorted by node.
- Node traces use the shorter way up to the seabed, for times and for the place where they reflect. Water repeats follow the free-surface series of each component.
- **Repeat** records a second survey over the same rock, or over the reservoir at a date of the last run. Shots and receivers miss their first places, and feathering, water velocity, tide, weathered layer and noise change.
- The reservoir window has **Shoot field surveys**, which opens both dates.
- View the first survey, the repeat or the difference. **Stacked line** adds every trace that reflects on a line, marks the reservoir, and gives the NRMS above it and in it.
- Several files are saved together into one folder. Files that are there already are kept.
- The incidence angle at a reflector now uses the velocity just above it. Reflection strengths at far offsets change slightly.
- Checked against exact ray times to nodes, their reflection points, and the strengths of the water repeats.

## v10.37.0 — Whole field surveys

- **Modelling → Field survey** is a new window. It lays out a towed streamer or land survey over the model, shows its fold, and records every shot.
- Marine layouts have several cables and alternating sources, feathering, slanted cables and sail lines. Land layouts have receiver and source lines, a live patch and placing errors.
- Reflections include dips and diffractions in 3D, AVO, absorption and spreading. Direct and refracted waves, water-layer multiples and ghosts are added. On land there are surface waves with dispersion and scattering, and the air wave.
- Land surveys have ground relief and a weathered layer. Its delays move the reflections, and are written to the trace headers as statics.
- Noise as recorded: background, swell, cable pull, another vessel, wind, power lines, an engine, dead and reversed channels, and spikes.
- Each part can be switched off on the screen and in the files. A second file can hold clean reflections for the same traces, for testing and for training.
- Checked against exact times for flat, dipping and diffracting targets, absorption, statics, multiples and ghost notches.

## v10.36.0 — Reservoir and 4D seismic

- **Modelling → Reservoir, 4D** is a new window. It simulates CO₂ injection, a waterflood or gas production in the porosity of your own model, and models the seismic at each date.
- Two fluids flow with gravity, relative permeability and compressibility between wells that you place on the map. The rock can be simulated deposits or chosen layers. Wells slow down before the pressure becomes unsafe.
- Fluid changes follow Gassmann with uniform or patchy mixing. Pressure changes soften or stiffen the rock frame.
- Shows the plume as a map and a section, volumes and pressure with time, and baseline, monitor and difference on any line, with NRMS and time shift.
- **Make 4D volumes** models the whole survey for both dates with your method, with noise that does not repeat if you want it. **Put this date in my model** adds the date to the geological history.
- The flow matches the Buckley–Leverett front within 7%, and the injected volume is accounted for within 3%.

## v10.35.0 — Geology built by simulating deposition

- **Geology builder → Simulated deposition** has four new events that run a process through time instead of drawing a shape:
  - **Meandering rivers**: bends migrate, cut off and jump to new courses. Leaves point bars, levees and mud plugs.
  - **Delta with sea-level cycles**: lobes build out, switch and drown. Leaves clinoforms, mouth bars, coals and incised valleys.
  - **Deep-water fan**: channels with levees feed lobes that stack in the lows between older ones.
  - **Carbonate platform growth**: reefs and shoals grow with light up to sea level. Low sea level leaves karst, and the margins shed debris.
- Each bed has facies, clay and porosity. Density, Vp and Vs follow from published compaction and rock laws, so rock changes inside a layer and with depth.
- Later events act on the beds: folds, faults, salt, sills, dykes and erosion. All modelling methods use them.
- **Oil and gas with flat contacts** can fill the simulated sands and porous limestones, using their own porosity.
- The builder preview shows **Facies**, **Porosity** and **Clay**, in sections and depth slices.
- Four new scenarios: rivers over a faulted dome, a delta cut by growth faults, a fan pierced by salt, and a platform with intrusions.

## v10.34.0 — Velocity analysis on the gathers

- **Prestack line → Corner → Velocity semblance** shows the semblance of the chosen gather over velocity and time. Circles mark the moveout velocity of the model. Click to try a velocity: the gather shows its moveout. It works for local layers, unmigrated shot gathers and migrated gathers.
- **Velocity change** maps, along the line, by how much the migration velocity should change to flatten the gathers.
- **Update velocity from the gathers** picks the velocity automatically, builds a new interval velocity model from it and migrates the same shots again. **Back to the start velocity** undoes it. In the test, gathers migrated 8% too slow end within 1% after one update.
- **Save velocities (CSV)** writes RMS and interval velocities and the flattening velocity for every midpoint. SEG-Y headers state the number of updates.

## v10.33.0 — Migration of the gathers sorted from shots

- **Prestack line → Migration** adds prestack depth migration to gathers from ray-traced or wave-equation shots. Dipping beds and diffractions move to their place, and the stacks, AVO sections and SEG-Y files use the migrated gathers.
- Every offset is migrated on its own with weights that keep the reflection coefficients. On beds dipping up to 12°, times are within 1 ms and amplitudes within 1% for rays and 9% for the wave equation.
- **Velocity (% of model)** shows what a wrong velocity does to the gathers. A new velocity, smoothing or dip limit migrates the same shots again, without modelling them again. Switch back to the unmigrated gathers at any time.
- Travel times come from a smoothed model and include VTI and TTI rock. The window says from which dip on the midpoint interval costs high frequencies.

## v10.32.0 — 3D denoising, and tilted rock in 3D elastic waves

- **Processing → 3D denoise** has five new poststack tools that use inlines and crosslines together. Each has a live before-and-after view in the transform lab and can be queued in a workflow. On a 2D line they work along the line.
  - **Structural smoothing** along the dip: weighted mean, median, or an edge-preserving mean.
  - **RNA**, regularized nonstationary autoregression in f-x-y, for curved and crossing beds.
  - **Rank reduction** with damped block Hankel matrices (MSSA).
  - **Diffusion along the beds** that stops at faults, and **non-local means**.
- On curved beds with a noise level of +3.7 dB, the best of them leave an error of −12 to −14 dB. The line-by-line F-X and Cadzow filters leave −7 and −9 dB.
- Two new ready-made workflows combine them.
- **3D wave equation → Elastic** now takes TTI models, with the axis at right angles to the beds along both directions or at a constant tilt, and with or without attenuation. It needs the GPU.
- Lossless and lossy layers with a free surface and an axis tilted by 23° match point sources from the 2D elastic engine within 2.5%. An axis lying along X or Y matches the upright solver within 4% on the coarsest grid setting, and a tilt turned in azimuth within 0.6%.

## v10.31.0 — Attenuation in 3D waves

- **3D wave equation → Attenuation** gives rock a Q: the same everywhere, or from P velocity. High frequencies fade first and travel a little faster, as in real rock. Water has no loss, and bodies keep their own Qp.
- Works for acoustic shots, surveys and zero-offset volumes in isotropic, VTI and TTI rock, on the CPU and the GPU, and for elastic shots with separate Qp and Qs on the GPU.
- Records match exact lossy waves within 0.5% in uniform and VTI rock, 1.8% in TTI rock and 1.2% in an elastic solid. Lossy layers with a free surface match the 2D elastic engine within 0.5%.
- SEG-Y headers state the Q used. The 3D image does not restore the lost energy.

## v10.30.0 — Prestack gathers for 3D surveys

- **Prestack line** (now **Prestack line, 3D**) has a third direction, **Whole survey**: a gather for every midpoint of a 3D model, or of a chosen range of inlines and crosslines with a step. It uses Local layers, in offset or angle, PP or PS.
- **Write the gathers to a SEG-Y file during the run** saves each gather as it is made, so the file can be far larger than the memory. Traces carry inline, crossline, CDP, offset and source and receiver positions. The number of traces, the file size and the run time are shown before you start, and the time left during the run.
- Near, mid, far and full stacks, intercept, gradient and fluid factor stay in memory as volumes. Show any inline or crossline, and save a volume as SEG-Y.
- Maps below the section: the section on the chosen reflector, the time of the reflector, or a time slice. The reflector is followed over the whole survey, and a click on the map opens the gather there.
- Stop keeps the finished inlines and a readable file.
- Following a reflector now allows steeper steps when midpoints are far apart, and also weighs how well the coefficient fits.

## v10.29.0 — CDP gathers sorted from shots

- **Prestack line** can now build its gathers from shots: **Ray-traced shots** or **Wave-equation shots**, sorted to midpoints. Dips and diffractions are included and stay unmigrated. The wave equation adds refractions, internal multiples and, with a free surface, ghosts and surface multiples.
- Elastic or acoustic rock, on every earth model with VTI and TTI, along inlines. The wave equation uses all processor cores or the GPU.
- Shots lie on the midpoint grid, so every gather has the same offsets. The window tells the shots, offsets, file size and run time before you start. Stop keeps the finished gathers of a wave-equation run.
- Spreading is corrected with the rays of the model, so amplitudes are on the scale of reflection coefficients. In a three-layer test they are within 5% of the exact coefficients up to 35°, from both engines, acoustic and elastic.
- The direct wave of wave-equation shots is modelled alone and taken out.
- SEG-Y gathers carry the shot number, channel, source and receiver positions and depths. Traces missing at the ends of the line are marked dead.

## v10.28.0 — Prestack line

- New **Prestack line** window (Interpretation → Prestack line): a PP or PS gather for each midpoint of a line, in offset or angle, on every earth model with VTI and TTI. It runs on all processor cores and tells the number of traces, the file size and the run time before you start.
- Moveout correction with the exact times of the model or a hyperbola, stretch mute, and near, mid and far angle stacks. New ranges and mutes use the gathers in memory.
- Sections of the full stack, near, mid, far, far minus near, intercept, gradient and fluid factor. Click one to open its gather and follow the reflector in the intercept–gradient crossplot.
- Saves gathers before or after correction (SEG-Y with CDP, inline, crossline and offset), sections (SEG-Y), the AVO table (CSV) and the picture. In browsers that can write to a chosen file, large lines are written gather by gather.
- Each gather uses level layers below its midpoint. Dips, diffractions and multiples are left out.
- Fixed the missing icon of the SEG-Y tools button.

## v10.27.0 — View settings on every display

- **Right click → View settings** works on every seismic and velocity display, in every tab and window. The settings unfold above the display and change it at once.
- New palette, gain and polarity in the Transform lab, Scientific lab, Fault gallery, Compare runs, Linked sections, the laboratory results, the random model preview and the 3D seismic view. The Well tie has gain and polarity.
- New velocity palette and colour limits in the Geology builder, the wavefield movie and the 3D wavefield, and separate colours for the waves.
- The same menu fits the view and saves the display as a picture.
- The velocity section inside a window now follows the palette and colour limits of the main section.

## v10.26.0 — VTI and TTI in the 3D wave equation

- **3D wave equation** now works in VTI and TTI models: acoustic shots, surveys, zero-offset volumes and movies, on the CPU and the GPU. Before, it stopped with a message.
- With **Normal to bedding** the symmetry axis follows dips along both X and Y.
- **Image the shots** uses the anisotropy of the model, smoothed like the velocity.
- 3D elastic waves work in VTI models. TTI is for acoustic waves only.
- Records in uniform elliptical rock are within 0.6% of the exact solution for any axis. Elastic records over VTI layers are within 0.3% of point sources from the 2D engine.
- On the CPU, VTI takes about 1.4 times and TTI about 4 times as long as isotropic rock.

## v10.25.0 — TTI in prestack gathers

- **Prestack gathers** now work in TTI models, for PP and PS, in angle and offset. Before, they stopped with a message.
- Both legs follow the exact slowness of the tilted rock. Times are within 1.1 ms of the elastic wave equation in a test with a 30° tilt. Leaving anisotropy out gives errors of 20 to 45 ms.
- PP and PS coefficients of anisotropic rock are now exact. This also changes the amplitudes of VTI gathers, which used a linear term for PP and isotropic PS coefficients.
- Converted waves differ between the two sides of a shot in tilted rock. **Receivers lie towards** chooses the side, and SEG-Y headers follow it.

## v10.24.0 — Anisotropic ray-based shot gathers

- **Ray-based shot gathers** in the Wave equation window now work in VTI and TTI models, acoustic and elastic. Before, they stopped with a message.
- Rays, spreading, reflection and conversion coefficients, the seabed and land response, and the source all follow the anisotropic rock.
- Against the elastic wave equation, reflections through a VTI or TTI layer have a pressure misfit of 11 to 24%. Leaving anisotropy out gives 65 to 155%.
- Runs take about four to eight times as long as isotropic ones. Most of that is preparation, so further shots add little.

## v10.23.0 — Anisotropic rays and eikonal

- **Ray tracing**, both **Eikonal** methods and **Dijkstra** now work in VTI and TTI models, layered or on imported grids. Before, they stopped with a message.
- Rays follow the group velocity, reflect with equal slowness along the bed and use pressure coefficients of the anisotropic rock.
- Ray times agree with the least time through tilted layers to better than a microsecond. Grid times have the same 1 to 3% error as in isotropic rock on a 25 m grid, and it shrinks with the interval.

## v10.22.0 — Point sources with attenuation

- **Spreading: 3D, point source** now works together with **Attenuation** in elastic shot gathers, in isotropic, VTI and TTI models, on the CPU and the GPU.
- Against exact 3D solutions of uniform rock with Q of 20 to 30 the misfit is 0.2 to 0.8% for a vertical force and 0.2 to 3.7% for an explosion.
- In lossy layers with a free surface it agrees within 0.5% with an exact transform of line source records.

## v10.21.0 — Point sources for elastic waves and anisotropic models

- **Spreading: 3D, point source** now works for **elastic** shot gathers. P, S, converted and surface waves get the amplitudes and shapes of a real 3D shot over the section, for pressure, vertical and horizontal velocity. The source is an explosion or a vertical force in newtons.
- It also works in **VTI and TTI** models, for acoustic and elastic waves.
- An elastic shot takes 5 to 14 runs in 2D, on the CPU or the GPU. On the same grid it differs from the full 3D elastic engine by 0.3% on land and by 0.6 to 1.5% at a seabed.
- Against exact 3D solutions of uniform anisotropic rock the misfit is 0.2 to 1.2% for acoustic waves, and 0.2 to 2.9% for elastic waves.
- Very rough elastic rock can let grid-scale ripples grow in a point source run. The run is then repeated with a filter on them.
- Elastic models where delta is well above epsilon can fold the shear wave fronts. The method does not cover them, and the window says so.
- It is not offered with attenuation.
- SEG-Y text headers of elastic shots now name the source. Before, the line was cut off.

## v10.20.0 — 3D waves from a few 2D runs

- **Wave equation** has a new choice, **Spreading: 3D, point source**. The shot gather then has the amplitudes and wave shapes of a real 3D shot over the section, instead of those of a 2D line source.
- It takes 5 to 12 runs in 2D per shot, on the CPU or the GPU, and needs no 3D grid. On a layered dome it differs from the full 3D engine by 0.3%, and a 2D line source by 73% after the best single gain.
- The wavefield movie and SEG-Y files use the same source.

## v10.19.0 — Scientific lab on your own model

- **Scientific lab** is new. Click a layer of the generated model and six experiments work on it: resolution, amplitude with angle, fluid change, velocity analysis, impedance and anisotropy. Each one shows sections and states what it found.
- Save the numbers of any experiment as CSV and its figure as PNG.
- The earlier labs asked for typed-in rock numbers. Eleven of them are gone. The guide lists where each one went.
- **SEG-Y tools** is now its own window: SEG-Y files with the 3D volume, trace conditioning, spectral Q, trace inversion and the reference checks.

## v10.18.0 — 3D elastic waves

- **3D wave equation** has a new choice, **Waves: Elastic**: P waves, S waves, conversions and surface waves through the 3D model, with the model's own S-wave velocity and density.
- Sources: an explosion or a vertical force, also on the free surface.
- Every receiver records pressure and the vertical, X and Y velocity. **Component** picks the one shown and saved as SEG-Y. The movie shows vertical velocity.
- It runs on the GPU only, for isotropic models. The 3D image is made from acoustic shots.

## v10.17.0 — 2D waves on the GPU

- The **Wave equation** window runs shot gathers and zero-offset sections on the GPU through WebGPU: acoustic, VTI, TTI and elastic, with attenuation, surface waves and ocean-bottom receivers. **Run on** offers Automatic, GPU and CPU.
- Shots of one run go through the GPU side by side.
- Reverse time migration in **Exploding reflector + migration** also runs on the GPU. Until now only the modelling step did.
- A GPU that fails hands the run to the CPU and says so.

## v10.16.0 — 3D imaging and 3D waves on the GPU

- **Image the shots** in the 3D wave equation window turns the recorded shots into a 3D depth image by reverse time migration. The image grows as shots are added.
- Set the imaging velocity from 85 to 115% of the true one, its smoothing and the mute.
- View the image on three planes through the model and on depth sections, and save it as a SEG-Y depth volume.
- 3D shots, zero-offset volumes and imaging run on the GPU through WebGPU. **Run on** offers Automatic, GPU and CPU. A GPU that fails hands the run to the CPU.
- The GPU allows larger 3D runs: up to 100 million cells, as far as the graphics card has room.

## v10.15.0 — 3D surveys with several shots

- The **3D wave equation** window fires a grid of shots in one run. Shots run side by side on the processor cores, as memory allows.
- **Largest offset** limits the receivers that record each shot.
- **Receiver gather** shows every shot recorded by one receiver. **Fold** maps the midpoints of the survey.
- Finished shots can be viewed while the rest are running, and stopping a run keeps them.
- SEG-Y holds all shots, with source, receiver, offset and midpoint bin in the headers.

## v10.14.0 — 3D wave equation

- **3D wave equation** sends a shot through the 3D earth model. Variable density, eighth order in space, free or absorbing surface, on all processor cores. A 2D model continues across the line, so its amplitudes spread in three dimensions.
- **Zero-offset volume** models a full unmigrated 3D cube in one run, with diffractions and bow ties from every direction.
- The wavefield plays on three planes inside the model while the run goes on. Turn it with the mouse.
- The record shows sections along X and Y and a time slice that follows the movie. Click to choose the lines.
- Saves the record as SEG-Y, the movie as WebM and the picture as PNG.
- Starting values suit the model and the computer, and the window shows the run time before you start.

## v10.13.0 — More modelling methods and options

- **Full 1D reflectivity** is a new method. It gives the exact response of the layers below every trace: primaries, all internal multiples and transmission losses, with optional free-surface multiples and seabed reflection. Time or depth, with Q.
- **Migration options** for exploding reflector + migration: a migration velocity that is too low, too high or smoothed, a separate migration aperture, the recorded trace interval, recording inside the survey only, and noise added before migration.
- **Angle stacks** for convolution, the adaptive PSF and the migrated method. Each interface takes the mean Zoeppritz coefficient over an angle range, with near, mid and far ranges to choose from.
- **Compare methods** runs any of the methods on one line and shows them side by side, with differences, correlation, misfit, amplitude ratio and time. Saves as CSV and PNG.
- **Start from** in the Method window offers eleven complete setups.

## v10.12.0 — Horizons on real sections

- **Real sections → Horizons** picks reflections on measured lines. Click a few points and the picks follow the peak or trough between them and outwards. Drag a pick to move it, Alt+click to remove it, and erase a range to leave a gap.
- At a fault, each side is followed from its own pick. Tracking stops where traces no longer resemble the last ones.
- **Fit linked layers to the picks** gives model layers the shape of the horizons. Velocities stay, and the two-way time to every linked layer becomes the picked one. Layers between two horizons are stretched evenly.
- **New model from horizons** builds one layer below each horizon, with interval velocities from the present model.
- On a 3D survey the horizons of several sections form one surface for each layer. The model layers are drawn dashed on the real section, with the RMS distance to every horizon.
- Picks save as CSV. Horizons and fitted layers are kept in the project, and Undo works on them.

## v10.11.0 — Move features on the sections

- **Move features** (toolbar, View menu or **G**) shows a handle on everything that has a position. Drag it on the seismic or on the earth model, in depth or time, on an inline, a crossline or a slice.
- Geology moves on both sections: bodies, faults, events of the geological history, gas, impedance body, karst and diffractors. Extra handles change the width and height of a body or gas pocket and the dip of a fault.
- Noise moves on the seismic only: sources of ground roll, machine noise and surface noise, the first linear arrival, the start of the noise, fault-edge diffractions and the depth window of migration smiles.
- The outline follows the pointer and the model updates on release. **Esc** cancels, arrow keys move by one trace (ten with Shift), Undo restores. A strip lists the features and takes typed positions.
- Gas, impedance body, karst and diffractors shared one position. Each now keeps its own shift from it. Models without shifts are unchanged.

## v10.10.0 — Real sections in the project

- **Real sections** imports stacked or migrated SEG-Y and keeps the traces you choose in the project: a 2D line, or one inline or crossline of a volume, with a time range and trace decimation.
- Reads revision 0 and 1 files, big or little endian, with IBM or IEEE float or 8, 16 and 32 bit integer samples. Header positions of inline, crossline and coordinates can be changed.
- Trace coordinates place the section on the model. A section without coordinates is placed by distance along an inline. **Set the model survey to this line** gives a 2D model the origin, azimuth, length and sampling of the section.
- The real section, the synthetic and their difference share one scale and zoom. A swipe view lays one over the other.
- **Find best shift and phase** aligns the synthetic. Its amplitude can follow the RMS, a least-squares scale or a matching filter. Correlation, NRMS and energy explained are measured inside a window, with the correlation of every trace and both amplitude spectra.
- The well tie can use a real section of the project.
- Samples are stored exactly in the project file and in local recovery copies, up to 6 million per project. Undo works on them. A shared link leaves them out.

## v10.9.0 — Several wells in the project

- **Interpretation → Wells** keeps up to 200 wells in the project: map position, reference elevation, deviation survey, tops, checkshots and logs. Import several LAS files at once, or add a well by right click on a section.
- Well paths use minimum curvature. They are drawn with their tops on inline and crossline sections, time and depth slices and the earth model, within a distance you choose. Velocity, impedance or gamma ray can be drawn along the path.
- **Log from earth model** records the model along any path, including a deviated one, and saves it as LAS.
- **Well tie** opens any well of the project. For a deviated well the seismic trace follows the path. **Save tie to the well** keeps the shift, phase, tie points and time–depth relation, and the sections then use it.
- Wells and logs are saved in the project file and in local recovery copies. Undo works on them. A shared link leaves them out.
- A table lists each top with its true vertical depth, coordinates, time and distance to the nearest layer, and saves as CSV.

## v10.8.0 — Prestack gathers for every earth model

- **Prestack & AVO/AVA** now works with water, salt and other bodies, geological history, heterogeneity, regional models and imported grids, with VTI. Before, it needed dry flat layers.
- Gathers use the same reflectors as the main section and can include the seabed reflection.
- **Export gathers SEG-Y** writes all gathers with offsets, coordinates and CDP numbers in the trace headers.
- **Leave out angles above** removes the strong arrivals near the critical angle from offset gathers, and **Flatten the gather** corrects moveout without stretch.
- The reflector chosen for the AVA fit is described by its depth and the rock on both sides. The strongest one is chosen first.
- After a run, the settings move beside the gather instead of covering it.
- Arrival times in a marine model agree with the elastic wave equation within 2.5 ms up to 1200 m offset.

## v10.7.0 — Share, cite and complete project files

- **Project → Share and cite**: a link that opens the model, a picture with clean axes, a run report, and the citation as text or BibTeX.
- Short links open the 13 geological scenarios, for example `online.html?example=salt-basin-with-diapirs`.
- **Save** stores an imported grid inside the project file (`.seismodel`), with its density, shear and anisotropy. Settings-only JSON files still open.
- The site has a description and a preview picture for search engines and social media, and the repository has a citation file.

## v10.6.1

- Track titles in the well panel no longer overlap. A narrow track shows a short name: Rho, AI or Syn.

## v10.6.0 — Fault gallery and tectonic inversion

- **Geology → Fault gallery** shows random examples of nine fault types as section, depth slice and cube, with faults in red. **Use in my model** adds an example to the current survey, and **Save image** writes one picture.
- **Tectonic inversion** is a new geological event: a normal fault with syn-rift beds that is pushed back, with a reverse offset above and a fold over the tip. The new scenario **Inverted half-graben** starts from it.
- Tectonic inversion is a tenth class in **Training data**.

## v10.5.0 — Labelled training data

- **Training data** now writes fault, layer and relative-age labels on the same samples as the seismic, in depth or time. The metadata lists type, dip, dip direction and throw of every fault.
- **Random faulted models** draws new geology for each model, in nine classes with chosen ranges of throw, dip and noise. **Preview a random model** shows one with its faults in red.
- **Blind test** writes shuffled names and only the seismic. The answers are in separate files.
- **Training data** has its own window under **Project**.
- Batches arrive as a few larger ZIP files with an index table instead of one ZIP per model. Cancel keeps the finished models.
- Repeated or folded layers of a geological history are no longer marked as bodies in the body mask.

## v10.4.4 — Well tie trace position

- In the well tie window, a new trace position entered while the previous SEG-Y trace was still loading could be ignored. The last position is now always shown.

## v10.4.3 — Windows link hidden

- **View → Windows program** is hidden until the next Windows version.

## v10.4.2 — All functions with regional models

- With a regional model, about 30 functions opened the regional panel instead of their own window. Effects, noise, processing, interpretation, rock physics, prestack, geology and the other tools now open and work there.
- Faults, bodies, rock texture and sediment trends now change regional models. Before, they were ignored without a message. Projects saved by older versions keep the result they had.
- Time-lapse and uncertainty runs accept regional models. The wavelet window previews its settings on them.
- The regional and the inspired workspace keep separate lists of faults and bodies. New ones start inside the sediment of the regional line.
- **Find a tool** lists every tool while a regional model is active. **Survey designer** opens the regional map there.

## v10.4.1 — Safer Windows program

- The Windows program opens no network port and refuses every web request of the page. Links open in the default browser.
- It has no visitor counter. The first Windows build still carried the one of the website.
- No library is loaded from memory or from the folder of the program, microphone, camera and location are refused, and passwords are not stored.
- Every build is checked for known vulnerabilities, scanned with Microsoft Defender and tested on Windows. Builds of the main branch have a signed record of their origin.
- Projects kept inside the 10.4.0 Windows program do not carry over. Save them to files there first.
- **View → Windows program** opens the download page.

## v10.4.0 — Regional map and geology

- New window **Regional map and geology**: a world index, a large map with four layers (water depth, sediment thickness, depth to base of sediment, seabed slope), contours, relief, towns, scale, zoom, pan, measuring and a readout of position, depth and thickness.
- A geological column for each of the 98 regions, in 26 settings: units with age, rock, share, velocity and structure (layered, tilted blocks, salt domes, mounds). It fills the interval between the published seabed and base of sediment with beds, so the seismic shows more than two reflectors. All of it is editable, saved in the project and listed in the exported manifest as synthetic.
- A section along the line, and facts about the region and the line.
- New lines are 80 km long instead of 9 km. Set length and direction, or place the line down or along the slope.
- Saved projects open as before, without the column.
- **Method** and **Wavelet** are separate windows and commands. The combined page is gone from the menus.
- Land outlines and towns are from Natural Earth, public domain.
- Portable Windows program: one `.exe` with the whole application, for testing on the desktop. See `desktop/README.md`.

## v10.3.2 — Display settings above each section

- Display settings sit in a strip directly above the seismic and above the velocity, Vs, density or impedance section. The strips are folded until a click on the strip or on **Display settings** opens them.
- Side by side, both strips open together at one height, so the two sections keep the same depth scale.
- The author's name is beside the app name.

## v10.3.1 — Faster gain, and display settings in the main window

- **Display settings** opens beside the sections in the main window, no longer in a pop-up. The same button closes it.
- Gain and palette recolour the section without sampling the data again. In a 1920-pixel window a gain step takes 17 ms instead of 112 ms.
- The seismic preview in every window has its own gain slider.

## v10.3.0 — Every function in a window, and a right-click menu

- Every function opens in its own window with its controls, the seismic and, if wanted, the velocity. Zoom, step through lines, hold **Before** to compare, or show a processed result.
- **Right click** on the seismic, the earth model or a seismic preview for all functions, with a search box. At the point: trace QC, well, spectrum, layer, fault, body and zoom.
- The wavelet and geology windows preview settings on the seismic before **Apply**.
- The settings panel starts closed, so the sections are larger. **Dock** puts a window back beside them. Layer fields moved to the Layer commands.

## v10.2.0 — Spectrum windows

- Drag up to four boxes on the seismic section and compare their spectra. Each window has its own colour, on the section and in the plots.
- Move a window, pull its edges, or type its limits. **S** starts and stops drawing, **Delete** removes the selected window.
- Works on inline and crossline sections, in time and depth. The spectrum follows the crossline when the section shows one.
- CSV rows name the limits of each window.

## v10.1.1 — Layer count verification

- Record the layer count in project backups and reject mismatches before applying settings. Older projects without a recorded layer count remain supported. This check cannot detect edits that preserve the count.

## v10.1.0 — Well tie, spectrum and new windows

- **Well tie**: load a LAS file and tie it to the generated section or to a SEG-Y trace. Correlation, best shift and phase, checkshots, tie points, and a wavelet from the settings, Ricker, statistical or least squares.
- **Build layers from this log** turns a well into earth layers that keep its travel times. The loaded log is drawn beside the model log.
- **Spectrum** window: amplitude, amplitude in dB, power and phase of up to four curves, over the main window and over eight other windows. It follows zoom, wavelet and processing changes.
- **All windows redesigned** with one title bar. Drag to move, pull the corner to resize, enlarge with one click. Plots in the effects, trace and wave-equation windows follow the light or dark theme.

## v10.0.0 — New main window and live well log

- New header with workspaces, a command bar for each one, a model tree and a settings panel. Every settings page has a command.
- **Edit the model in the section**: select a layer, drag its top, split it or delete it. The seismic updates.
- **Live well log** beside the earth model on the same depth axis: Vp, density, impedance, Vs and the synthetic trace. It follows the pointer, and a click keeps the well in place.
- **Save log (LAS)** writes the values at the well as LAS 2.0.
- New icon set with icons drawn for geology and seismic tools.
- Light is the default theme. A theme chosen earlier is kept, and all 27 themes remain in Preferences.
- Fixed: with the earth model first and the settings in the middle, the seismic section was hidden under the settings.

## v9.9.0 — Transform-domain processing

- 16 new processing operators: F-K, Tau-P (high-resolution Radon), F-X prediction, Cadzow rank reduction, curvelets, Kx-Ky footprint, POCS reconstruction, trim statics, time-frequency noise rejection, structure-oriented filter, surface multiple prediction, time-variant whitening, spectral shaping, time-variant bandpass, Stolt and phase-shift migration.
- **Processing → Open transform lab** previews one line before and after, with the removed part, as a section or in the F-K, F-X, Tau-P and curvelet domains.
- 14 ready-made workflows, including land, marine, migration and diffraction imaging.
- Low memory: operators work line by line in worker threads, and later stages of a workflow reuse the same volume.
- Disk-backed volumes: **Process to separate SEG-Y** can run the queued workflow a few inlines at a time.

## v9.8.0 — Geological history and geology builder

- New **Effects → Geology → Geological history**. Build the earth model from an ordered list of events. Later events cut, bend and move earlier ones.
- 46 event types: folds and relief, faults, salt, erosion and deposition, carbonates and karst, igneous and basement, fluids and rock properties.
- Beds can now repeat across reverse faults and thrusts, overturn in folds, and be sealed by an unconformity. Hydrocarbon contacts are flat and use Gassmann values.
- **Geology builder** has a live preview as a section or a depth slice. Drag in the preview to move an event. Reorder, hide, duplicate or rename events, and pick rocks from a list.
- 12 ready-made scenarios, from a rift basin to a CO₂ storage site.
- The history feeds every forward modelling method in 2D and 3D, and is saved in the project. Without events, sections are the same as before.

## v9.7.0 — Source signature and advanced setup windows

- The wavelet can now include the source ghost, receiver ghost, bubble, source and receiver arrays, sensor response and recording filter. All are off by default, so existing sections do not change.
- **Advanced wavelet setup** shows the pulse and spectrum before and after, ghost notches and bubble period. It has six ready-made acquisition setups and exports the signature as a text file.
- The signature applies to every forward modelling method.
- **Advanced method setup** holds the settings of the chosen method, with estimates of grid, time step, memory and time. New expert settings control band edge, node spacing, reference velocities, traveltime stations, points per wavelength and time step. Zero means automatic.
- Both windows change nothing until **Apply**.
- Fixed: the one-way engine slightly amplified the tail of the wavelet. Its error on a flat bed falls from 2.1% to 0.5%.

## v9.6.1 — Clearer section title

- **Wavelet & sampling** is now **Method & wavelet**, because it also holds the forward modelling method.

## v9.6.0 — Five new forward modelling methods

- Adaptive 2D/3D PSF: a fast migrated section with resolution that follows velocity, dip, frequency and Q. Point responses can be analytical, modelled or loaded from a file.
- Unmigrated zero-offset sections from eikonal Kirchhoff, a one-way wave equation or a full acoustic exploding reflector, with optional WebGPU.
- Exploding reflector + migration: PSPI, phase shift, Kirchhoff or reverse time, in time or depth.
- Controls follow the chosen method. The panel estimates memory and time before a run and reports grids after it. Sections are labelled migrated or unmigrated.
- Convolution remains the default and is unchanged.
- Methods, limits and measured accuracy are in FORWARD-MODELLING.md.

## v9.5.0 — Color palettes in every result tab

- Choose a color palette directly on the toolbar of every result tab, with a preview strip.
- Palettes now also apply to the lithology section, particle models, the wavefield animation and the tuning figure.
- In the RGB tab a palette colors the mean of the three bands. Automatic brings back the RGB blend.

## v9.4.0 — Movable panels and full viewing tools in every seismic tab

- Drag Properties, Earth model and Seismic section by their headers into any order, including Properties between the plots. The dotted handle also takes the arrow keys. Stacked plots swap up and down, with Properties at either side.
- Panel order and result tab order are kept on the device, saved with named layouts and cleared by Reset workspace layout.
- The Lab, Research, Structure, Gathers and Resolution tabs, the wave-equation gather, the reference model and the saved-survey preview share one viewer: gain, polarity, wiggles, palettes, pseudo-relief, 3D relief, zoom, pan, reference grid, cursor values, distance measurement, trace and spectrum, enlarge and PNG.
- Lab and Research results can show any inline, crossline or slice, overlay interval velocity, and follow the main section's position and zoom.
- The RGB tab gains zoom, pan, cursor values, measurement and enlarge. Its PNG export now has readable axes.
- Structural and thickness maps show survey coordinates, a depth scale and values under the cursor.
- Two-sided attribute colors are centered on zero unless limits are typed in.

## v9.3.0 — Acquisition layouts and ray-based shot gathers

- Choose a layout for shot gathers: fixed receivers, a moving streamer or land spread, ocean-bottom nodes or cable, or a table of irregular positions. Limit the largest offset if needed.
- Import SPS files, versions 2.1 and 001. Source, receiver and relation files can be opened together.
- Place receivers on the seabed. Elastic runs record pressure in the water and velocity in the rock.
- View common-receiver gathers. Sources and receivers appear on the model.
- Add ray-based shot gathers with several arrivals per point, caustics, diffractions, exact plane-wave coefficients and P to S conversions, on three components. They leave out multiples.
- Shots and receivers no longer move sideways to the nearest grid node, except receivers on a sloping seabed in elastic runs.
- SEG-Y files hold exact positions, receiver depths and water depths.

## v9.2.0 — Attenuation and TTI in elastic waves

- Add attenuation to elastic shot gathers, with separate Qp and Qs. Use the same values everywhere or derive them from P velocity. Water has no loss, and a body with its own Qp uses it.
- Add TTI to elastic shot gathers, with beds or a constant tilt, up to the free surface and the seabed.
- Compare both with SPECFEM2D in the validation report.
- Fix elastic runs that could become unstable late in the record where strong contrasts reach the model edges. The run now repeats with stronger edge layers and says so.
- Elastic results without attenuation or TTI are otherwise unchanged.

## v9.1.0 — More analogue models

- Add 18 analogue models: Zagros, Southern North Sea Zechstein, Niger Delta, Nile Delta, NW Shelf Australia, Barents Sea, accretionary prism, Pre-Caspian platform, Vaca Muerta clinoforms, Michigan pinnacle reefs, Upper Rhine Graben, Cuu Long basement high, oceanic crust and Moho, buried impact crater, Sleipner CO2 plume, oil sands point bars, offshore wind site, and permafrost with taliks.
- These models have their own Vp, Vs and density in every layer. Beds can pinch out, end against salt or be cut by erosion.
- Shallow models set a finer sampling interval and a higher frequency.
- Fix the offline runner. It modelled 20 presets, such as Inverted rift basin, as flat layers. It now stops with a message.
- Existing models give the same samples.

## v9.0.0 — Elastic waves and independent validation

- Add elastic shot gathers to **Modeling → Wave equation**, with P, S, converted and surface waves, water layers and VTI. Sources are an explosion or a vertical force.
- Show and export pressure, vertical velocity and horizontal velocity.
- Publish a validation report against SPECFEM2D and Devito, including Marmousi2, with scripts and reference seismograms to repeat it. The checks run with every release.
- Acoustic, convolution and other results are unchanged.

## v8.4.0 — VTI and TTI models

- Add VTI and TTI anisotropy to the earth model, by velocity range, by layer, everywhere or from grids. The TTI axis follows bedding or a constant tilt, including HTI.
- Add an anisotropic wave-equation solver for shot gathers and zero-offset sections.
- Convolution uses vertical velocities in tilted beds and an anisotropic reflection term at angle. Prestack gathers use exact VTI travel times.
- Add the published Marmousi2 VTI grid with density, epsilon and delta.
- Import epsilon, delta and dip grids to go with an imported velocity grid.
- Add four anisotropic presets. The BP 2007 and Hess look-alike presets are now anisotropic when selected.
- Show and export epsilon, delta and bed dip.
- Existing projects stay isotropic and give the same samples. Ray, eikonal and command-line engines stop with a message for anisotropic models.

## v8.3.0 — Elastic grids, wavelets, noise and geology

- Marmousi2 (10 m and 5 m) now uses its published density and S-wave velocity. BP 2004 uses its published density and Los Humeros its published S-wave velocity. Reflectivity, angle-dependent amplitude, converted waves, rays, QC and wave-equation modelling all use them. Projects with these grids will change when regenerated.
- Show and export S-wave velocity for every model.
- Add seven wavelets: generalized Ricker, Morlet, Butterworth, Berlage, Küpper, air gun and custom from a text file. Any wavelet can be converted to minimum phase or rotated.
- Add seven noise types: band-limited, swell, power-line hum, dispersive ground roll, seismic interference, near-surface scatter and periodic machinery.
- Expand the advanced noise settings with 53 new parameters, including lateral mixing, growth with time, start time, realization, burst and spike shape, dip fan, source position and shot dither.
- Add twelve geological bodies: flat-based dome, volcano, saucer sill, dyke, salt canopy, clinoforms, channel with levees, mass-transport deposit, impact crater, fluid pipe, hydrate layer and fracture corridor.
- Add cyclic bedding, compaction and overpressure trends.
- Water over solid is now handled exactly in the elastic interface solver.
- Other projects give identical samples to v8.2.0. The command-line engine supports the new wavelets and stops with a message if the new noise, bodies or trends are present.

## v8.2.0 — More published grids

- Add eight full-resolution sections from the SEG/EAGE Salt (20 m) and Overthrust (25 m) volumes.
- Add Marmousi2 at 5 m, a Beaufort Sea field inversion model and the 3D Los Humeros geothermal field.
- Grid-Based Models now holds 80 published grids. All work offline in the standalone edition.

## v8.1.0 — Published grids inside the app

- Add the BP 2004 benchmark and the Hikurangi margin section to Grid-Based Models. They work offline in the standalone edition.
- Show BP’s terms and documentation in the app and ask for acceptance before loading.
- Import depth velocity models from SEG-Y, in 2D or 3D, metres or feet, m/s or km/s.
- Look-alike presets with a published grid in the app now offer a button to open it.

## v8.0.0 — Wave-equation modelling

- Add Modeling → Wave equation. It propagates acoustic, variable-density waves through the current earth model, including bodies, faults, regional horizons and imported velocity grids.
- Shot gathers include direct waves, refractions, diffractions, internal multiples and, with a free surface, ghosts and surface multiples. Multiple shots run in parallel workers.
- Zero-offset sections use exploding reflectors and show unmigrated diffractions and bow ties.
- Play the wavefield over the velocity model. Export SEG-Y with shot, channel, offset, depth and coordinate headers.
- Existing convolution, ray and eikonal results are unchanged.

## v7.4.0 — Acquisition and dispersion effects

- Add five effect and correction pairs to Advanced effects and Processing: geophone response, air-gun bubble train, rough-sea receiver ghost, Q velocity dispersion and acquisition footprint.
- Corrections use known parameters. They do not estimate a source signature, sea state, Q or footprint pattern from data. Existing operators and saved workflows are unchanged.

## v7.3.0 — Propagation physics

- Q attenuation now removes high frequencies progressively and applies Kolsky–Futterman velocity dispersion. Energy at the reference frequency keeps its travel time. Earlier versions scaled the whole wavelet by one factor. Projects with Q above zero will change when regenerated.
- Internal multiples use −Rₖ²Rₖ₋₁. Earlier versions had opposite polarity and larger amplitude. Projects with internal multiples will change when regenerated. Transmission loss is still omitted.
- Acoustic, 3D acoustic and RTM reference solvers use an eighth-order spatial stencil. The time step limit is now v·dt·√Σ(1/h²) ≤ 0.75.
- The acoustic sponge tapers both stored time levels. Earlier versions reflected energy from the absorbing zone.
- The command-line engine applies the same Q and internal multiple corrections and rejects ray tracing, eikonal and Dijkstra configurations, which it previously ignored.
- Illumination and energy diagnostics still evaluate Q loss at a single frequency.

## v7.2.30 — Local storage estimates

- Projects shows estimated origin-wide browser usage and remaining quota when available. At 90% usage it recommends a JSON backup. Estimates cannot guarantee a write will succeed.

## v7.2.29 — Project comparison detail

- Show the first differing field or array length in each changed setting, including nested horizon picks. Center long value previews on the first differing character.

## v7.2.28 — Local recovery copy protection

- Show the copy identifier and timestamp before removal. Keep newer edits if another tab updated the selected record and refresh the list for review.

## v7.2.27 — Independent local recovery sessions

- Keep the source copy intact when reopening a local project. Edits from separate tabs now use independent local records under the same library identity. Compare and remove obsolete drafts to manage browser storage.

## v7.2.26 — Transient autosave failures

- Retry a transient draft write failure once while the draft is current and autosave remains enabled. Persistent failures still require a JSON backup.

## v7.2.25 — Autosave reconnection

- Reopen local project storage on the next operation after a failed connection or unexpected closure. A failed write still requires another save or edit.

## v7.2.24 — Interpretation set history

- Record active set changes in project history and autosave. Undo after a switch now returns to the previous set while keeping both sets available.

## v7.2.23 — Interpretation gaps

- Stop manual amplitude tracking before missing polarity or tied peaks and report the crossline. Reject zero-amplitude seeds. Previously saved picks remain unchanged and should be reviewed near gaps.

## v7.2.22 — Horizon tracking diagnostics

- Report the first rejected crossline in each direction and why tracking stopped. Distinguish low energy, weak correlation, ties, competing peaks, search limits and reverse-check failures. These are algorithmic checks and do not identify geological faults.

## v7.2.21 — Horizon tracking at the search limit

- Stop at a boundary match when correlation ties or improves one sample beyond the permitted lag, where a complete gate is available. The extra sample can only reject a pick. Test both shift directions, noisy events and genuine boundary peaks.

## v7.2.20 — Horizon picking with trace baselines

- Use the mean-centered seed peak for energy screening and shift samples before computing correlation. Preserve original amplitudes in the pick table. Test constant offsets, repeated events, flat traces and weak neighbors.

## v7.2.19 — Indexed SEG-Y section reads

- Read adjacent selected records together and restore line order for display. Sparse selections skip unrequested records. Isolated traces still require individual reads.

## v7.2.18 — Compact SEG-Y survey indexes

- Retain only the distinct line numbers in each sorted line list. Preserve the original per-trace headers and reuse the sorted array when all values are unique. Initial indexing still scans the file and uses temporary sorting space.

## v7.2.17 — Smaller reads for indexed SEG-Y cubes

- Size the temporary bin lookup by selected traces. After indexing, cube reads end at selected traces and request at most twice the selected record bytes, in chunks up to 4 MiB. Initial survey indexing still scans the file.

## v7.2.16 — SEG-Y coordinate quality control

- Flag nonstandard Rev 1 coordinate scalars in trace and section inspection. Affected cube selections retain amplitudes with bin-only spacing. Zero still means unity.

## v7.2.15 — Dip azimuth at flat boundaries

- Use the same 0° placeholder for undefined dip direction at all flat samples. A signed zero previously produced false 180° directions at the last inline bin. Add flat-grid, inclined-plane and saddle benchmarks.

## v7.2.14 — Eigenstructure coherence

- Correct underestimated coherence where a strong isolated event is orthogonal to a more energetic group of reflections. Document sensitivity to polarity.

## v7.2.13 — Spatial attribute reliability

- Exclude silent windows from correlation and lag searches. Avoid false midrange discontinuity on silent data and preserve normalized spatial attributes when changing amplitude units.

## v7.2.12 — Advanced complex trace attributes

- Preserve frequency and phase attributes when amplitude units change. Suppress phase differences across numerical nulls and exclude those intervals from weighted frequency.

## v7.2.11 — Basic attribute units

- Show units for basic attributes and include them in SEG-Y and Parquet exports. Distinguish phase in radians from time frequency in Hz and depth frequency in cycles/m.

## v7.2.10 — Wavelet spectrum preview

- Preserve the frequency band of long, wideband sweeps. The preview reduces FFT padding before limiting sample density and warns when a spectrum exceeds the supported range. Model generation is unchanged.

## v7.2.9 — QC pick statistics

- Report signed mean and sample standard deviation of matched peak shifts. Leave missing correlations blank in CSV and show a dash in the inspector.

## v7.2.8 — Inline QC summary

- Export a JSON summary of selected reflector coverage, pick status and matched peak shifts alongside the detailed Advanced QC CSV.

## v7.2.7 — Processing workflow reproducibility

- Preserve the processing source choice in projects and workflow exports. Label sampling units and the exporting version in workflow JSON.

## v7.2.6 — Export provenance

- Record the exporter version in SEG-Y and Parquet, with method, seed, wavelet and configured frequency for synthetic seismic exports.

## v7.2.5 — Survey QC color scale

- Reset restores 1× gain for QC cubes. The section legend now follows gain and shows where colors saturate. Volume mode explains how opacity depends on the viewing path.

## v7.2.4 — Command palette navigation

- Press Ctrl+K or Command+K to search. Use Down to enter results, Home or End to jump to the first or last match, and Up from the first match to edit the query. The palette leaves composition keystrokes to the input method.

## v7.2.3 — Generation cancellation

- Ignore late trace worker results and errors after cancellation or a model change. Active jobs still report worker failures.

## v7.2.2 — Survey memory preview

- Show retained data and estimated working memory including trace workers before generation. Depth estimates use nominal bounds until generation checks the survey.

## v7.2.1 — Project loading

- Prevent a second project load from replacing the current model while a file read, grid relink or regional data load is pending. Retry after the first operation finishes or is cancelled.

## v7.2.0 — Workspace layouts

- Save and restore named layouts with the panel position, sizes, view order, density, result tabs and navigation groups.

## v7.1.0 — Scientific integrity and survey quality

- Validate geological objects on import, share wavelet validation with the native runner and reject ambiguous picks.
- Add SEG-Y trace classification, survey geometry checks and inversion calibration controls.
- Group 16 scientific labs by workflow. Add a semblance panel, trace conditioning, checkshot timing, five horizontal attribute maps and slice CSV.
- Record project schema, object counts and source file fingerprint coverage.

## v7.0.0 — SEG-Y volume workstation

- Open an indexed SEG-Y survey or a rectangular subset in the 3D viewer. Inspect orthogonal sections, orbit the cube and clip the WebGL preview.
- Validate line spacing, bin coverage, trace uniqueness and recording delays. Preserve original file trace numbers for waveform inspection.
- Keep field data local and separate from the generated model.

## v6.1.31 — Hybrid geoscience workstation

- Refine panel framing, compact workflow navigation, result tabs, keyboard focus, slider accents and reduced-motion behavior. Presentation only; numerical engines and exports are unchanged.

## v6.1.2 — Faster startup

- Skip a redundant synchronous model preview while the initial live generation is pending; the model note reads "Preparing initial earth model…" until it completes.
- Build the seismic and velocity palette menus only when first opened. All palette choices and the current selection are retained, and the browser tests cover this.

## v6.1.1 — Display-resolution plots and raised controls

- Render scientific plots at display resolution across the seismic, prestack, regional, structural, DEM and laboratory views, using the device pixel ratio. Standard-density screens are supersampled so sloped interfaces downsample smoothly.
- Style buttons as raised gradient controls with hover, pressed, disabled and keyboard-focus states, honoring reduced-motion preferences. Control sizes, semantics and layout are unchanged.

## v6.1.0 — Workstation design refinement

- Refined the header, theme toggle, search field and modeling-workflow switch. Presentation only: no model, event or export changes.

## v6.0.4 — Reference design refresh

- Refreshed the light and dark workstation palettes, header, workflow step buttons, result tabs, property tabs, live-update toggle and model summary. Presentation only: no model, event or export changes.

## v6.0.3 — Seismic workspace presentation

- Introduced a compact blue workstation presentation with a two-column desktop layout, rounded panels and updated primary, selected and property-tab colors. Focus mode keeps a single-column layout.

## v6.0.2 — Dedicated regional modeling

- Added a workflow switch between Inspired models and Regional modeling.
- Separated map selection, seabed insertion, horizons, interval properties and synthetic generation into five steps.
- Added an optional assigned constant seabed with separate provenance. Regional generation starts from Create synthetics after setup.

## v6.0.1 — Published regional horizons

- Added an opt-in GlobSed base-of-sediment horizon to 97 offshore regional catalogues. Each entry records that the surface is estimated from sediment thickness and uses editable modeled interval properties.
- Centralized the app version in `src/version.txt`. The release check compares changed bundles with the previous production revision and requires the next patch number.

## v6.0.0 — Regional Earth Modeling

- Expanded the bathymetry dropdown to 98 offshore regions, with region-specific data sources and project catalogues.

- Added interactive Dutch North Sea survey selection with UTM geometry and offline EMODnet 2024 bathymetry.
- Added a project-persistent horizon catalogue with licensed source metadata, gridded depth and two-way time imports, and assigned interval Vp, Vs and density.
- Connected regional water depths and stratigraphy to poststack modeling, prestack rays, velocity displays and exports while preserving the synthetic workflow.
- Accounted for regional, prestack, structural and worker buffers in memory checks. Added bounded prestack worker cancellation and response validation.
- Documented provenance, supported data conventions and conversion tools in [Regional Earth Modeling](docs/regional.md).

## v5.0.33 — Memory tracking reliability
- Make buffer tracking available before initial model generation; traverse mixed arrays, maps, sets and deep cyclic graphs without recursion, deduplicating shared backing buffers.

## v5.0.32 — Compact visual preset menu
- Extend dropdown to available viewport height, reduce thumbnail and row sizes, remove amber selection and hover fills while retaining keyboard focus indication.

## v5.0.31 — Visual geological model library
- Searchable compact preset picker with generated Vp section thumbnails for every existing and new option; retains original native selection and modeling handlers.
- Add 16 procedural geological scenarios spanning structural, depositional, evaporite and volcanic settings. Previews depict standard preset geometry, not published benchmark grids or user-edited models.

## v5.0.30 — Compact seismic titles
- Remove redundant Post-stack / Post-migration suffix from seismic display titles and canvas image annotations. Retain geometry, modeling mode and export metadata.

## v5.0.29 — Responsive prestack generation
- Compute independent trace chunks in bounded CPU Web Workers; cooperative main-thread fallback when workers cannot start. Show trace progress and elapsed time, support cancellation between chunks, activate results explicitly, and preserve original sampling and physics.

## v5.0.28 — Dense prestack gather sampling
- Align input, slider, toolbar and solver limits at 221 traces. Retain total interface-event and memory-budget safeguards; remove redundant per-gather cap that rejected dense layered models within the total budget. Add analytical and browser regression coverage for 221 traces.

## v5.0.27 — Sharp Lab section displays
- High-DPI interpolated laboratory seismic sections, advanced attribute panels and comparisons, compact SVG labels, axes and color scales; preserve nearest sampling for wrapped phase and discrete polarity. Update interpretation pick geometry. Legacy structural maps and well logs retain their existing renderers.

## v5.0.26 — RGB depth slice navigation
- Queue the latest slice selection while computation is active, suppress stale inline images during uncached slice calculation, prevent stale PNG export and make cancellation explicit.

## v5.0.25 — Structural result activation reliability fix
- Explicitly activate the structural results tab on every successful publication, including repeated particle raster transfers to an already generated structural workspace.

## v5.0.24 — Accelerated RGB spectral decomposition
- Fused three-channel tapered spectral kernel with precomputed coefficients, bounded WebGPU batches and sampled CPU parity with fallback.
- Default on-demand slice computation, optional full volume, four-entry result cache and cancellation. GPU performance depends on device; optimized CPU path remains single-threaded.

## v5.0.23 — Sharp RGB display and overlays
- Independent inline/crossline/horizontal navigation, source-seismic and interval-Vp overlays, adjustable opacity.
- Native SVG annotations and device-pixel-resolution bilinear RGB rendering; annotated PNG export. Crossline and horizontal slices require 3D geometry; time-domain Vp uses vertical travel-time approximation.

## v5.0.22 — Domain-aware RGB spectral decomposition
- Set RGB and spectral target defaults from generated sampling and Nyquist; adapt units and show wavelengths or periods. Disable invalid RGB computation.
- Dedicated RGB result tab and independent display-only channel gains.

## v5.0.21 — Event analysis
- Compact event toolbar with combined/isolated section display, configuration-aware family availability, and actual isolated traces from the existing export synthesis. Preserve combined data and use the same amplitude scale.
- Move analytical physics tests to QC & benchmarks. Limit preview to vertical sections and 32 MiB.

## v5.0.20 — First design review
- Text-only workflow tabs; dark plot background and dark neutral default seismic palette.
- Explanatory help icons, single export selector and two-row seismic controls.

## v5.0.19 — Tight y-axis annotations
- Reduce the main plot left gutter from 54 to 43 CSS pixels, shorten ticks and place the vertical axis title immediately beside the tick labels. Keep shared plot geometry for pointer interactions.

## v5.0.18 — Fix overlapping plot annotations
- Mask the complete canvas title and outer-axis regions before drawing SVG annotations. Preserve plot data and exported canvas labels.

## v5.0.17 — Compact plot annotations
- Tighten main seismic, model and gather margins and font sizes; compact structural, particle and lab labels. Preserve synchronized pointer coordinates.

## v5.0.16 — Result display tabs and model annotation
- Smaller native SVG earth model annotations, vector colorbar and labels.
- Neutral result tabs for seismic, research, structural tie, particles, prestack, lab and tuning; specialized results become available and activate when produced. Existing result state and modeling logic retained.

## v5.0.15 — Dropdown cleanup
- Remove the Advanced tools optgroup heading from the dropdown while retaining its selectable tools.

## v5.0.14 — Simplified workflow navigation
- Remove the visible advanced workflow button strip and duplicate primary workflow entries from the sidebar dropdown. Keep primary tabs and advanced tools available via the dropdown and search.

## v5.0.13 — Primary workflow tabs
- Replace the five primary workflow pill buttons with compact neutral tabs and an accent underline on the selected tab. Retain advanced workflow and action button styles.

## v5.0.12 — Inline water depth
- Remove Geological datum heading and place the water-depth label and input on one row.

## v5.0.11 — Survey geometry cleanup
- Remove the static output mode label and description from Survey geometry; modeling functionality unchanged.

## v5.0.10 — Denser parameter inspector
- Reduce desktop labels and field fonts to 10 px, input and button minimum heights to 19 px, and sidebar padding to 5 px. Shorten survey labels and tighten gaps. Preserve mobile touch targets and run dock sizing.

## v5.0.9 — Compact parameter inspector
- Reduce desktop workflow typography, input and button heights, section spacing and sidebar padding; align paired fields and place survey output mode beside dimension. Preserve mobile touch targets and run dock sizing.

## v5.0.8 — Dense seismic viewer
- Remove the unused toolbar cell by moving gain alongside zoom; compact desktop controls to 20 px with tighter spacing and neutral buttons. Preserve mobile touch targets.

## v5.0.7 — Neutral compact seismic toolbar
- Reduce desktop control heights to 22 px, tighten labels, readouts and zoom spacing; remove amber button styling in the seismic viewer only. Preserve mobile touch targets and keyboard focus.

## v5.0.6 — Compact seismic viewer controls
- Tighten desktop viewer and zoom controls using inline labels, reduced heights, slimmer readouts and compact palette swatches; keep larger touch targets for mobile.
- Preserve seismic display settings and precision rendering.

## v5.0.5 — Precision seismic rendering
- Render variable-density seismic directly at device-pixel resolution with continuous palette interpolation for interpolated display; preserve modeled amplitudes and nearest-sample mode.
- Refine native SVG frame and typography.

## v5.0.4 — Compact seismic plots
- Reduce plot gutter width, axis typography and spacing modestly; use a slightly shorter main section while retaining native SVG labels and all data ranges.

## v5.0.3 — Default interpolated color display
- Open seismic sections in interpolated variable density with the Blue / red palette; prestack gathers default to color amplitude. All alternative display modes remain selectable.

## v5.0.2 — Native plot headings
- Render dynamic seismic and geological model headings and selected prestack coordinates as sharp SVG text, matching native plot axes.
- Retain canvas headings for image exports and truncate long headings on narrow screens.
- Update the visible build version.

## v5.0.1 — Native seismic plot axes
- Browser-rendered SVG depth, time and coordinate labels with wider axis margins; canvas labels retained for PNG exports.
- Corrected model zoom, pan and pick coordinates for high-DPI displays.
- Visible version in the application header, footer and page title.

## v4.8.2 — Worker-based particle computation
- Dedicated CPU worker for DEM and rasterization; transferable raster arrays, exact nearest-center k-d tree, main-thread compatibility mode.

## v4.8.1 — Compute foundation
- Hardware reporting, existing trace-worker cap, sampling presets, Float32 memory estimate and CPU/verified FFT benchmark.

## v4.8.0 — Experimental particle mechanics
- Bounded 2D soft-disk contact and central tensile bonds, basal extension, live progress/cancel, particle JSON and structural raster transfer. No rotational or calibrated rock mechanics, deposition or migration yet.

## v4.7.0 — Structural geology foundation
- Independent bounded 2D kinematic deformation and synthetic depth image, linked well logs, rasterized external grid import and exports. Mechanical DEM and actual migration remain future work.

## v4.6.3 — Compact prestack results and gather controls
- Toolbar trace count and gather count (1–16 adjacent inline columns), explicit regenerate button, gather selector and total trace summary. Bounded aggregate event and memory budgets; export and AVA fit remain scoped to selected gather.
- Event reference table collapsed by default, expandable on demand with bounded scrolling. Selected trace and CSV/NPY exports retained.
- Browser regression checks collapsed and expanded states.

## v4.6.2 — Prestack display and controls
- Adapted gather visualization patterns from the user-provided OBN PZ Explorer: color, grayscale, positive/negative wiggle fill, gain, weak-arrival display compression, independent time/horizontal zoom, pan, selected trace and event reference.
- Paired number/range inputs, axis-specific units, computed trace spacing and record duration.
- Existing dry-column elastic PP/PS physics unchanged; no OBN marine physics imported. Display transforms do not modify the raw gather or exports.
- Browser tests exercise display modes, trace selection and view reset. Release validated in CI #22–24.

## v4.6.1 — Prestack usability correction
Dedicated workspace, main results plot, visible errors and dry reference mode (merge 4ef8be4, CI #19). Production label remained v4.6 at that time.

## v4.6.0 — Advanced scientific modeling
Prestack angle/offset PP/PS, AVA fit and mixed-saturation fluid substitution (merge 3535692, CI #16).

## v4.8.3
- Experimental persistent-buffer WebGPU translational DEM, bounded dense pair search and short-run CPU parity. CPU worker remains default.
