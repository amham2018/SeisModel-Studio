# SeisModel Studio 16.18.0

Build geological earth models and synthetic seismic in the browser. Nothing to install, and your data stays on your computer.

**[Open the app](https://amham2018.github.io/SeisModel-Studio/online.html)** · [Cite it](#share-and-cite) · [How it was checked](../VALIDATION.md)

![Sediment sinks into a layer of salt, and the salt rises between the minibasins](v10/moving-salt.gif)

*Salt flows away under its load. Nothing here is drawn: the minibasins and walls grow by themselves.*

**Oil and gas.** A grown basin gets warm as it sinks. The program follows temperature and maturity (EASY%Ro) of every layer, lets oil and gas rise from the source rock by the easiest way, and fills the traps down to their spill point or until the seal breaks. It does so at every moment of the run: oil that was trapped starts again when its trap tilts or breaks, and a chart shows how much is in traps, how much was left behind and how much escaped. Drag the time, or save it as a movie. The gas and oil sands are then in the earth and in its seismic.

![A basin with salt, its oil and gas, the way they took, and the burial of the source rock](v10/oil-and-gas.png)

**Where would you drill?** Seismic shows the layers and the salt, but not the heat, the source rock, the seals or every sand. The program runs many versions of the basin and shows the chance of a find at every place, the volumes for P90, P50 and P10, and what decides them. Click the section to move the well.

![The chance of oil or gas in sixty versions of one basin, the volumes and what decides them](v10/chances.png)

**Pressure below fast deltas.** A river can bury mud faster than its water can leave. The water then carries part of the load, and the rock stays soft and slow. The program follows this through the whole history of the basin, gives the drilling window and the strings of pipe at any well, and hands the slower rock on to the seismic.

![Pressure in a fast delta, the drilling window and the speed of the rock at one well](v10/pressure.png)

**Proof.** One click solves twelve problems with exact answers on your computer: waves in 2D and 3D, ghosts, reflections, absorption, travel times in shale, gravity, trapped water and moving salt. The program draws its own answers over the exact ones and says how far off they are.

![Answers of the program over exact answers](v10/proof.png)

### Start here

The start page opens with six examples that run by themselves: salt that rises, a shot through a salt basin, a volume in 3D, a movie of bandwidth, a gas study, and one earth as many kinds of field data. Your recent projects are beside them.

![The start page with six examples and recent projects](v10/start-page.png)

### Work in 3D

The model stands in the main window beside its sections. Drag to turn it, use the wheel to zoom, and pull the coloured frame of a section to move it through the survey. The seismic and the earth model follow.

![The model cut open in 3D, beside the seismic and the earth model](v10/space-main.png)

Show it as a solid block, as beds and bodies, or as a volume with only the strongest events. Wells, shots and receivers stand in place.

![Beds as surfaces around a salt diapir, with seismic sections](v10/space-beds.png)

Cut a section between any points you click, or through the wells, and keep copies of sections to compare them. Click a bed or body for its depth, volume and velocity. **Measure** distances, look at the volume inside a box, save views, and record pictures or movies for a talk.

![Sections between chosen points and a kept depth slice](v10/space-sections.png)

Colour a bed with the amplitudes along it, grow a body from a click and read its volume, and see the rays that reach a reflector. **Record** makes a movie through your saved views, or a 3D file (.glb) that presentation and 3D programs open.

![Amplitudes along a bed, and a body grown from one click](v10/space-map.png)

The memory budget goes up to 16 GiB. One volume can take about 8 GiB in most browsers.

The geology builder and the pop-up windows have the same 3D view.

### One workspace, six stages

![The workspace: earth model with the wave video, shot record, seismic and 3D view](v10/workspace.png)

The work runs from left to right: **Earth, Survey, Waves, Noise, Image, Output**. Each stage shows what is set, and turns amber when it waits for an update.

- **Menus** hold every function once, in the order of the work.
- **Project** (left) lists the earth, survey, waves, noise, images, results, wells and real data. Click one to open its settings.
- **Four views** (centre) show the earth, the shots, the seismic and the 3D model together. **View** has six other layouts.
- **Settings** (right) belong to the stage or object you chose, while the sections stay in view.
- Large tools open as **tabs** in the same window. The small panel button on a tool puts it in its own window.
- Dark and light colours are in **View** and in **File → Preferences**.

### Studies

**File → Studies** opens questions on detailed earths. Each one runs by itself, says what to look at, and collects the measured answers of its variants in a table that you can save.

| Study | What it changes | What it measures |
| --- | --- | --- |
| Gas, oil or brine? | the fluid of every trap | brightness and reflection at the top of the traps |
| How thin a bed can you see? | the frequency | quarter wavelength and reflections per trace |
| Can you watch a gas field empty? | rate and survey noise | recovery, pressure and 4D change |
| Where does the CO₂ go? | rate and time | stored mass, pressure and 4D change |
| What hides below salt? | noise and sea surface | signal to noise, and match of the migrated image with the ideal section |
| Which noise survives imaging? | the kind of noise | signal to noise of the shots and of the image |

![Four frequencies on a prograding shelf, with the table of the study](v10/studies.png)

More studies: how small a CO₂ plume repeat surveys can see, which source a wind site needs, whether seismic can find ore, whether angles find the gas, what each kind of survey hides, how wrong the migration velocity may be, and whether layers inside salt matter for the depth of what lies below.

![Three frequencies over folded hard rock with ore lenses](v10/ore-study.png)

### Detailed earth models

![A rift model shown by rock type, with the gallery and its settings](v10/detailed-earths.png)

**Earth → Compose a basin** mixes a model of your own: rocks, folds, tilt, surfaces of erosion, normal, curved and reverse faults, salt domes with overhangs, channels, clinoforms, reefs, sills, slumps and gas traps. Every seed can also draw a basin at random, which gives training data geology that never repeats. The mix is part of the model id, so projects and links rebuild it exactly.

![The mix of a folded basin with a salt dome, reefs and gas](v10/compose-basin.png)

The project tree lists the rocks of a detailed earth with their share of the volume, and its horizons. Ticks show them in 3D, and a click on a name shows that one alone.

![Chalk alone inside a survey over salt walls](v10/rock-tree.png)

Rocks also carry anisotropy and attenuation. Shale, slate and coal get most of the chosen ε and δ, and sand, salt and granite little or none. Gas, coal, peat and slumps absorb more than salt or granite.

![Epsilon of each rock in a delta with growth faults](v10/rock-anisotropy.png)

Twenty-nine large models are built in the app from a few settings: **carbonates below layered salt**, a **contourite drift with sediment waves**, a **shale play with broken zones**, a shelf, a buried reef platform and minibasins on salt grown step by step through time, salt sheets that overhang minibasins, salt walls under chalk, growth faults, deep-water channels, a carbonate platform, tilted rift blocks, a thrust belt, a volcanic margin, prograding clinoforms, a subduction margin, a **CO₂ storage site**, an **offshore wind site**, a **geothermal graben**, **hard rock with ore lenses** and a **salt dome with storage caverns**. Five more hold rarer ground: an **Arctic shelf with permafrost** and hydrate below it, **carbonates under a dune sea**, **mud volcanoes over folds**, a **buried impact crater** and a **pull-apart basin** on a great fault. They bring five rocks of their own: dune sand, frozen ground, mud breccia, impact breccia and impact melt. Two more hide what lies below: **flood basalts over a rift**, with some thirty flows, dykes and sills, and a **coal basin with old workings**, small and shallow, for high frequencies.

![Flood basalts over tilted blocks: the seismic below the lava is dim](v10/flood-basalts.png)

![The buried impact crater, its migrated section and a 3D view](v10/impact-crater.png)

![Rock types of the five models for new energy, storage and minerals](v10/energy-earths.png)

![Carbonates below folded halite, anhydrite and potash salts, with a shot, the ideal section and the image](v10/layered-salt.png)

**Wells.** In the **Well panel**, *Drill 5 wells across the model* adds wells with logs, tops and a rock column.

![Five wells through the CO₂ storage site](v10/well-panel-earth.png)

**Many versions.** *Waves → Test many models* varies structure, faults, sand, depth, velocity and fluid of a detailed earth, ranks hundreds of versions against a target, and shows which settings the data can resolve.

![Two hundred versions of a rift ranked against a hidden model](v10/many-earths.png)

### Rocks and angles

**Waves › Rocks and angles** makes near, mid and far stacks of a detailed earth from exact plane-wave reflection coefficients, each with its own noise. It then reads every top of a bed and shows which rock makes which amplitude.

- **Crossplot:** intercept against gradient, coloured by rock. Drag a frame to see where its points lie in the section.
- **What stands out:** the rotation χ that separates one rock best, how often its tops rank above others, and how many false finds come with it.
- **Rocks:** mean amplitude with angle and a table for every rock.

Points save as CSV and the three stacks as SEG-Y. The stacks are images of flat-layer reflections in time. They hold no offset-dependent moveout error and no illumination effects.

![Intercept and gradient of every bed top, with gas sand in red, beside the section where these tops lie](v10/rocks-angles.png)

### CO₂ monitoring

**Survey → CO₂ monitoring** shoots a baseline and up to four later surveys over the storage site. It shows the difference sections, the delay below the plume, maps of thickness and seismic change, and how thin a layer still stands out of the noise. The table gives tonnes, years, area and NRMS. The plume has a prescribed shape that grows. Its flow is not calculated.

![Baseline, later survey and difference over a CO₂ plume](v10/co2-monitoring.png)

### Sweeps and shots at once

**Waves › Sweeps and shots at once** shows the clean shots as a crew records them, takes them apart again, and images all three.

![A clean shot, the shot as recorded with others on top, and the same shot after separation](v10/shots-at-once.png)

- **Shots.** A quick line of your model is there at once: reflections with straight moveout, without multiples. If you have shot a prestack line, choose it, and the results can go back into it for imaging, AVO and noise.
- **Vibrators** send a sweep. You set its ends, length and the strength of the second and third harmonic. The record is correlated with the sweep. The tab **Sweep** shows the pulse that remains, and what the harmonics send ahead of it.
- **Overlap.** The next source starts after some seconds, whether the last record has ended or not. Several sources can work in turn on different stretches of the line. Random times make the other shots look like noise from shot to shot.
- **Record the line and take it apart** looks for clean shots that, with their overlap, give the records, and keeps what is coherent from shot to shot at one offset. Signal to noise is measured against the clean shots. Without random times the separation is worse. Try the crew *Air guns, no random time*.
- **One offset** shows why it works, and **Images** what it means for the section. SEG-Y files hold the recorded and the separated shots.

A receiver that lies behind a source uses the trace with source and receiver exchanged. Other shots beyond the farthest offset are left out.

### A shot in its parts

**Waves → A shot in its parts** shoots the model four times and takes the record apart: direct and diving waves, primaries, internal multiples with the losses of transmission, ghosts, and surface multiples. The five parts add up to the whole shot.

![A shot over faulted beds and its five parts](v10/shot-parts.png)

- **Records** and **In the earth** show the whole and every part side by side, on one scale. Untick a part to see the shot without it.
- **One receiver** puts the traces below each other. **How strong** draws the strength of each part against time.
- **How it is done.** Reflections come from changes of impedance. A run without them gives the direct wave, one pass through them gives the primaries, and all further passes give the third part. Ghosts come from a mirrored source and mirrored receivers above the sea. What the free surface adds beyond them are the surface multiples.
- **What it means.** A primary here has reflected once and has lost nothing on its way. The loss of transmission sits with the internal multiples, so that part also shows at the time of a primary, with opposite sign. Ghosts are exact where the rock or water at the source and the receivers is even. On land take them as an estimate.
- The waves are acoustic and two-dimensional. Save all parts as SEG-Y, one receiver as a table, or the waves as a video. They are also good labels for training: the input with multiples, the target without.

### Which noise hurts most

Loud noise is not always the noise that hides a target. **Noise → Which noise hurts most** puts every layer of the noise window alone into the shots over one target and measures what is left.

![Signal to noise of each noise on one trace, after the filter and after the stack](v10/noise-rank.png)

- Choose ready conditions or take the noise as set in **Noise in the shots**. The target is the strongest reflection near the depth you give.
- For every noise the dots show the signal to noise on **one trace**, after a **filter** for the band of the signal, and after the **stack**. The dashed line is what you want to reach.
- The table says how many traces the stack would need. *Stacking will not do it* means that the noise stays alike from trace to trace, so more shots are wasted on it.
- **Switch off the worst** turns that noise off in the noise window and ranks the rest.
- The shots pass over seven neighbouring places. Traces are moved out with the speed of the model, stretched ones are left out, and the mean is taken. There is no velocity filter for dipping noise here: what it could remove still counts.

### Outcrop to seismic

A geologist sees beds of centimetres, seismic sees tens of metres. **Waves → Outcrop to seismic** shows one piece of the earth as rock, and as a migrated image at up to four frequencies.

![Rock of the model and its seismic at 15, 30, 60 and 120 Hz](v10/outcrop.png)

- Choose the middle, width and depths of the piece. A small piece of a detailed earth shows most.
- **Steepest dip imaged** stands for the length of the line and the offsets. Gentle dips only make flat beds clear and edges wide.
- The yellow box in each picture is a quarter of a wavelength high and as wide as the smallest body at that frequency. The table gives both, with the share of beds that have a top and a base of their own.
- **Generate the model with it** takes the chosen frequency back to the model. The images are kept under **Saved data**.
- A model on a grid holds nothing finer than its cells. The window says from which frequency on you see cells instead of rock.
- This is the best case: perfect migration with the true velocity, no noise, no multiples, and plane waves straight down. A real survey shows less.

### Born modeling

**Waves → Born modeling** turns the depth image of a line into the gathers that would give it, and turns them back into an image.

![The input image, the migration of five nodes, and their difference](v10/born.png)

1. **Select image.** Choose the **Model**: the one on display, any preset or any earth of the library. Only this window uses it. **From**, **To** and **Down to** take a part of it. Drag a rectangle over an event to use it alone. **Full image** goes back to the whole line. **View** shows the velocity, epsilon, delta and tilt that the waves will meet.
2. **Demigrate.** Choose the medium (ISO, VTI or TTI), the nodes and shots, and the wavelet. **Anisotropy, From the model** lets epsilon, delta and the tilt follow the rock. **One value** uses the same numbers everywhere. **Without the event** models the whole line and the event with the same source and takes one from the other.
3. **Remigrate.** One migration, or least squares (LSRTM), which models the image again and migrates what is left over. **Gathers used** takes all nodes or a single one. **Migration Vp** other than 100 % shows what a wrong velocity does.
4. **Compare images.** The input, the image and their difference. **Node** shows the image of one node, and **Node by node** sets them side by side. After LSRTM there are also the gathers with what the image predicts, and the misfit of each iteration.

- The grid follows the wavelet and the slowest rock. A higher frequency needs a finer grid and more time. The estimate is shown below the settings.
- **Run on** chooses the graphics card or the processor. **Automatic** takes the card when the browser offers it, and goes on with the processor if the card stops. TTI takes several times longer than VTI, so it gains most from the card. On the processor, nodes run side by side on its cores.
- Waves scatter once. There is no direct wave and there are no multiples. Amplitudes are relative. With **Downgoing** the sea surface turns the sign over, as in real records.
- One node lights only a part of the line. Use more nodes, or a smaller spacing, for a whole image.
- The first node's gather is kept under **Saved data**. Gathers, the residual and the record without the event go to SEG-Y, the image to CSV.
- A change of the nodes, shots, wavelet or medium discards the gathers. **Read the model again** is needed after a change of the model on display.

### Which physics matters

Shear waves, density, anisotropy, absorption and the free surface each make modelling slower. **Waves → Which physics matters** tells which of them the echo of your target needs.

![Change of the echo when one kind of physics is left out, and the shot with everything](v10/physics-rank.png)

- It shoots the model once with everything and once without each kind, on the same grid with the same time step. So every difference comes from the physics alone.
- The bars give the size of the difference in a window around the echo, with the shift in time and the change of strength. Below 10 % you can leave that kind out. Click a bar to see what it adds to the record.
- The window follows the curve of the echo in the middle column. Other waves that cross it, such as ground roll, count too.
- Anisotropy has a vertical axis. When the model has none, typical values of layered rock can stand in: epsilon .10 and delta .04 in soft rock, falling to zero at 4,500 m/s.
- Absorption comes from the rock, as in **What the rock above takes**. It is exact at the peak frequency and weaker far from it.
- Very slow shear waves need a very fine grid. Rock below **Slowest shear wave kept** is raised to that speed, so ground roll in soft soil comes out too fast.
- It works in two dimensions, so waves from beside the line are not in it.

In the assistant: *Which physics does the target need?*

### What the rock above takes

Lava, coal, salt and many thin beds send most of a wave back before it reaches the target. **Waves → What the rock above takes** shows how much is lost, where, and at which frequency.

![Loss down to every depth, against frequency, along the line and on the way down](v10/overburden.png)

- The map holds the loss of a wave that goes straight down to each point and comes back. Click a point to study it.
- Two thieves are kept apart: **echoes of beds**, with every multiple between them, and **absorption**, which turns the wave into heat.
- The shaded stretch in the last picture is where most is lost. The button under the settings takes the frequency that loses 6 dB less, if there is one, back to the model.
- Each value is the mean energy over the whole band of a Ricker wavelet with that peak. Absorption by rock uses the same quality factors as the shots.
- Not included: spreading of the wave, slanting paths, dipping beds and rough surfaces. Rough lava loses more than this.

Checks: one boundary passes 1 − R² of the energy, a single bed follows the exact formula of a plate, energy that does not pass comes back, and absorption alone follows Q, all to better than 0.1 %.

### Energy from beside the line

A 2D line hears in all directions. **Waves → Energy from beside the line** shows what a dome, reef, ridge, canyon or step beside the line leaves on it, and where a 2D migration puts that energy.

![A line over a dome that lies beside it, with and without the energy from the side](v10/beside-line.png)

- The window takes the strongest surfaces of the model, with their reflection coefficients and the speeds above them. A 3D model brings its own shape beside the line. Choose *Nothing* to see what that alone does.
- **Sections** shows the line as recorded, the ground below the line alone, the difference, and the migrated line. Dashed curves are what really lies below. The circle marks where the migration puts the strongest echo from beside.
- **Where it comes from**: click any moment of the section. The map shows the patch of ground that sent it, with its distance from the line and its depth.

![The patch of ground that sent the chosen moment](v10/beside-line-map.png)

- **How it is done.** Source and receiver are at one place. Every surface is summed in three dimensions, once as it is and once as if nothing changed beside the line. Speeds change with depth only. One surface does not hide another, and there are no multiples.

### Small quakes

**Waves › Small quakes** makes the small events around an injection, records them with your array, places them from their arrival times, and compares the result with the truth. Everything updates while you type.

![True events with the sensors on the left, and the events as they are found on the right](v10/small-quakes.png)

- **Cases.** Hydraulic fracturing, fracturing that wakes a fault, CO₂ storage over a year, and a geothermal stimulation. Each sets the size of the cloud, the magnitudes with their b-value, and the mechanism.
- **Arrays.** One or two listening wells, a fibre, a patch at the surface, shallow holes, or a well with surface sensors. Noise is the velocity of the ground without an event.
- **Placing them.** The velocity for the locating has its own error and can be the flat layers of a well log. Perforation shots at the stages calibrate it. The tab **One event** shows the record, the P and S times, and how well each place explains them.
- **Growth** shows the distance from the stage over time with the pressure front, and how many events lie above each magnitude.
- **What can be heard** maps the smallest magnitude that the array finds.

Travel times follow the bent rays of your model. Strength comes from the moment, the corner frequency of a circular crack, the radiation of the mechanism, geometrical spreading and Q. An event counts as found when the array hears six times its noise. In a single listening well the sensors tell the side from which waves arrive. Locating works in the plane of the section. **Full waves of this event** sets up the same slip in Borehole seismic.

### Shallow site survey

**Survey › Shallow site survey** looks at the first tens of metres below a shallow sea, before a wind turbine or platform is built there. It puts stones into the ground, sails lines over them, and tells which stones are found and what risk is left for a pile.

![Stones found and missed by single lines, and the section of one line](v10/site-survey.png)

- **Use the wind-site earth** builds a fitting earth: sand, clay, peat, till and chalk. Any detailed earth or layered model works too. Depths count from the seabed.
- **Stones.** How many per hectare, their sizes and their depths. Small stones are far more common than large ones (the number above a size falls with the power 2.5).
- **Lines.** Sparker, boomer, chirp, small air gun, or your own source: distance between lines and shots, frequency, channels, noise of a channel, and the texture of the ground, which hides small stones.
- **Map.** Green stones are found, red ones are missed. Click to move the pile. *Find a clear place nearby* moves it at most 50 m, away from the stones that were found.
- **One line.** The section of one line with the curves of its stones, also of stones beside the line. *Weaken the beds* lowers the gently dipping beds, so that the curves stand out. *Collapse the curves* brings each curve back to a point.
- **At the pile.** The ground around the pile, and what a cone pushed into the ground would meet: resistance and sleeve friction.
- **Which spacing?** Share of the stones found, by size, and the length to sail, against the distance between lines.
- **Save** the stones (CSV), the cone log (CSV) and the line (SEG-Y). The first sample of the SEG-Y file is later than zero; its text header gives the time.

How it works: source and receiver are at one place. Beds give their reflections at normal incidence. Each stone gives one curve from the mean velocity above it; below about a wavelength its echo falls with the square of its size. A stone counts as found when its echo, summed over the shots that hear it, is three times the noise and texture. Nobody picks the stones on the sections, so real results will differ. The risk assumes that stones lie anywhere with equal chance. The cone log follows simple rules by kind of ground, velocity and depth. **Do not use these numbers to design a foundation.**

### Near surface from first arrivals

**Waves › Near surface from first arrivals** puts a weathered zone on your model, shoots a line over it, and finds the velocity again from the first arrivals alone.

![True velocity, found velocity and the rays of the first arrivals](v10/near-surface.png)

- **Near surface.** Weathered land, a buried valley, thick dry sand, a frozen lens, a soft seabed with nodes, or the model as it is. Depths count from the ground or the seabed.
- **Times** shows all picks by offset, one shot, and the misfit by round. Picks carry an error, and a few are wrong, as in real data.
- **Delays** compares the vertical time through the ground with the truth. **On the image** shows what these delays do to the section, and what remains after correction.
- **Load picks** takes a text file with source x, receiver x and time in ms, so the same inversion works on your own line. Elevation is not used: correct the picks to a flat datum first.

The true times come from a finer grid than the inversion uses. The first model is a velocity that grows with depth and fits the picks best. Each round traces the rays and spreads the misfit along them, first smooth, later in more detail. Pale areas have no rays.

### Borehole seismic

VSP, fibre (DAS), crosswell and microseismic records from the 2D elastic wave equation, on any model with depth. The well can bend to horizontal. A fault that slips radiates its own moment tensor.

![Slip on a fault recorded by a fibre in a horizontal well](v10/borehole-seismic.png)


- Every cell has Vp, Vs, density and a **rock type**, from lithology and burial depth.
- Change structure, fault slip, sand, texture, water depth and fluids, or ask for **Another like this**.
- Choose a 2D line or a 3D volume, up to 1,921 columns or 241 × 181 traces.
- **Use and shoot** builds the earth, makes its image and records a wave-equation shot.

The properties follow general rock-physics trends. They are not measurements of a real field.

### Earth editor

Draw on any earth: a layered model, a detailed one, a regional line or an imported grid. The seismic below follows while you draw.

![Earth editor with a salt dome, a channel and a sill drawn into a delta](v10/earth-editor.png)

- **Brush** and **Outline** put in any of 21 rocks, with the velocity and density of its depth, or make the rock faster or slower.
- **Body** draws a salt dome, salt sheet, reef, channel, sand lens, fan, gas cloud, sill, lava flow or block.
- **Fill a bed** changes one connected bed, for example a sand to gas above a flat contact.
- **Push beds** bends the beds with the pointer and keeps them sharp.
- **Change** shows the difference in the seismic, including the time shift below. Every step can be undone.
- In 3D, the drawing reaches across the lines and closes at its ends.
- **Use this earth** makes it the model of the project, for sections, shots, migration and training data. Open the editor with **Earth → Earth editor**.

### Earth to image

One press takes an earth to its finished seismic: shots with the wave equation, field noise in every shot, prestack depth migration, and a figure for a paper or a talk. Choose one earth or all of them, and they run one after the other.

![Earth, shot, shot with noise, ideal section, image of clean shots and image of noisy shots](v10/earth-to-image.png)

- The figure has six panels with axes in km and seconds: the earth, a shot, the shot with noise, the ideal section, and the images of the clean and noisy shots. Save it as PNG or PDF, on white or for a dark slide.
- The table gives signal to noise in the shots and in the image, and how closely the image matches the ideal section. Save it as CSV.
- **Save the data of every run** writes a ZIP file with shots and images in SEG-Y, the figure and the settings.
- Open it with **Results → Earth to image**.

### Rocks as bodies in 3D

A detailed earth knows the rock of every cell, and the 3D view shows each rock as a body: salt, gas and oil sands, channels, reefs, hydrate, gas chimneys, basalt. They stand in the open corner in front of the sections, or alone. Each can be switched on and off.

![Salt sheets and a gas sand below them in the open corner of a 3D earth](v10/earth-bodies.png)

**Waves in the earth.** Run a 3D shot (**Waves → Wave equation**, *Use the whole model* covers the full area) and choose **Show in the 3D view**. The wavefield plays on the sections through the shot, between the rock bodies, with a time slider and *Record → Movie of the 3D waves*.

![A 3D shot passing through salt sheets, with the salt and a gas sand as bodies](v10/waves-in-earth.png)

The list also holds the **horizons**: the seabed and the top of every package of beds, calculated from the recipe itself and cut by its faults. Colour them by depth, thickness or amplitude, or choose **Amplitudes on a bed** to map the seismic along one or between two.

![Tilted fault blocks with a faulted horizon, chalk, dolomite and basement in the open corner](v10/earth-horizons.png)

The **Reservoir model** window works between these horizons: choose a package and the part of it that holds the reservoir, simulate rock types and porosity, set a gas, oil or CO₂ contact, and read volumes with P90, P50 and P10. **Put in the model** writes the rock into the earth for shots, migration and time-lapse.

![Gas in the crests of fault blocks of a delta, with its map and the change it makes in the seismic](v10/reservoir-on-earth.png)

**Output set** turns any of these earths into a benchmark in one file: angle stacks, AVO products, Vp, Vs, density, reflectivity, rock type, relative age and fault numbers as SEG-Y on the same samples, with exact horizons and a fault table as CSV, a reading script, and the recipe that makes the earth again.

![Rock type, relative age and fault numbers of the same section in the Output set window](v10/output-set-labels.png)

### Figures for papers

**Results → Figure for a paper** puts any earth property, section, shot, image, 4D change and the 3D view side by side, at the width of a journal column. Choose colours, grey, wiggles or both, zoom each panel, add arrows, labels and boxes, and put all sections on one amplitude scale. The caption is drafted from the settings. Files: PNG at up to 1200 dpi with its size inside, PDF, and SVG with editable text and lines. Every result has a **Figure** button that brings its panels here.

**Paper package** saves one zip with everything a reviewer needs: the figure, the numbers of every panel as NumPy files, a Python script that draws them again, the model file, a link that opens the model, a methods paragraph and the citation.

![Velocity, seismic, density and the 3D view of a delta as one figure](v10/figure.png)

Elastic runs over a detailed earth raise the slowest shear waves of soft mud to 600 m/s, or to 60 % of the median in soft ground, because they decide the grid of the whole run. **Slowest shear wave** in the wave windows sets another value, and 0 keeps the rocks as they are. **Earth to image** shoots acoustic or elastic lines, and its migration velocity can be wrong on purpose.

### Movies for a talk or a post

**Results › Movie for a talk or post** turns a model into a titled movie: the wave of a shot with the record that grows beside it, a sweep through a volume, the same earth from 5 Hz to high frequency, or a basin that fills. Choose a wide, square or tall picture, on white or in the colours of the screen, and save a video or a GIF.

![A shot travels through a buried platform while the receivers record it](v10/movie.png)

### Interactive page

**Results → Interactive page** puts sections into one HTML file that opens in any browser, also without the internet and without this program. Readers zoom, move, read values and rocks under the pointer, compare two panels side by side or with a swipe, and go through the lines of a volume. Mail it, put it on a site, or add it to a paper.

![An interactive page of a salt model with its rocks and a planned well](v10/interactive-page.png)

Choose what it holds: velocity, density, rocks, the seismic, and every result of the windows such as shots and images. Wells near the line are drawn. **Link that opens this model** lets readers open your model and change it, when its settings fit into a link. [See an example page](https://amham2018.github.io/SeisModel-Studio/docs/pages/salt-walls.html).

### Basin through time

**Earth › Basin through time** grows an earth instead of drawing one. A river brings sediment, the floor sinks and the sea rises and falls. Over 220 steps the model lays down clinoforms, cuts valleys at low sea level, sends sand to the deep basin and lets reefs keep up with the water. Play it as a movie, read the chart of time and distance (Wheeler diagram), see the coast on a map, and look at the seismic of the result. **Use as my earth** then opens it to every survey, wave method and noise in the program. **3D block** shows the basin in space: the land and its river, a clear sea, and the layers on two cut faces. Drag to turn it, pull **Cut** to look inside, and play it through time.

![A river builds a delta while the sea rises and falls](v10/delta-block.gif)

**Show: Seismic** turns the section and the faces of the block into the seismic of that moment, so you see how reflections form, bend and are cut while the basin fills. Movies show it too. This view is a convolution in depth; use the basin as your earth to shoot real waves through it.

![Seismic on the cut faces of a basin with moving salt](v10/seismic-through-time.png)

**Salt can flow below the basin.** It is a slow liquid that leaves the places with much load, so minibasins sink, walls and stocks rise between them, and basins that touch the floor turn into turtle folds. Nothing of this is drawn.

Seven starting points are ready, as a line or as a volume with a wandering river.

![A basin filled over five million years, with lines of equal age and the sea level](v10/basin-through-time.png)

Three of these basins, over a floor of tilted rift blocks, are also in the library of detailed earths: **Shelf grown through time**, **Reef platform buried by a delta** and **Minibasins grown on salt**. Training sets, scenarios, studies and links use them like every other earth, and their horizons are the sea floors of the past.

![A reef platform buried by a delta: velocity, seismic, well and 3D view](v10/buried-platform.png)

![Minibasins grown on salt as a volume, with its seismic and the salt in 3D](v10/grown-minibasins.png)

Sediment moves by diffusion, fast on land and slow in deep water, and its volume is kept. Salt creeps between the floor and its cover with the cube of its thickness, and the cover bends with a stiffness that grows with its thickness. Salt that reaches the surface wears away. Every column moves up and down only, so salt sheets that overhang are not part of this model, and neither are compaction and faults that cut the growing layers.

### Picture to earth

**Earth → Picture to earth** reads a drawing of a section or a photo of a cliff. Load it, drop it in the window or paste it. The picture stays on your computer.

1. Drag a box to use only a part.
2. The colours are grouped. Give each a rock. Thin things such as lines and letters are found by themselves and take the rock around them. Sky becomes the shale above the picture.
3. Click an area among the rocks to change only that one, for example to gas sand.
4. Set the width, the height, the depth of the picture's top and the depth of the sea. Velocity and density follow from the rock and its depth.
5. **Thin beds** adds beds that follow the top and base of each rock. **Light and dark as beds** turns the brightness of a photo into small changes of velocity. Brightness says nothing certain about a rock, so treat this as texture.

The section below is the reflectivity with a Ricker pulse, in depth. Use the earth in the main window for shots, images and noise, or go on in the Earth editor.

![A drawn section, its rocks and its seismic](v10/picture-to-earth.png)

### Find the oil

**File → Find the oil** draws a hidden basin from a number. It has grown, sunk, got warm and trapped its oil and gas by the same rules as **Basin through time**. You see its seismic at 22 Hz with noise.

- Point at the section to see depth and cost, and click to drill. You have five wells and $250 M.
- Sharper seismic, a fluid section (R<sub>P</sub> − 1.16 V<sub>S</sub>/V<sub>P</sub> R<sub>S</sub>) and a heat study cost money too.
- A pool pays once. The value assumes 3 km of width across the line, 35 % recovery and $10 a barrel, or $5 as gas. These numbers are a rule of the game, not an appraisal.
- **Show the answer** draws the rocks, the oil and gas, and the best wells. **Take this basin as my earth** hands it to the main window for shots and images.
- A link with `?find=` and the number opens the same basin.

![A finished game](v10/find-the-oil.png)

### Equation engine

**Waves → Equation engine** shoots your earth with a wave equation that you write yourself. Take one of 49 from the **Library**, or type your own:

    p.tt = vp^2 * (dx(dx(p)) + dz(dz(p)) + source)

`p.tt` is the second change with time, `dx` and `dz` are changes along the line and with depth, `source` is the wavelet at the shot, and `vp`, `vs`, `rho`, `epsilon`, `delta`, `dip`, `x` and `z` come from your earth. A line such as `delta = 0.1` gives a value of your own. `record = …` chooses what the receivers and the movie show. **Words you can use** lists the rest.

The library holds:

| Group | Equations |
|---|---|
| Pressure | constant and changing density, transmission only, fluid as motion, two opposite shots, flowing water, waves that leave the plane |
| Shale and tilted rock, P waves | elliptical, five forms of VTI, TTI with a fixed lean and along the beds |
| Solid rock | elastic, pressure record, P only, S only, VTI, TTI, upright fractures, thin layers, any stiffness |
| S waves across the line | SH, Love waves, SH in shale, splitting with three motions |
| Other sources | vertical and horizontal push, slip on a flat or leaning fault, opening crack |
| Loss | drag, thick fluid, Q, Q over a wide band, Q in one zone, elastic Q, sticky rock |
| Porous rock | Biot with and without drag |
| Studies in one shot | single and double scattering, reflections without the direct wave, density alone, 4D, what anisotropy or loss changes |

Every card shows the wavefronts, the source in the literature, and how the equation was checked. **Keep as mine** puts your own equations into the library of this browser. **Open** reads a text file, and **Copy link** makes a link that opens the app with your equations.

**Space** chooses a line or a box. In **3D** the equations also need `dy`, the change across the line:

    p.tt = vp^2 * (dx(dx(p)) + dy(dy(p)) + dz(dz(p)) + source)

The library has 11 equations for volumes: acoustic, density, shale, loss, single scattering, elastic with an explosion or a push along any direction, elastic shale and upright fractures. The box stands around the shot, with a carpet of receivers. It starts with a size that a processor shoots in about a minute. With a graphics card you can take a larger box or a higher frequency. **Wave** shows three cuts through the box. Drag to turn them. **Record** shows one line of receivers, and the slider takes you across the lines. The whole record is in *Saved data* and in the 3D view. A 2D model goes on unchanged across the line, so the waves spread in three directions through the same beds.

In even rock the 3D waves agree with the exact wave of a point source within 0.3 % at 9 grid cells for the slowest wave at the peak frequency, and with the exact reflection of a free surface within 0.1 %.

**Runs on** chooses the graphics card or the processor. Your equations are turned into a program for either one. Automatic takes the graphics card when the browser gives access to a real one. If the card cannot do a shot, the processor makes it and the app says so.

### Kept data, on disk

Every model and every run is kept by itself, as files on the disk of your computer and not in memory. The list stands in two places: in the **Project** tree on the left of the main window under **Saved data**, and in the 3D view under **Objects → Kept data**. Both have the same folders: earths, seismic of the model, shots, 3D shots, equation shots, prestack line, processed seismic, inversion, reservoir and field survey.

- In the Project tree a click on a name shows it in the seismic panel. A tick puts it into the 3D view, and **×** deletes it after a question.

- Tick any number of them. Each one stands in the 3D view as a section, one behind the other. **Spread** sets the distance, and at zero they stand in place. A 3D volume has a slider for its line.
- **View** opens one flat in the seismic panel, **×** deletes it, and **Delete all** empties a folder. Both ask first.
- A model is kept when it has rested for three seconds. A run keeps the panels that it shows at its end.
- Only the sections on view are read into memory. The space is at most 20 GB, or 60 % of what the browser allows. When it is full, nothing is deleted: new data is no longer kept, and the list says so.
- The files belong to this browser on this computer. Clearing the site data deletes them, so save what matters as SEG-Y or as a project. A private window, or a page opened as a file, keeps them only until it closes.
- **Keep new data** turns it off.

Calculations still need memory for the model they work on.

### Errors that mend themselves

When an error appears, a window says what is wrong and asks **Shall the program fix it?** It names the setting and the new value, and where there is a choice it lists up to three ways. **Yes, fix it** makes the change and calculates again. **No** leaves everything as it is. **Undo** takes the fix back.

- For the model, each fix has been tried on the settings before it is offered, with the same checks as a calculation.
- In the tool windows the fix is made and the same button is pressed again. If the error stays, the old values return and the window says so.
- Some errors have no automatic fix, such as a damaged file. The window then says that.

**Preferences → Error popups** turns the question off.

### Say what to do

**Find a tool** (Ctrl K) also takes a request in plain English:

- *Salt model in 200 m of water, 20 Hz and 10 % noise, then shoot at 5 km with elastic waves at 6 Hz*
- *Compare acoustic with elastic in the delta and the shelf at 3 Hz with 4 shots*
- *Seabed stiffness 400, 800, 1200 m/s with acoustic at 3 Hz*
- *What is the velocity at 3 km, 1200 m deep?*
- *Undo*, *save*, *export the seismic as SEG-Y*, *open the spectrum*

The steps appear first. **Run** or Enter does them, one after the other. A small panel shows the progress, with **Stop**, and afterwards **Undo all**. Words the program does not know are named, and Enter then does nothing.

It knows the ready earths, water depth, length, frequency, noise, the method, any setting by its name with a number, shots, the inversion studies and every tool of the menus. It is a list of rules and not a language model: it works without a network, sends nothing, and the same words always give the same steps. It reads English only and does not understand "not", "if" or "but".

### The assistant

**Assistant**, beside Generate, or Ctrl J opens a conversation next to the model. It works without the internet.

- **Do the work.** Write what you want, such as *salt model in 200 m of water, 20 Hz and 10 % noise*. The steps show as they run, and **Undo all** takes them back.
- **Explain the data.** Right-click a section and choose **Explain this point**. You get the rock, the bed and its thickness, the nearest reflector and its strength, whether the bed is thick enough to be seen, and whether an echo of the sea bed arrives at the same time. *What about 2000 m?* then goes on from there.
- **Review.** *Review my model* lists what keeps the model from looking like a real survey: thin beds, trace distance, missing noise, multiples, ghosts, diffractions and absorption. Each remedy is a button, and **Do all** takes every one.
- **Can I see it?** *Can I see a 20 m gas sand 1800 m deep?*, *How thin can an oil sand be?*, *What frequency do I need to see a 10 m coal seam?* The assistant puts the body into a copy of your earth, compares the traces with and without it at your frequency and noise, and answers with a picture and a table. For oil, gas and salt below the sea it also says whether an electrical survey would find it. Your model stays as it is until you press **Put it in my model**.
- **What if?** *What if the oil sand was brine sand?*, *What if I used 40 Hz?*, *What if there was no salt?* The assistant makes the change, draws the seismic before, after and the difference on one scale, says how much changes and where, and puts your model back. **Make this change** keeps it.
- **Plan a well.** *Where should I drill?* finds the thickest oil or gas on the line and plans a well to it. *Plan a horizontal well at 4 km to 2500 m* goes where you say.
- **Answer questions.** Words of the trade are explained with the numbers of your own model. Other answers are passages of this manual, with their place. When the manual does not hold an answer, it says so.
- **Explain a window.** The **?** in the title of a window tells what it is for.
- **What next?** looks at what is already there and offers the next steps. *Yes* takes the first one.

- **Record it another way.** *Record the line with two boats at once*, *record with vibrators in slip-sweep*, *can a surface array hear magnitude -1?*, *locate small quakes with a fibre*, *find the near surface from first arrivals*, *find a buried valley*. The assistant sets up the window, runs it, and answers with the numbers and a picture. *Then* joins orders: *Build a salt basin, then record it with two boats*.
- **More and less.** *Make the water deeper*, *double the frequency*, *reduce the noise by 5 %*, *increase the frequency to 40 Hz*. The answer names the value before and now. *Show me a shot over the salt* shoots where that rock is thickest.

- **Solve equations and pass results on.** *Solve the elastic equations in 3D at 4 Hz*, *solve the Born equation*, *send this to the neural networks*, *send the section to spectrum*.

Where the model keeps a rock for every cell, the assistant names it. In other models the name is a guess from velocity and density.

**Writing mistakes.** A word that the program does not know is read as the nearest one that it knows, and the answer says which: *I read “frequancy” as “frequency”.*

#### The language model of SeisModel

The assistant has a small language model of its own. It was trained from nothing on sentences about this program, and it knows nothing else. It turns free wording into steps: *put some oil in there, 40 m thick, 2.2 km down around kilometre 6*. It reads English, French, Spanish and German, answers at once, and sends nothing.

- It lists the steps and asks **Do you mean this?** Press **Run**, or type *yes*. Nothing changes before that.
- It cannot invent a number. Every number in a step comes from your sentence.
- When it is not sure, it says so. Say it in other words, or name the tool, the earth or the setting.
- Questions are answered from the manual, as before.

#### The large language model

**Language model → Large** uses Qwen3 1.7B, a free model with the Apache 2.0 license. It knows many more languages and wordings, and on a graphics card it also answers questions in its own words. It is a file of 1.1 GB and takes about 2 GB of memory while it runs.

1. Press **Download the model**. This is needed once.
2. Press **Choose the downloaded file**. The program keeps a copy and works without the internet from then on.

With the Windows program you can also put the file *Qwen3-1.7B-Q4_K_M.gguf* beside the program, or into a folder *assistant* beside it. Without a graphics card the first start takes a minute or more. It can be wrong, so read the steps before you run them.

#### With another language model

Connect a language model that runs in its own program, and the assistant works through longer tasks by itself. It is as good as the model that you connect.

1. Install [Ollama](https://ollama.com) or [LM Studio](https://lmstudio.ai) and start it.
2. Press **Language model** in the assistant, choose **Another one, by address**, then **Find one on this computer**.
3. If Ollama has no model yet, choose one under **Get a model with Ollama** and press **Download it**. Small ones run on most computers and make more mistakes.

Any other server with the same chat interface works too: type its address, the name of the model and the key.

While it works, each step is shown. It can read the model and the rock at any place, search this manual, find and change settings, give the orders that you can give, try a change in a copy, test whether a thin body can be seen, look at the seismic or the earth (if the model understands pictures), read the window in front, and calculate.

- **Changes need your word.** The steps are listed with **Run** and **No**. Typing *yes* runs them. Anything else is passed on as your objection: *no, not above 30 Hz*.
- **Work on its own** leaves these questions out. Saving, exporting, undoing and long studies still ask.
- **Stop** ends it at any time. Changes that were made can be undone.
- A single clear order, such as *Peak frequency 30 Hz*, runs at once and does not need the model.
- A model that cannot use tools answers in words and lists its orders for you to run.

It can be wrong, so check what matters. With a program on your own computer nothing leaves it. With another address, your questions, a summary of the model and the results of its tools are sent there, and the panel says so. Pictures of the main window go to another computer only when you tick **May look at the pictures**. Files of seismic data are never sent, and the key is forgotten when the page closes. In a browser, Ollama accepts the page only when OLLAMA_ORIGINS names its address, and the panel shows the right value. The Windows program does not need this.

### Change the earth in words

Tell the assistant or the search field (Ctrl K) what to put into the earth:

- *Put a salt dome 2 km wide at 6 km*
- *Add a gas sand 60 m thick at 4 km, 1800 m deep*
- *Add a sand channel 500 m wide on the left*, *Add a coal seam 5 m thick at a depth of 900 m*
- *Replace the salt with shale*, *Turn the gas sand into oil sand*, *Make the shale 5 % faster*

It knows salt domes and canopies, gas, oil and CO₂ sands, channels, reefs, sills, dykes, coal, hydrates, slumps, gas clouds, caverns, granites, ore bodies, and a layer or a lens of any rock of the program. Size, place, depth and dip may be left out. The place is along the line, and in a 3D model the body lies on the chosen inline. Water is never overwritten. Every rock takes the velocity and density it has at its depth.

A layered model becomes a grid with the first change, and the seismic follows at once. Undo brings the old model back. The same sentences work in **Automate**: *Add a gas sand {10, 25, 50, 100} m thick, 1500 m deep* shows how thin a sand may be.

### Notes on the sections

Press **N**, or choose the note in the toolbar, and drag on the seismic or the earth. There are arrows, boxes, circles, lines and words, in six colours. Type the words and press Enter. Drag a note to move it, or its end to turn it. Notes hold on to the ground when you zoom, and they are saved with the project.

### Slides

**File → Report → Save slides** writes the same contents as the PDF as a PowerPoint file: a title, and a slide for each table and figure with its text. Text and tables can be changed in PowerPoint, Keynote, Google Slides and Impress.

### Project map

**Results → Project map** shows how everything hangs together: data, earth, survey, waves, results and what you can make of them. Each card tells what it holds and whether it is ready, not made yet, or older than the model. Point at a card to see what it is made from and what is made from it. Click it to open its window.

After a change of the model, **Update** on a card runs it again with the settings in its window. **Update everything** does all that are out of date, one after the other. *Volumes and risk* and *Earth to decision* need your choice of a target, so open them yourself.

### History of the model

**View → History**, or the clock beside Undo and Redo, lists every state of the model since the project was opened, up to 50. Each one has the name of its change and a small picture of the seismic. Click a state to go there. States after it stay in the list until you change something.

Earths that were changed in words, drawn or built from a section are part of it. The 30 newest of them are kept on the disk of this computer, so a draft opens again the next day without a file.

### Your own functions

**Results → Your own functions** runs a few lines of JavaScript on the seismic or on the earth and shows before, after and the difference while you type. Start from an example: automatic gain, envelope, likeness of neighbours, a sharper wavelet, a mix along the beds, a checkerboard for tests of inversion, water trapped in mud, or small random changes.

![A function on a section: code, settings, before and after](v10/own-functions.png)

- `function trace(a, i)` gets one trace and returns as many samples. `function section(s)` gets the whole section. `function cell(c)` changes the rock of a cell: `c.vp`, `c.vs`, `c.rho`, `c.rock`, with `c.x`, `c.z`, `c.below` the sea bed and `c.water` to read.
- `nx`, `ns`, `step` and `unit` are known inside, and `make()`, `at(s, i, j)`, `mean(a, half)`, `hilbert(a)`, `spectrum(a)` and `noise(x, z)` help.
- A comment such as `// Window (ms): width = 400 (20 to 5000)` becomes a field of the window.
- **Applied to** takes a line of the model, a real section, or the result on view. **To main window** keeps the result with the saved data. For the earth, **Use as my model** puts the new rock into the model, over all its lines. Undo brings the old one back.
- **Keep it** stores the function in this browser. **Save as a file** and **Open a file** share it. A function from a file waits until you press **Run**.

A function runs apart from the page, without the internet and without your project, and is stopped after 30 seconds. The assistant knows them by name: *apply automatic gain*.

### Gallery of saved data

**Results → Saved data**, or a click on *Saved data* in the project tree, shows a picture of every earth, shot, image and inversion the program has kept. Find them by a word, a folder or their earth.

- **One picture:** a double click opens it in the main window. **Bring back its model** restores the settings that made it. **Save as SEG-Y** writes the section, or the middle line of a volume.
- **Two to six pictures:** the **Compare** page draws them side by side with one colour scale, as the difference from the first, or as strips of the first and the second in turn. NRMS below the pictures tells how different they are: 0 % is the same, 200 % is the opposite.
- **Show in 3D** puts all chosen results into the 3D view.

### Send a result to another tool

Right-click the seismic and choose **Send this section to…**, or use **Send to…** in the gallery of saved data. Nothing has to be exported and loaded again.

- **A seismic section** goes to the neural networks, to *Section to earth*, to the real sections (horizons, well tie, comparison with the synthetic), to the spectrum, or into a figure. It is kept as a section of the project, once.
- **A velocity**, for example from an inversion, becomes the model. Make seismic from it, shoot waves through it, or open it in the earth editor. Density follows Gardner's rule, and the S velocity the rule of the earth editor.

### Automate

**Waves → Automate** runs the same steps many times and puts the answers side by side.

- Write one step in each line, as you would say it to the assistant: *Build salt*, *Peak frequency 20 Hz*, *Shoot at 4 km with elastic waves at 5 Hz*. Any other setting is its name, an equals sign and its value: *Absorption Q (0 = off) = 80*.
- Values in braces repeat the script: *{10, 20, 40} Hz*, *{10 to 50 by 10} Hz*, *Build {salt, delta, rift}*. Two braces make every combination, up to 60 runs. The line under the script counts them, or says what it does not understand.
- **Record what I change** closes the window. Change settings in the main window, open Automate again, and the changes are steps.
- **Pictures** shows the seismic, the earth or the shot record of every run, at the same strength. **Show large** puts one into the main window. **Bring this model back** makes its settings the open model.
- **Chart** and **Table** compare reflections per trace, mean strength, main frequency, the difference from the first run (NRMS) and the time. **Save table** writes a CSV file. Reports get the pictures and the table.

Your own model comes back when the runs end. Six scripts are ready to start with, and your own are kept on this computer. In a depth section the main frequency is given as the length of a cycle in metres. Noise counts as reflections too, so compare that number only at the same noise. An earth from your own file cannot be exchanged by a script, but its settings can.

The assistant starts it as well: *Try 10, 20 and 40 Hz*.

### Neural networks

**Results → Neural networks** runs and trains small networks on this computer. Nothing is sent anywhere.

Three are ready. They learned from the detailed earths of this program, with every kind of geology, wavelet and noise:

- **Remove noise** takes random, linear and patchy noise away.
- **Find salt** marks the salt and says how sure it is at every point. Salt is larger than what a network sees at once, so this one looks at the loudness in blocks of 2 traces by 8 samples. In the check of its training it overlaps the true salt by 79 %. On 120 other synthetic sections that it has never seen, from 27 ready earths, the overlap is 60 % where salt fills more than a twentieth of the section, and 54 % over all 120. It misses small bodies, and it marked rock in 14 of the 29 sections without salt. Hard basement, thrusts and crater floors are the most common mistakes. Look at the result before you use it.

![Salt walls found by the network on a model with known salt](v10/network-salt.png)

- **Relative impedance** turns reflections into soft and hard beds.

**Use.** Choose the line of your model, a real section of the project, or the section on view in the main window, and press **Use the network**. For a model the program knows the truth, so it marks the network: choose *The true answer of the model* as the third picture. The network expects 9 to 20 samples in one wave cycle. Other sections are measured and resampled for it, and the answer comes back on your samples. **Show in the main window** sends the answer to Results. **All lines** runs every line of a 3D model. Lines and volumes are kept in the project tree under **Saved data → Networks**, and a tick shows them in 3D. **Build an earth from it** opens Section to earth.

**Mark and teach** makes a network for your own target. It starts from a ready network, so a few marks and a minute or two are enough for a first try.

1. Choose the section: a line of your model, a real section, or the result on view.
2. Draw over what you look for, then choose *This is not it* and draw over other places. Marks on several sections count together.
3. Or choose **A rock of my model**. A detailed earth knows its rock at every sample, so sand, salt, coal or any other rock on it is marked on as many lines as you like.
4. Press **Teach the network**. One block of traces in five is held back, and the window tells how many of those marks the network gets right. Half right is guessing.

The network is kept under **My networks**. It runs on other sections and on all lines, and it is saved like the others, also as ONNX for interpretation programs. The held-back marks lie near the others, so expect less on another survey. What the seismic does not show cannot be learned: two rocks with the same impedance look the same.

**Train on many earths.** Choose the task, where to start, the geology, and the range of frequency and noise. **Fit to my model** takes them from the open model. Every step builds new earths, shoots them by convolution, adds noise and compares the answer with the truth. The curve shows the result on earths the network never learns from, and the best step is kept. A few hundred steps from a ready network take some minutes and make it better on your kind of geology.

Salt networks trained before version 15.86 still run, but new training starts from the new ready network.

**Save as ONNX** writes a standard file for Python and for interpretation programs that run ONNX networks. Divide the seismic by its RMS first, and use numbers of traces and samples that are multiples of 8. The salt network takes blocks instead, and the file says how to make them. **Save network** keeps it for this program.

The networks know convolution with noise. They have not seen migration noise, multiples or field data, so check them on real sections by eye and train them for your case. A mark on synthetic data is not a promise for field data.

The network is a U-Net with three levels and about 105,000 weights, trained with Adam. The gradients of every layer are compared with numerical ones in `tests/net.mjs`.

### Section to earth

**Interpret → Section to earth** turns a section into a model. The section may be a real line of the project, the line of your model or a result in the main window.

1. The networks of the program look for soft and hard beds and for salt.
2. The first strong reflection becomes the sea floor. Switch this off on land.
3. You give the trend, because a section alone cannot tell it: two numbers, a table of depth and velocity, the logs of your wells, or your present model.
4. The beds are changed a little, trace by trace, until the synthetic of the earth fits the section. The window tells how well they agree.
5. The rocks get names: the softest or the hardest beds are sand, the hardest few are limestone, and the rest is shale. You set the shares. This is a guess from soft and hard beds and not a reading of the rock.

**Use and find the best target** goes on with [Earth to decision](#earth-to-decision): traps, volumes, seismic, survey and well on your own line.

![Rocks of an earth that was made from a section](v10/section-to-earth-rocks.png)

**Use as my model** loads the earth, with S velocity and density, and sets the frequency of the section. Then shoot real waves through it, edit it, or compare its synthetic with the real line. For a section of your own model the window also tells how far the new velocity is from the true one.

Density follows velocity (0.31 V^0.25), S velocity follows the mudrock line, and waves go straight down. So the result is a starting model and not an inversion for rock properties. Depths depend on your trend.

### Open any file

Drop a file anywhere on the program, or use **File → Open any file**. The program looks at the content and takes it to the right tool: projects, SEG-Y sections, volumes and grids, NumPy grids, LAS wells, pictures, horizons, faults, land surfaces, wavelets, equations, networks and training recipes. When a file can be several things, it asks. The installed program also opens `.seismodel`, `.sgy`, `.segy` and `.las` files with a double click, where the browser supports it.

### Inversion with your equations

**Waves → Study → Inversion with your equations** searches for the rock with any equations of the engine that do not use `smooth()`. It finds P velocity, S velocity, density, epsilon, delta or dip, one or two at a time.

1. **Search with** takes the physics of the search, also your own text.
2. **Records made with** takes the physics of the earth. With other equations than the search you see what the missing physics costs. A wavelet is then fitted for every shot, and receivers within six cells of the shot do not count.
3. **What to find** lists the properties these equations hold.
4. **Run** goes from the lowest band to the highest. The start is your earth without its detail.

**Waves** and **Rock** choose the search in two steps: acoustic or elastic, and isotropic, VTI (flat shale) or TTI (shale tilted with the beds). Those equations read epsilon, delta and dip from your earth. When it has none, **Anisotropy of the earth** gives it a typical shale for this study only: epsilon 0.2 and delta 0.1, in every second layer, by rock in a detailed earth, or in the velocities of shale in another grid.

**What to find** takes one, two or three properties together. **Everything else** says whether the other properties are known exactly or only smoothed like the start, which is nearer to real work.

**Records** shows one shot three times on one scale: observed, modelled and the difference, with the part that stays unexplained. Observed shots are simulated in your true earth, no field data is read. **Modelled with** takes the start or the rock now, and **In turns** puts strips of both side by side, so that broken events show a wrong velocity. Click a receiver to lay its two traces over each other, with the time shift between them. **Save the records** makes one picture for a paper. When the two physics differ, the modelled shot includes the wavelet that was fitted. The start is that of the last band.

**Details** lists the engine, the grid, the wavelet and the way of the search.

**Rock** shows the true, the first and the recovered rock, **Fit** what the records and the rock still miss. Choose equations that record the same quantity, such as *Acoustic, changing density* and *Elastic, pressure record*. The records can fit better while the rock becomes worse. The app says so.

**Compare parameters** keeps the physics and searches first for the P velocity alone, then together with density, S velocity or anisotropy. Everything that is not searched stays smoothed, so you see how much of its error leaks into the P velocity.

**Compare physics** searches the same records with every physics that is ticked under *Compare physics*, and lists how wrong the velocity is and how much of the records stays unexplained. All searches look for the P velocity, start from the same smooth rock on the same grid and fit a wavelet for every shot. The other properties are given exactly, which helps the richer physics. Tick several under *In these earths* to repeat the comparison in ready-made earths, each cut from the middle of its line. Your own model stays as it is. S velocities below *Slowest S velocity* are raised to it, because very slow S waves need a very fine grid. This makes the elastic effects weaker, so say so when you use the numbers.

**Save the numbers** writes the table, and the project report can hold it with the pictures.

**Seabed stiffness** repeats the comparison in your own earth with different S velocities in the top of the rock. The curve shows from which stiffness on simpler physics makes the rock worse than the start.

Water and the ground above the shots stay fixed. The search is in 2D and runs on the processor.

### S velocity of the rock

Layers without an S velocity of their own, and imported grids with P velocity only, get one from the rule under **Conversion & imaging → S velocity**:

- **From the rock, slow in soft beds** follows the mudrock line, Vs = 0.862 Vp − 1172 m/s (Castagna and others, 1985). It gives at least 250 m/s, and never more than Vp / 1.7. New models use it.
- **One Vp/Vs ratio** divides the P velocity by the ratio you set. Projects and links made before version 15.69 keep it, so their results stay the same.

Elastic waves in 2D and 3D, the Equation engine and the inversion raise S velocities below 600 m/s, in 3D 800 m/s, to save time. Each has a field for that limit.

Equations for S waves need a shot in rock. When it stands in water, the app moves it to just below the seabed and says so.

The engine places every quantity on a staggered grid, sets the time step from the equations, adds absorbing edges, and writes machine code for your browser. It refuses equations that are not linear or that grow without limit, and says why.

- **Wave** is the movie, **Record** the shot. **Keep to compare** holds a record: change the equations, shoot again, and the difference appears. Both records are brought to one size first. Compare like with like: to hold an elastic record against a pressure, write `record = -(sxx + szz)/2`.
- **Speeds** draws the wavefronts that the equations give in the rock at one depth. Click higher or lower in the left picture for another depth.
- **Code** shows what the engine wrote. Save the code, the equations, or the record.

Limits: 2D, up to nine waves and memories, and four million cells. A zero wave at the top is the sea surface for a pressure. For a displacement it is a rigid lid, so use the absorbing top there. The comparison with Devito is in [VALIDATION.md](../VALIDATION.md).

### Full-waveform inversion

**Waves → Full-waveform inversion** asks what a survey could learn about your earth. It shoots the earth, starts from a wrong velocity, and changes that velocity until its records match, from low to high frequency. You see the result after every step.

- **Where it starts**: the true velocity smoothed, a velocity that grows with depth, or the mean of every depth. Make it too fast or too slow on purpose.
- **Records**: the number of shots, the largest offset, the lowest and the highest band, and noise. Without low frequencies the search can follow the wrong wiggle. The window counts how many arrivals start about half a cycle away or more.
- **What is still wrong**, **Fit and error** and **Records** show where the velocity stays wrong, how the misfit falls, and what the records still hold.
- **Records** also compares observed, modelled and difference of the middle shot. **Details** lists the engine and the grid.
- This inversion is acoustic and isotropic with constant density. **Anisotropic or elastic** opens the other one, for VTI, TTI, elastic waves and several properties at once.
- **Images** shoots the earth again at a higher frequency and migrates the shots with the starting, the recovered and the true velocity. It says how much each image agrees with that of the true velocity.
- **Movie** plays the steps one after another, to save as a video or a GIF.
- **Take the result as my earth** opens the recovered velocity as a grid, for images or shots.

The link `online.html?view=inversion` opens the program and starts the inversion by itself, for a post or a class. **File → Guided work → Test an inversion** leads through all steps.

The waves are 2D and acoustic with constant density. The gradient comes from running the wave equation backwards, and the steps are of a quasi-Newton search. The same wave equation makes and reads the records, and the water is known, so this is the best case. Air and very slow loose ground at the top are filled with the rock below. Real data are harder. Twice the highest frequency takes about eight times as long.

![An earth, a smooth start, the recovered velocity and one profile](v10/inversion.png)

![The same shots migrated with the starting, the recovered and the true velocity](v10/inversion-images.png)

### Fractures and azimuth

**Waves → Fractures and azimuth** shows what vertical fractures in a bed do to the seismic, in every direction.

- Choose the rocks and their depth, or take them from your earth. Set the crack density, the direction, what fills the cracks, and a second set if you like.
- **Gather by azimuth**: the top and the base of the fractured bed at three angles, all around. The base comes later across the fractures.
- **All directions**: the change of the top with azimuth, and the delay of the base.
- **Can a survey read it?** 400 surveys with other noise read the direction from amplitudes and from times. Amplitudes alone cannot tell along from across.
- **Speeds**: P and both shear waves from vertical to horizontal, and the split of the shear waves.

The reflection is exact for plane waves between rocks with flat beds and vertical fractures (Schoenberg and Protázio, 1992). The fractures are planes of weakness (Schoenberg and Sayers, 1995) with the weaknesses of penny-shaped cracks (Hudson, 1981). Without fractures it equals the exact isotropic solution to nine digits, and for weak fractures it goes over into Rüger's (1997) approximation. Losses on the way through the top are left out, and past a critical angle no value is given. The angle is the phase angle in the rock above.

![A gather by azimuth, and the directions that 400 surveys would read](v10/fractures.png)

### Gravity and magnetics

**Waves › Gravity and magnetics** calculates what a gravity meter, a gradiometer and a magnetometer would read over the same earth: free air or Bouguer gravity, its vertical gradient, and the anomaly of the total magnetic field for any inclination. Curves stand above the density section, and a volume gives maps. Take one rock out, such as salt or basalt, to see its share. Every rock has a susceptibility that you can change.

![Gravity and magnetic curves over salt walls, with and without the salt](v10/gravity-magnetics.png)

### Electrical surveys

**Waves › Electrical surveys** gives the same earth a resistivity and calculates what two electrical methods would read along the line. Oil, gas, salt and CO₂ resist current, so they show here even where the seismic is unsure.

- **Resistivity.** Follows the pores of each rock, the salt and warmth of the water in them, and the oil or gas beside it, after Archie. Salt, basalt and other tight rocks have a value of their own. **Rocks** lets you set any of them.
- **Magnetotellurics.** The natural field at frequencies from 0.0001 to 1000 Hz, in 2D, for current across the line (TE) and along it (TM). Apparent resistivity and phase, as sections over frequency and as curves at one place.
- **Source on the sea bed.** A source towed above the bed and receivers on it, up to 25 km apart. The earth under each place counts as flat beds, so a narrow body looks wider and stronger than in a real survey. Needs 50 m of water.
- **The earth without.** Takes one rock out and compares. Oil, gas and CO₂ give way to brine in the same sand, other rocks to shale. The note says by how much the readings change and whether a survey could find it.

Click a section to move the place on show. **Save this sounding** writes an EDI file, which programs for magnetotellurics read.

Checked against exact answers: flat beds in both modes within 0.5 % and 0.3°, and a source on uniform rock under air within 2 %.

### Kind of data

**Noise › Kind of data** gives a section the character of a real survey in one step: modern broadband marine, a marine line of the 1980s, shallow water, deep water below salt, ocean-bottom nodes, desert land, a mountain front, a sparker site survey, or old surveys merged. Each picture in the list is your own model. The window measures every effect on the model first, so noise and multiples come out as a share of its signal, and frequencies and tow depths follow the scale of the earth. Every setting stays open for editing in the Waves and Noise stages. **Results › Training data** can give every model a random kind of survey, so that a network does not learn one wavelet and one noise.

![Your model as ten kinds of survey, with the clean section beside a marine line of the 1980s](v10/kind-of-data.png)

### Like my data

**Noise › Like my data** gives your model the character of a real section. Read a stacked or migrated SEG-Y line in time, press *Measure and match*, then *Use for my model*. The button *Give the model this character* in **Real sections** opens the same window.

![A model given the wavelet, attenuation, noise and trace changes of another line](v10/like-my-data.png)

Signal is what two neighbouring traces share after the best small shift, and the rest is noise. The window measures both spectra, the loss of high frequencies with time as Q, and the gains and shifts that neighbours do not share. It measures the model in the same way and corrects wavelet, Q, noise and trace changes over seven rounds, so the geology of the model is taken into account. The table shows your data, the model before and after, and every setting. Turn off what you do not want to take.

*Make training data like this* gives every training model that character, with noise, Q and trace changes varied by about a third and a phase within 15° of zero.

Limits: multiples and migration noise shared by neighbours count as signal. Steep dips and coarse trace spacing count partly as noise. Processing that balances the spectrum with time hides the loss. The phase cannot be measured without a well, so the wavelet is zero phase.

### Noise in the shots

Noise is added to every shot and then goes through the migration of the line, as it does in the field. The clean result, the noisy result and the noise alone stand side by side.

![A clean shot, the same shot with noise from another vessel, swell and the ship, and the noise alone, with their frequency and dip](v10/noise-shots.png)

- **Layers** at sea: swell, another survey vessel, cable jerk, depth controllers, own vessel, guided waves of shallow water, mud roll, what is left from the shot before, echoes from objects, a drillship, cable strum, whale calls and cracking sea ice. On land: ground roll, scattered ground roll, air wave, power line, machine on the line, wind, traffic, rain and ringing receivers. In fibre: a shaken box and fading light. Everywhere: background, overlapping shots, bursts, drifting clocks, a wandering zero line, clipping by the recorder, wind turbines, a distant earthquake, weak or dead channels, and noise made from the content of a real section.
- Levels are in dB against the reflections. Ready conditions run from a calm sea to an oil field, with shallow water, a soft seabed, a drillship, whales, a city, a storm, a wind farm, a fibre in a trench, sea ice and old land instruments.
- **Cracking sea ice** sends bending waves whose speed grows with the root of the frequency, so each crack is a falling whistle. **Drifting clocks** and **clipping** act last, on signal and noise together.

![Left: cracking ice under five reflections. Right: an old land recorder](v10/noise-ice.png)

- Guided waves follow the modes of a water layer over a hard bed: each mode needs a lowest frequency, so very shallow water carries no low tones. Echoes, thrusters, whales and turbines arrive with the curve of their distance. The strengths are typical values, not measurements.
- Or tell the assistant: *Put the noise of a wind farm in the shots*, *Add whale calls to the shots*.

![A shot on a fibre in a trench: the shaken box shows on all channels at once, fading light on single ones, with ground roll and traffic](v10/noise-fibre.png)
- **Image with this noise** adds it to all shots of a prestack line and migrates them. **Use the noisy shots** passes them to AVO, velocity analysis and SEG-Y.

![Clean image, image with noise, and the noise left in the image](v10/noise-image.png)

### Start, click, connect

**New model** (in **File**) starts from what you want to study: a reservoir rock, a trap, or a change with time such as CO₂ storage. The pictures show the real geology of each choice. Undo brings the previous model back.

![New model window with the geology of every choice](v10/new-model.png)

**What is here**: click the earth model, or right-click any section. A card gives the rock, the event that made it, its velocities, density and porosity, and whether the bed is thick enough to resolve. The same point is marked on the seismic, the model and the log, in depth and in time. From the card you can:

- open the event or layer that made the rock,
- add a fault, salt dome, river sands, dunes or other geology at that point, then drag it,
- place a well, an injector or a producer there.

![One point marked on the seismic and the earth model, with the card that describes the rock](v10/what-is-here.png)

**Results that follow the model.** When the model changes after a reservoir run or a field survey, the status bar says so and one click runs the reservoir again. **Run again when the model changes** does it for you. **Best positions** puts the wells in the largest connected sand, and an injector or producer can stand at a project well.

### Every result in the main window

When a field survey, wave-equation shots, 3D waves, a prestack line or a reservoir run is ready, it fills the seismic panel beside the earth model. Choose the shot, line, gather or date above the panel. The source and the receivers are drawn on the model.

![A shot record of a faulted delta beside its earth model, with the source and receivers marked](v10/results-main.png)

- **Results** in the project tree changes between the model seismic and each run.
- **Keep** holds a copy, to compare with the next run.
- **Settings…** opens the window of the run again.

### Choose how the seismic is made

The **Method** window shows each method on your line before you apply it, and lists what the section holds. **Elastic layered response** models P and S waves at any angle, with converted waves, all internal multiples and, if you choose, diffractions. Any angle method can also make intercept and gradient sections.

![Method window with an elastic far-angle section and the list of what it holds](v10/method-elastic.png)

**What the survey illuminates**: with the point response **From the survey**, rays decide which beds the shots and receivers can see. Shadows below salt, weak ends of the line, a platform gap and the stretch of far offsets appear in the image, and a map shows the recorded share for any dip. **Checks** compare the settings with your model and repair them with one click.

![Image of a salt canopy as a streamer survey would see it, with the map of illumination and the checks](v10/method-illumination.png)

**Compare methods** also runs one setting at several values, side by side.

![The same salt model with four gaps in the survey](v10/method-sweep.png)

### What you get, and how to use it

**Output set** turns one model into a set of files on the same traces and samples: the seismic that a survey would record, sections made from it, and the true rock as the answer.

![Output set with a fluid section beside the full stack, an AVO crossplot, and what each output is good for](v10/output-set.png)

| Use | Files |
|---|---|
| Practise or teach interpretation | Pick on the full stack, check against the true horizons |
| Test AVO and rock-fluid workflows | Near, mid and far stacks with their intercept, gradient and fluid section |
| Test an inversion | Angle stacks in, true impedance and Vp/Vs as the answer |
| Train machine learning | Seismic as input, layers and rock properties as labels |
| Test migration and denoise | Unmigrated section with diffractions |
| Compare with real data | Any stack beside your own SEG-Y line, or in a well tie |

**Use in…** beside each output opens it in the other tools. **Save the set (ZIP)** writes SEG-Y files that interpretation software reads, with horizons, settings and a Python script that plots them.

### Try an example

Click a picture to open the model, then change anything.

| | |
|---|---|
| [![Carbonate platform with intrusions: seismic section and velocity model](examples/carbonate-platform-with-intrusions.png)](https://amham2018.github.io/SeisModel-Studio/online.html?example=carbonate-platform-with-intrusions)<br>[Carbonate platform with intrusions](https://amham2018.github.io/SeisModel-Studio/online.html?example=carbonate-platform-with-intrusions) | [![Rivers over a faulted dome: seismic section and velocity model](examples/rivers-over-a-faulted-dome.png)](https://amham2018.github.io/SeisModel-Studio/online.html?example=rivers-over-a-faulted-dome)<br>[Rivers over a faulted dome](https://amham2018.github.io/SeisModel-Studio/online.html?example=rivers-over-a-faulted-dome) |
| [![Deep-water fan pierced by salt: seismic section and velocity model](examples/deep-water-fan-pierced-by-salt.png)](https://amham2018.github.io/SeisModel-Studio/online.html?example=deep-water-fan-pierced-by-salt)<br>[Deep-water fan pierced by salt](https://amham2018.github.io/SeisModel-Studio/online.html?example=deep-water-fan-pierced-by-salt) | [![Delta cut by growth faults: seismic section and velocity model](examples/delta-cut-by-growth-faults.png)](https://amham2018.github.io/SeisModel-Studio/online.html?example=delta-cut-by-growth-faults)<br>[Delta cut by growth faults](https://amham2018.github.io/SeisModel-Studio/online.html?example=delta-cut-by-growth-faults) |
| [![Salt basin with diapirs: seismic section and velocity model](examples/salt-basin-with-diapirs.png)](https://amham2018.github.io/SeisModel-Studio/online.html?example=salt-basin-with-diapirs)<br>[Salt basin with diapirs](https://amham2018.github.io/SeisModel-Studio/online.html?example=salt-basin-with-diapirs) | [![Rift basin with growth faults: seismic section and velocity model](examples/rift-basin-with-growth-faults.png)](https://amham2018.github.io/SeisModel-Studio/online.html?example=rift-basin-with-growth-faults)<br>[Rift basin with growth faults](https://amham2018.github.io/SeisModel-Studio/online.html?example=rift-basin-with-growth-faults) |
| [![Deepwater channels and lobes: seismic section and velocity model](examples/deepwater-channels-and-lobes.png)](https://amham2018.github.io/SeisModel-Studio/online.html?example=deepwater-channels-and-lobes)<br>[Deepwater channels and lobes](https://amham2018.github.io/SeisModel-Studio/online.html?example=deepwater-channels-and-lobes) | [![Fold and thrust belt: seismic section and velocity model](examples/fold-and-thrust-belt.png)](https://amham2018.github.io/SeisModel-Studio/online.html?example=fold-and-thrust-belt)<br>[Fold and thrust belt](https://amham2018.github.io/SeisModel-Studio/online.html?example=fold-and-thrust-belt) |
| [![Inverted half-graben: seismic section and velocity model](examples/inverted-half-graben.png)](https://amham2018.github.io/SeisModel-Studio/online.html?example=inverted-half-graben)<br>[Inverted half-graben](https://amham2018.github.io/SeisModel-Studio/online.html?example=inverted-half-graben) | [![CO₂ storage site: seismic section and velocity model](examples/co2-storage-site.png)](https://amham2018.github.io/SeisModel-Studio/online.html?example=co2-storage-site)<br>[CO₂ storage site](https://amham2018.github.io/SeisModel-Studio/online.html?example=co2-storage-site) |
| [![Barrier coast with a gas trap: seismic section and velocity model](examples/barrier-coast-with-a-gas-trap.png)](https://amham2018.github.io/SeisModel-Studio/online.html?example=barrier-coast-with-a-gas-trap)<br>[Barrier coast with a gas trap](https://amham2018.github.io/SeisModel-Studio/online.html?example=barrier-coast-with-a-gas-trap) | [![Desert dunes sealed by salt: seismic section and velocity model](examples/desert-dunes-sealed-by-salt.png)](https://amham2018.github.io/SeisModel-Studio/online.html?example=desert-dunes-sealed-by-salt)<br>[Desert dunes sealed by salt](https://amham2018.github.io/SeisModel-Studio/online.html?example=desert-dunes-sealed-by-salt) |
| [![Tidal estuary cut by faults: seismic section and velocity model](examples/tidal-estuary-cut-by-faults.png)](https://amham2018.github.io/SeisModel-Studio/online.html?example=tidal-estuary-cut-by-faults)<br>[Tidal estuary cut by faults](https://amham2018.github.io/SeisModel-Studio/online.html?example=tidal-estuary-cut-by-faults) | |

### Share and cite

**File → Share and cite** makes:

- **A link** that opens your model with all its settings. They are inside the link and are not sent to a server.
- **A picture** of the seismic and the earth model with clean axes, for papers, slides and posts.
- **A run report**: version, geometry, layers, events, changed settings, seed and the SHA-256 of the seismic samples.
- **The citation** as text or BibTeX. GitHub shows it under **Cite this repository**.

Models with an imported grid do not fit in a link. **Save** puts the grid inside the project file (`.seismodel`), so the file opens anywhere without the original.

![Two spectrum windows drawn on the seismic section, with their spectra](v10/spectrum-windows.png)

### Regional map and geology

**Earth → Regional map and geology** covers 98 offshore regions.

![Regional map, section along the line and geological column](v10/regional-map.png)

- Map layers: water depth, sediment thickness, depth to the base of sediment and seabed slope, with contours, relief, towns, scale and a readout under the cursor. Zoom, pan, measure, save as an image.
- Draw a line or an area. New lines are 80 km long, down the slope where that fits.
- Every region starts with a geological column of 4 to 7 units. Edit names, rocks, shares, velocity, structure and relief, or switch it off.
- The section below the map follows the line. Region and line facts are beside it.

Seabed and base of sediment are published grids. The units between them are a simplified column for the setting with synthetic structure, not well data or a published interpretation. See [Regional Earth Modeling](regional.md).

[7.2 workspace layouts and screenshots](v72/README.md)

[7.1 features, screenshots and scientific limits](v71/README.md)

[Explore SEG-Y volumes and screenshots](v7/README.md). Open **Results → SEG-Y tools** and choose **SEG-Y → Example survey → Open 3D volume** to try the built-in faulted survey.

**[Install on Windows](https://github.com/amham2018/SeisModel-Studio/releases/download/windows/SeisModel-Studio-Setup.exe)**, or take the [portable `.exe`](https://github.com/amham2018/SeisModel-Studio/releases/download/windows/SeisModel-Studio.exe). Both work offline and are also behind **Install** in the top bar. In the Windows program:

- A project is a `.seismodel` file. **Ctrl+S** writes the same file again, **Save as** asks for a new one, and a double click on the file opens it.
- The title of the window shows the project, with a star while changes are not saved. Closing asks whether to save them.
- **File → Recent files** lists the last twelve projects. They are also on the taskbar icon.
- Every export asks where to save. Further files of the same export go beside the first.
- The window, its place and the text size (**Ctrl +**, **Ctrl −**, **Ctrl 0**) stay for the next start.
- **3D waves on all cores.** The program has its own engine for 3D acoustic waves (isotropic, VTI, TTI, attenuation, zero offset and imaging). It gives the same records as the page, is faster, and the grid may fill most of the free memory. **Automatic** uses it when there is no fast graphics card or when the grid is too large for it. **CPU** always uses it. 3D elastic waves run on it as well, in isotropic, VTI and TTI rock, with attenuation and a free surface. They need two to three times the memory of acoustic waves and take several times longer. Elastic shots can be imaged there too: from P waves, and from P waves that came back as S. [How it works](wave-modelling.md#3d-elastic-waves).
- Runs continue behind other windows, and computers with two graphics cards use the fast one.

 See [details and security](../desktop/README.md).

**As a desktop app.** Press **Install** in the top bar and use **App through the browser**. In Edge and Chrome it installs in one click, or shows where the browser keeps the command. In Firefox on Windows it offers **Open in Edge**, as Firefox cannot install web apps. The same window is under **Help → Install and work offline**. The program gets its own window, an icon in the Start menu and a list of shortcuts when you right-click the icon: *Shoot the model*, *Ready earths*, *My projects* and *Saved data*. It starts without internet, and a double click on a `.seismodel`, `.sgy`, `.segy` or `.las` file opens it. The same window checks what this computer offers: graphics card, room for data and the stored copy.

[Online edition](https://amham2018.github.io/SeisModel-Studio/online.html) loads grid families as required over HTTPS. [Standalone edition](https://amham2018.github.io/SeisModel-Studio/) embeds the reference data. Save index.html locally for offline use.

### Real sections

**Interpret → Real sections** compares measured seismic with the synthetic.

1. **Import SEG-Y** reads a stacked or migrated file. Keep a range of traces, or one inline or crossline of a volume, then **Add to the project**. If the line numbers or coordinates look wrong, change their header positions.
2. Trace coordinates place the section on the model. **Set the model survey to this line** moves a 2D model to it. Without coordinates, enter the position and spacing along an inline.
3. **Find best shift and phase**, then choose how the amplitude of the synthetic follows the real section.
4. Read the difference. Correlation, NRMS and energy explained use the window you enter.

Where the model is in depth and the section in time, or the reverse, the model velocity converts the synthetic. A matching filter absorbs wavelet errors, so use the RMS scale when you judge the wavelet. Limits: 6 million samples per project, traces of equal length, and no prestack gathers. Shared links do not include real sections.

![A test line, the synthetic and their difference. The layer added to the test line is all that remains in the difference](v10/real-sections.png)

The picture uses a test line made from the model, with noise, a 16 ms delay, a 40° phase rotation and one extra reflection.

#### Horizons and fitted layers

Open the **Horizons** tab of a real section.

1. **New horizon**, then click on a reflection. Two or three picks are usually enough: the horizon follows the peak or trough between them and outwards. Put a pick on each side of a fault, close to it where another reflection happens to line up across the fault.
2. Correct it by dragging a pick, adding one, or erasing a range. **Stop below correlation** decides how far tracking goes.
3. **Link to nearest layers**, or choose the model layer of each horizon.
4. **Fit linked layers to the picks** moves and bends those layers so that their times equal the picks. **New model from horizons** starts again with one layer below each horizon.
5. Compare the synthetic, change velocities on the Earth model page, and fit again.

The fit keeps layer velocities and includes the shift of the section. It uses the **Flat layers** preset and replaces relief and custom faults, since the picks already contain them. Bodies, anisotropy and velocity trends are not part of the time calculation. Gaps are bridged by a straight line. Between the lines of a 3D survey the surface is interpolated with inverse distance weights. A picked peak or trough marks a layer boundary only where the wavelet is close to zero phase.

![Three horizons picked across a fault on a test line, the synthetic of the fitted layers and their difference](v10/real-horizons.png)

The test line is another model of the app. The first reflection was left without a horizon, so it remains in the difference.

### Wells

**Earth → Wells** keeps the wells of the project.

1. **Import LAS files** reads one or many logs, with coordinates and reference elevation when the header has them. **New well**, or a right click on a section, adds a well without a log.
2. Paste or load the deviation survey as measured depth, inclination and azimuth. Paths use minimum curvature. Azimuth is measured from the Y axis of the map, which is grid north. Leave it blank for a vertical well.
3. Enter tops and checkshots against measured depth in metres.
4. **Log from earth model** records velocity, density and shear along the path. **Save log** writes it as LAS.
5. **Tie to seismic** opens the well tie. **Save tie to the well** keeps the result.

Depths on sections are vertical depths below the datum of the model. Times come from the saved tie, then the checkshots, then the earth model. Save the project to keep the wells. Shared links do not include them.

![Two wells on a time section and on the earth model, with tops and a velocity log along the path](v10/wells-sections.png)

![Wells window with the well list, deviation, tops and a map of the survey](v10/wells-window.png)

### Plan a well

**Earth → Plan a well** shows what a well would meet before it is drilled. **Find the thickest oil or gas** picks a target, or right-click a section and choose **Plan a well to this point**.

![A horizontal well that stays in an oil sand beside salt, with the rocks and logs along it](v10/plan-a-well.png)

- Hold and move the **target** (ring), the **well head** or the place where the well **starts to turn** (square). Everything follows at once.
- The well arrives as it comes, vertical, at 60° or horizontal. A horizontal well steers to stay in the rock of its target for the length you give.
- **Path and logs** lists the rocks beside the gamma ray, resistivity and velocity that the tools would read, each with the errors of a tool.
- **Mud and pipe** draws the pressure of the water, the pressure that breaks the rock, and the strings of pipe that one mud weight each can hold. Water pressure comes from mud that is too slow for its depth (after Eaton), or rises as you say. Oil and gas add the lift of their column above the contact.
- **Beds and dangers** gives every top with its depth, its two-way time and the error that a wrong velocity brings, and warns of shallow gas, rising pressure, salt, coal, caves and hard rock.
- **Add to my wells** puts the well into the project with its path, tops, times and logs, so you can tie it, log it and see it on the sections and in 3D. **Borehole seismic in it** shoots into it.

The plan is two-dimensional, along the line on view. Fracture pressure uses a common ratio of stresses that grows with depth, and rock strength, holes and currents are not part of it. Use it to teach, compare and prepare, not to drill.

### Move features

Press **G**, or choose the four-way arrow above the sections, and drag what you see. The outline follows the pointer, and the model and the seismic update when you release it.

| Feature | Seismic | Earth model | Extra handles |
|---|---|---|---|
| Bodies, gas, impedance body | yes | yes | width, height |
| Faults | yes | yes | dip |
| Events of the geological history | yes | yes | dip of a single fault |
| Karst, diffractors (each as a group) | yes | yes | |
| Ground roll, machine and surface noise sources | yes | no | |
| Linear noise, noise start, fault-edge diffractions, migration smiles | yes | no | |

- It works in depth and time, on inlines, crosslines and slices. On a time section the depth comes from the velocity model.
- **Esc** cancels a drag, arrow keys move by one trace, and Undo restores. The strip above the sections lists the features and takes typed positions.
- Features set to **Seismic effects only** have no handle on the earth model.
- Layers are dragged with the **Select layer** tool. Noise without a position, such as random noise or swell, is changed with its seed.

![Moving a salt body on the seismic and the earth model, with handles on a fault, a gas pocket and noise sources](v10/move-features.png)

### Well tie

**Interpret → Well tie** compares a well with seismic.

1. Load a LAS 1.2 or 2.0 file, or use the earth model at the well. Sonic in µs/ft or µs/m, velocity in m/s, km/s or ft/s, and density in g/cm³ or kg/m³ are converted. Missing density is estimated from velocity (Gardner) and counted in the note.
2. Choose the generated section or a SEG-Y file. A depth section is converted to time with the model velocity.
3. Choose the wavelet: the current settings, Ricker, statistical (zero phase) or least squares from the tie.
4. Read the correlation, search for the best shift and phase, add checkshots, or stretch the tie with tie points.
5. **Build layers from this log** writes up to 200 layers to the layer table. They keep the travel times of the log. Undo restores the earlier model.

A loaded log is drawn in orange beside the model log. Exports: time–depth table, tie and wavelet as CSV. A deviated well of the project reads the traces it passes, and without checkshots its times come from the earth model along the path. A real section of the project can replace the synthetic. Limits: normal incidence, and real data are read at the trace nearest to the well. **Add this log to the project wells** keeps a loaded log. A least-squares wavelet can fit noise, so compare its length with the tie window.

![Well tie window with logs, synthetic, seismic and correlation](v10/well-tie.png)

Earth layers built from the log, with the loaded log in orange beside the model log:

![Earth model built from a well log](v10/model-from-log.png)

The well shown is made-up demonstration data.

### Spectrum

**Spectrum** opens over the main window and over the wavelet, transform, effects, comparison, wave-equation, trace, 3D and well tie windows. It shows amplitude, amplitude in dB, power and phase of up to four curves at once, with peak, mean frequency, −6 and −20 dB bands, a common cursor, and CSV and PNG export. **Data** limits it to the visible area, one trace or chosen windows.

To compare windows, press **S** or the spectrum button above the section and drag boxes on the seismic, up to four. Drag a box to move it, pull an edge to resize it, or type its limits. Each window is one curve in the colour of its box. In depth, each window uses the model velocity at its own centre to convert to Hz.

- Amplitude is one-sided: a sine wave of amplitude A reads A. Power is a density that adds up to the mean square.
- Depth sections are shown in cycles/km, or in Hz as f = v·k/2 with the stated velocity.
- Phase is relative to time zero of a wavelet, and otherwise to the envelope peak or the window start. For several traces it is the phase of their average.

![Spectrum window open over the well tie](v10/well-tie-spectrum.png)

### Prestack line and 3D survey

**Waves → Prestack line, 3D** models a gather for each midpoint of a line, corrects its moveout and makes near, mid and far stacks, intercept, gradient and fluid factor. Click the section to open a gather. Gathers, sections and the AVO table can be saved as SEG-Y and CSV. **Gathers from** chooses how they are made:

- **Local layers**: level layers below each midpoint. Fast, without dips, diffractions and multiples.
- **Ray-traced shots**: shots sorted to midpoints, with dips and diffractions.
- **Wave-equation shots**: shots sorted to midpoints, with refractions, internal multiples and, with a free surface, ghosts and surface multiples.

**Migration → Prestack depth migration** puts dipping beds and diffractions of the shot-based gathers back in place. Each offset is migrated on its own with a Kirchhoff sum, so the gathers keep their reflection coefficients and angles for AVO. Change the velocity, its smoothing or the steepest dip and the same shots are migrated again. A wrong velocity bends the gathers. See [method, accuracy and limits](wave-modelling.md#migration-of-the-gathers-sorted-from-shots).

![Prestack depth migration of ray-traced shots over a dome: the stack, flat gathers and AVO of the reflectors](v10/prestack-migration.png)

**Velocity analysis**: set **Corner** to **Velocity semblance** to see the semblance of the chosen gather, with the velocity of the model, the one used and the picked one. Click it to try a velocity on the gather. On migrated gathers, **Velocity change** shows how far the migration velocity is off along the line. **Update velocity from the gathers** builds a new velocity model from the picks and migrates the same shots again. Start with a wrong velocity, such as 92%, and bring the gathers back to flat.

![Velocity analysis of gathers migrated 8% too slow: the velocity change along the line, bent gathers and the semblance with its picks](v10/velocity-analysis.png)

**Whole survey** models a gather for every midpoint of a 3D model, or of a range of inlines and crosslines, from local layers. The gathers can be written to a SEG-Y file during the run, so the file can be larger than the memory. The stacks and AVO sections become volumes with inlines, crosslines, time slices and maps on a reflector.

![Prestack survey: an inline of the full stack, a gather, the time map of a reflector and the intercept–gradient crossplot](v10/prestack-survey.png)

![Prestack line window: full stack, a corrected gather, gathers along the line and the intercept–gradient crossplot](v10/prestack-line.png)

![Midpoint gathers sorted from wave-equation shots, with diffractions in the unmigrated stack](v10/prestack-shots.png)

### Windows

Every function opens in a window with its controls on the left and the seismic on the right. **Seismic** and **Velocity** in the title bar show or hide the sections. In a preview, scroll to zoom, drag to move, double-click to fit, and hold **Before** to see the seismic from when the window opened. Surveys with several lines have a line slider. After processing, choose the generated or the processed section. **Dock** places the settings beside the main sections instead. **Display settings** are in a folded strip above each main section, and each preview has its own gain slider.

The wavelet window and the geology builder model their unapplied settings on the displayed line. This needs the 1D convolution method, and leaves out the lateral amplitude corrections. Other methods and windows update after Apply.

![Geology builder with a live seismic and velocity preview](v10/geology-window.png)

**Right click** on the seismic or the earth model lists every function, with a search box. The first entries act on the point under the pointer.

**View settings** is in the right-click menu of every seismic and velocity display, in every tab and window: palette, gain and polarity for seismic, palette and colour limits for velocity. The settings unfold above the display and change it at once. **Reset** brings the first look back. The menu also saves the display as a picture.

![Right-click menu on the seismic section](v10/section-menu.png)

All windows share one title bar. Drag it to move a window, pull the corner to resize it, or enlarge it with one click.

![Effects, transform, trace, geology, source and laboratory windows](v10/windows.png)

### Panels and viewing tools

Drag the header of **Properties**, **Earth model** or **Seismic section** to reorder the three panels. The dotted handle also takes the arrow keys. **Workspace settings** offers the same choices, saves them as named layouts and resets them.

Result tabs share one set of viewing tools. Scroll to zoom, drag to pan, double-click to fit, and press M to measure. **Advanced display** holds style, palette, polarity, wiggle settings, grid and velocity overlay. The link button follows the main section. Event isolation, ray paths, survey QC and bookmarks stay with the main section, because they need the full model.

### Geological history

**Earth → Geology builder** builds the earth from ordered events such as folds, faults, salt, erosion, channels, reefs, intrusions and fluids. Start from one of 36 scenarios or add any of 75 events. Click a rock to find the event that made it, play the history back, and let **Checks** repair events that do nothing or are out of order. See [events, order and limits](geology.md#geological-history).

**Impacts, pipes & mud** holds impact craters, mud volcanoes, gas pipes with pockmarks, collapse pipes, kimberlites and iceberg furrows. **Spreading & strong rock** holds pull-apart basins, gravity rafts, laccoliths with forced folds, layered intrusions with ore bands, stringers in salt, fracture corridors and permafrost. Nine scenarios show them at work.

Five more events hide or imitate a target. **Stacked lava flows** have fast middles, slow broken tops and mud between them, so little comes back from below. **Coal seams with washouts** give loud echoes from thin beds, with gaps where old rivers cut them. **Salt edge dissolved by water** lets the cover sink and break, which looks like faulting. **Cold-water coral mounds** look like reefs but are slow. **Shallow gas pockets** shine and pull down everything below them.

![Lava flows over tilted blocks, and the seismic that they weaken](v10/lava-flows.png)

![Geology builder with an impact crater: a raised middle, terraces and broken rock on the floor, with the seismic on the right](v10/geology-crater.png)

**In words.** Ask the assistant for *a model with a gas reservoir under a salt dome* or *a model with a mud volcano and gas pipes*. It puts the events in the right order, adds a dome when a fluid needs one, and fills the trap to its spill point. A word it does not know is named and nothing is built. It also answers *How deep is the salt?* and *What is the biggest risk?*

**Traps** finds where a reservoir closes, down to the spill point, and fills it with gas, oil or CO₂. **Another like this** gives a new model of the same kind of geology.

![Geology builder with a glaciated shelf: tunnel valleys and push ridges, the list of events and the seismic](v10/geology-ice.png)

![Traps of a faulted dome in 3D: the depth map of the reservoir with closures in green](v10/geology-traps.png)

**Simulated deposition** builds beds by running the process through time: meandering rivers, a delta with sea-level cycles, a coast with barrier islands, tidal channels, climbing desert dunes, a deep-water fan, a carbonate platform that grows with light, ice sheets with tunnel valleys, or a rift lake that dries out to salt. Every bed gets facies, clay and porosity, and from them density, Vp and Vs. Faults, folds, salt, sills and fluids then act on these beds like on any other rock. See [how the simulations work](geology.md#simulated-deposition).

![Rivers simulated through time in the geology builder: a depth slice of channel sands, levees and mud plugs, and the seismic of the faulted dome above them](v10/simulated-rivers.png)

![A simulated carbonate platform with reefs and karst, sills and dykes below it, and its seismic, velocity and well logs](v10/simulated-carbonate.png)

### From your own data to a report

**Guided work** (Project) leads through five jobs step by step: tie a well, test a prospect, plan a survey, make training data, and build a model from your own data.

- **Model from data** turns imported surfaces, faults and well tops into a layered 3D earth model. Surfaces can be in metres, feet or two-way time.
- **Well panel** shows wells side by side with logs, seismic and model layers. Drag tops and flatten on any of them.
- **Horizon tracking** follows a reflection through the synthetic or a real 3D volume from a few clicks, and gives time and amplitude maps.
- **Real volume** puts a 3D SEG-Y survey beside the synthetic with their difference and the match of every trace. The file stays on your computer and is not stored in the project.
- **Test many models** builds up to 1,000 versions of the geology and ranks them by their match with a real or hidden section.
- **Can it be seen?** maps where a survey sees a target, and says why it does not elsewhere.
- **Land surface** adds hills, valleys and a weathered layer, generated or from your elevations, with static shifts.
- **Map and units** sets metres or feet and the coordinate system.
- **Report** writes the model, figures, volumes and results to a PDF.

See [methods and limits](geology.md#interpretation-and-planning).

### Reservoir model

**Earth → Reservoir model** fills a zone between two beds with rock types, porosity and fluid. The cells follow the beds through folds and faults. Choose how much sand there is, how long and wide the bodies are and which way they run. Logs of your wells are matched exactly. No wells yet? **Drill practice wells** puts four in the project.

![Reservoir model in 3D: sand, silty sand and shale between two folded beds, with the sand thickness map, a section and the variogram](v10/reservoir-model.png)

**Volumes** gives the rock, pores and oil, gas or CO₂ in place, with P90, P50 and P10 from hundreds of models and the inputs that matter most.

![Volumes in place of 300 models with P90, P50 and P10, the ranking of the inputs, the map of the oil column and the section with its contact](v10/reservoir-volumes.png)

**Put in the model** turns the rock into velocity and density, so every modelling method shows the seismic of this reservoir. The flow window below can then produce from it. See [the method and its limits](geology.md#reservoir-model).

### Reservoir and 4D seismic

**Waves → Reservoir, 4D** runs CO₂ injection, a waterflood or gas production in the rock of your own model, and shows the seismic before and after. Porosity comes from the simulated deposits, or from layers that you choose. Move **Date** to follow the plume and its 4D difference. **Make 4D volumes** models baseline and monitor for the whole survey. **Put this date in my model** lets every modelling method see it. See [the flow, the rock physics and the limits](geology.md#reservoir-and-4d).

![CO₂ injected into simulated river sands: map and section of the plume, stored mass and pressure, and the baseline, monitor and difference sections](v10/reservoir-4d.png)

**Detailed earths** have reservoirs too, also after changes in the Earth editor. The window lists the bodies of connected sand with their gas or oil, takes porosity from the density of the sand, places the wells, and starts at the contact that is in the model. Each date changes the fluid and the frame of the sand itself, so sections, shots, field surveys and ocean-bottom nodes all see it. **Put this date in my model** saves it as a new earth.

![Gas production from a channel sand of a detailed earth, and its 4D change](v10/reservoir-detailed.png)

### Field survey

**Survey → Field survey** shoots a whole survey over your model, as it would be recorded in the field: a towed streamer spread or ocean-bottom nodes at sea, or orthogonal lines on land. Shots over nodes and land receivers go past the edges of the model, for full offsets on every side. Click the map to look at any shot, and switch each part of the record on and off. **Save survey** writes every shot to SEG-Y with full geometry, and a matching file with clean reflections if you want one. See [how the records are made and their limits](forward-modelling.md#field-survey).

![Land shot record with refracted waves, ground roll, near-surface delays and noise, beside the fold map and the weathered layer](v10/field-land.png)

![Marine shot record with swell, ghosts and water multiples, beside the fold map of a feathered six-cable spread](v10/field-marine.png)

#### Surveys before and after production

Run the reservoir, choose a date and press **Shoot field surveys**. The same survey is recorded twice: over the rock before production, and at that date, with shots and receivers that miss their first places, other noise, and changed water. Look at either survey or their difference, on one record or on a stacked line, and read how far the reservoir change rises above the repeat noise. **Save survey** writes both.

![Difference of two ocean-bottom node surveys on a stacked line, before and after ten years of CO₂ injection](v10/field-4d.png)

### Transform processing

**Image → Structural smoothing** smooths along the beds and removes random noise with nonstationary prediction (RNA), rank reduction, diffusion and non-local means. **Image → Transform lab** offers F-K, Tau-P, F-X, Cadzow, curvelet, reconstruction, multiple and migration tools with a live before-and-after view. They need only a few MiB beyond the volume. See [operators, memory and limits](processing.md).

### Forward modelling methods

**Waves → Method** offers convolution, full 1D reflectivity with all internal multiples, an adaptive point-spread method, zero-offset Kirchhoff, an acoustic exploding reflector, a one-way wave equation, and exploding reflector with migration. Sections are labelled migrated or unmigrated. See [methods, limits and measured accuracy](forward-modelling.md).

The **Method window** also sets angle stacks, a migration velocity that differs from the true one, the recorded trace interval and noise before migration. **Start from** loads complete setups.

**Compare methods** runs several methods on one line of the generated model.

![Six modelling methods on one faulted line, with correlation, misfit and run time](v10/compare-methods.png)

### Wave-equation modelling

Open **Waves → Wave equation** and choose **2D line**. Run acoustic or elastic shot gathers, with optional attenuation, and with a free or absorbing surface, or an unmigrated zero-offset section, on the selected inline. Record on fixed receivers, a moving streamer or land spread, ocean-bottom nodes, or a layout from a table or SPS files. Ray-based gathers give primaries, converted waves and diffractions without the multiples. Play the wavefield over the velocity model and export SEG-Y with source and receiver geometry. See [methods, accuracy and limits](wave-modelling.md) and [validation against SPECFEM2D and Devito](../VALIDATION.md).

**Spreading → 3D, point source** gives the section the amplitudes and wave shapes of a real 3D shot. It adds up a few 2D runs, each with a little uniform fading, and needs no 3D grid. It works for acoustic and elastic waves, in isotropic, VTI and TTI models, with or without attenuation. [How it works](wave-modelling.md#point-source-from-2d-runs).

![Traces over a layered dome at three offsets: a point source from six 2D runs lies on the full 3D result, a 2D line source does not](v10/point-source.png)

Models can be isotropic, VTI or TTI. See [VTI and TTI models](anisotropy.md).

### 3D wave equation

**Waves → Wave equation**, with **3D volume**, runs 3D acoustic or elastic shots, one or a whole grid, or an unmigrated zero-offset volume, through the generated model, in isotropic, VTI and TTI rock. Watch the wavefield inside the model, pick record sections, receiver gathers, time slices and fold, and save SEG-Y, WebM and PNG. **Attenuation** adds Q to the rock, so high frequencies fade with distance. **Image the shots** migrates them into a 3D depth image. The GPU does the work where the browser offers one. See [accuracy and limits](wave-modelling.md#3d-wave-equation).

![Wavefield of a 3D shot over a dome on three planes through the model, with record sections and a time slice](v10/wave-3d.png)

![3D reverse time migration of twelve shots over a dome, with depth sections and a depth slice](v10/image-3d.png)

### Scientific lab

**Waves → Scientific lab** answers six questions about the model you generated. Click a layer and see whether the survey resolves it, how its reflection changes with angle, whether gas, oil or CO₂ in it would show between two surveys, how close picked velocities come to the true ones, how well impedance is recovered, and what anisotropy does to depth. [See the guide](labs/README.md).

![Fluid change in a layer of the model: section before and after gas replaces brine, and the difference](labs/lab-fluids.png)

### QC guide

Open Advanced tools → Advanced QC to choose an analysis. Use ? for guidance. Survey cubes and azimuth coverage require a 3D survey.

In **Advanced QC**, choose a reflector or all reflectors and select **Summary JSON**. The report records model settings, sampled crosslines, ray settings, pair coverage and pick classifications for the current inline. Absolute and signed mean shifts use matched picks only. Positive shifts indicate later or deeper peaks. Sample standard deviation uses n−1 and requires at least two matches. This spread describes the selected observations, which can be spatially correlated. It does not quantify uncertainty in the mean. Missing picks leave correlation blank in CSV. Correlation measures waveform similarity and has no probability calibration. Keep the detailed CSV and project alongside the summary.

1. Generate seismic. Use ↔ above the main inline to link its cursor with the Earth section. Open QC for the current inline. Select physical boundaries, extended boundaries or a comparison of both and press Recalculate. A background worker traces the selected bins and keeps the last calculation for reuse. Stop cancels a running trace or survey job.
2. Full checks each bin. Preview uses up to 61, Adaptive up to 181 and Target up to 121 around a chosen location. Inspect the reported sample count. For dense columns the target limit retains geological boundaries first and then stronger reflectors. Reflector numbers are local. The displayed material grid uses the geological model even when rays are simplified. Large path sets require a smaller interval. Depth grids use up to 8,192 rows and 2.5 million cells.
3. Choose a layout, comparison or custom map set. Use arrows to move the pick, M to measure, F to fit, I for illumination and P for the PSF. Click two points to measure distance, apparent dip and approximate vertical time difference. Under 2D, set display gain, stretch or three color stops. Native PNG exports the QC raster without display axes.
4. Coverage describes accepted specular PP paths at the configured angles. Energy deficit compares transmission, absorption and divergence to ideal unit paths. Padding dependence is the fraction gained beyond the survey edge. Verify results with different angle counts and padding. For a 3D model choose a survey grid, metric and threshold, then Survey cube. This computes spatially sampled columns at actual X and Y positions. The cube keeps the maximum per depth cell, with zero for unsampled cells. Transmission energy excludes Q and divergence. The volume viewer uses scaled axes and positive amplitudes. These are diagnostic experiments, not acquisition fold maps.
5. Select Analysis lab. Pick a target in QC and change the bin for a virtual well, five post-stack inversion experiments, effect isolation, spatial PSF convolution, point response metrics, a frequency sweep, thin-bed interference or azimuth coverage. Use Calculate after changing numeric settings. The CSV contains the plotted series. Spectra use the first 4,096 samples at most, with a Hann taper. Spatial PSFs use bounded local kernels. Point migration uses a homogeneous local diffraction sum. Inversions use synthetic reference information for calibration and do not provide independent estimates of absolute impedance. The picker assumes the nominal wavelet and modeled polarity. Correlation is a screening statistic. Shared peaks are excluded from shift statistics.

### Illumination, resolution and image quality

The seventh QC panel shows the fraction of requested PP ray pairs that are missing. Use the diagnostic selector for individual angles or mean transmission amplitude loss on accepted paths. Select a reflector to see its statistics and enable the optional deficiency overlay, then close QC to inspect the main 2D inline. Overlay colors always show geometric deficiency. CSV includes the requested count, missing angles and both loss measures.

Choose **2D** on any map for a full-size depth section with independent palette, gain, grid and PNG export. Synthetic supports a wiggle overlay. Click a target and choose **Explore PSF** to compare the analytical response with a trial frequency and angle on fixed axes. The dashed line shows the estimated lateral half-maximum width. Trial settings do not modify seismic data.

Select **3D** on any QC panel for an inline relief plot. The base spans distance and depth, with normalized values as height. Drag to orbit, scroll to zoom and use the controls for rendering, palette, relief, contrast and threshold. Each panel saves its own settings in browser storage when available. Reset view restores that panel alone. PNG exports the current plot.

Choose **QC** next to **3D** after generation. QC samples the selected inline using a separate PP ray experiment. Configure angle samples, aperture and padding under Method. Use the reflector selector to isolate a target, scroll to zoom, drag to pan and export the measurements with CSV. Read Methods in the dialog for the analytical PSF assumptions and peak-picking limits. Full inline is the default. Choose Preview, Adaptive or Target for large models. See the QC guide below.

Under **Effects**, source and receiver ghosts have separate switches, strengths and delays. Zero strength displays Off. In **Ghosts → Ghost timing**, choose **Water velocity and depths** to derive the source and receiver delays from gun and receiver depth below the water surface. Each delay in milliseconds is 2000 × depth in metres divided by water velocity in m/s, assuming vertical propagation. The default 1500 m/s, 18 m and 9 m reproduce 24 ms and 12 ms. This velocity applies only to ghost timing. Older projects open with manual delays.

### Advanced effects and corrections

Open **Effects & correction → Advanced effects & corrections** to preview a post-stack trace and its spectrum. Twenty-two operators cover marine ghosts, rough-sea ghosts, air-gun bubble, geophone response, reverberation, Q loss and dispersion, harmonic interference, periodic statics, acquisition footprint and colored noise. Apply to the volume or queue editable effect and correction stages in Processing. See the [advanced effects guide](advanced-effects.md) for assumptions, limits and examples.

### Survey display and trace inspection

Inline sections show crossline numbers along the horizontal axis. Crossline sections show inline numbers. Horizontal slices place crosslines across and inlines down. **Advanced display → Style** offers survey lines, local distances in metres or zero-based bin indices, plus a reference grid. The amplitude bar follows the palette and polarity. Its saturation threshold is the absolute volume peak divided by gain.

**Trace QC** opens the last inspected seismic trace or the center of the current view. Enter survey line numbers and select **Inspect**. Read signed amplitudes, minimum, maximum, mean and RMS, or use **Go to peak** for the largest absolute sample. **Show in section** returns to the selected sample. CSV exports the full generated trace with survey coordinates and a zero-based sample index. Time is two-way travel time in milliseconds. These values exclude display gain, polarity changes and event isolation.

Use **M** for two-point measurement. Depth views report apparent dip magnitude and slices report grid azimuth clockwise from positive Y. Search stored runs by name, geometry or sampling in **Dataset library**. Filtering affects the list only and backups still include the full project group.

Choose **Wiggle** beside the seismic section title to show traces with positive fill on white. Click again to return to the previous rendering. In **Advanced display → Style**, choose the trace style, lobe fill, colors, spacing, excursion or amplitude background. Trace interval 1 draws every trace at every zoom level. Choose **Spread traces** to zoom horizontally, or set an interval greater than 1 to deliberately skip traces. Horizontal slices use amplitude colors.

**Workspace settings → Error popups** switches shared status error notifications on or off on this device. Errors remain in the status bar when popups are off.

Under Geology, use Geological history, Features, Faults & texture or Body editor. Select ? beside a panel for guidance.

Select **3D** above the seismic plot to orbit the generated survey. Use **Sections** for movable planes or **Volume** for a WebGL 2 preview. The display uses scaled axes and the selected offset. The GPU preview uses a bounded 8-bit texture and a temporary CPU staging buffer of the same size. The original volume must fit in memory. Closing the viewer releases the caches.

Open **Help** (F1) for searchable equations and short method notes. Filter by topic without leaving the model. The reference works offline.

The current release builds on **v6.0 Regional Earth Modeling**, which adds geographic survey selection, public Dutch North Sea bathymetry, a stratigraphic horizon catalogue, interval velocities and model provenance, with a refreshed workstation design, display-resolution plots and faster startup. See [Regional Earth Modeling](regional.md) and the [changelog](../CHANGELOG.md).

<img src="../logo.svg" alt="SeisModel Studio logo" width="128">

**[Launch SeisModel Studio — Live website](https://amham2018.github.io/SeisModel-Studio/)**

[Seismic Explorers](https://amham2018.github.io/SeisModel-Studio/explorers/) · [Design Toolkit](https://amham2018.github.io/SeisModel-Studio/design-toolkit/) · [Layout Editor](https://amham2018.github.io/SeisModel-Studio/layout-editor/)

Browser-based 2D/3D synthetic seismic modeling and visualization.

### Post-stack migrated synthetics

In **Waves → Method**, choose **Convolution** (default), **Ray tracing**, **Eikonal · fast sweeping**, **Eikonal · fast marching** or **Dijkstra · shortest paths** and regenerate. All five produce one trace per bin in depth or vertical two-way time.

Ray paths appear on the inline section after generation. Click the section to move the yellow pick to the nearest interface. Orange lines lead to sources and teal lines to receivers. Coincident paths overlap. Use **Show rays on inline section** to hide them. Zoom and pan preserve the pick. **Inspect ray paths** includes the padded area and geometric times before elastic filtering.

The three grid methods calculate first arrivals from surface stations. Choose a method according to the path representation you need.

| Solver | Travel-time calculation | Displayed paths |
| --- | --- | --- |
| Eikonal · fast sweeping | Alternating directional sweeps until the upwind solution converges | Backtracked travel-time gradients |
| Eikonal · fast marching | A priority queue accepts the earliest trial node using the same upwind equation | Backtracked travel-time gradients |
| Dijkstra · shortest paths | Minimum integrated slowness on a 16-neighbour graph | Predecessor chains through grid nodes |

Fast sweeping and fast marching should agree closely. Dijkstra restricts ray directions to graph edges, so angular bias and small kinks are expected. Times between nodes use bilinear interpolation. The path display connects the reflector to the closest graph node.

Enable **Show source wavefronts** to see one-way travel-time contours from the source of the widest displayed pair. Select a 50, 100, 200 or 500 ms interval. Click another reflector to update the paths and contours. In a time section, the vertical axis remains migrated two-way time.

All three grid solvers use independent 2D inline models in 3D surveys. They match sampled angles with available stations and try a nearby receiver if the closest pair exceeds the aperture or critical angle. The stack uses two-leg times for Q and divergence and cosine-squared angular mismatch weighting. These first-arrival estimates exclude focusing and transmission losses. Finer grids and closer stations improve resolution at increased cost. Each worker limits the grid to six million station-cell combinations.

Run `node tests/eikonal.mjs` to check the grid solvers and `node tests/ray-browser.mjs` with Playwright to check overlays and worker output.

All five methods work in VTI and TTI models. Rays then follow the group velocity, and the grid solvers use an upwind update that finds the direction of energy in each quadrant. See [VTI and TTI models](anisotropy.md).

For **Ray tracing**, each reflector point launches reciprocal PP source and receiver rays at equal angles about its normal. Each leg intersects sampled horizons along its path, bends by Snell’s law and accumulates travel time and acoustic transmission. The acoustic or elastic PP coefficient is evaluated at the sampled angle. The generator applies travel-time-dependent attenuation and divergence, projects the wavelet onto the vertical axis and averages accepted contributions at the reflector depth or vertical two-way time. This models an ideally migrated stack directly.

- Start with five angles from 0° to 25°. One sample gives the zero-offset normal ray. In 3D, azimuth selects a tangent direction measured from survey X.
- Padding extends edge columns by 1,500 m on either side. Use zero for strict survey boundaries. The offset limit is horizontal source–receiver distance. Zero allows all offsets.
- Open **Inspect ray paths**, choose X and target depth, and trace the closest reflector on the selected inline. The plot projects paths onto X and depth. The readout shows geometrically accepted pairs, offset and two-leg time before elastic filtering. Critical or out-of-aperture paths can leave gaps.

The solver follows direct transmitted legs through ordered interfaces. It uses one-sided slopes at sharp throws and horizontal local cuts for additional bodies. Imported grids use refracting voxel faces and horizontal reflection targets. It omits turning rays, multipath searches, diffraction and caustic focusing. PS and multiples retain the existing approximations. Use the browser engine for this mode. Dense grids and larger angle counts increase runtime.

Run `node tests/image-rays.mjs` for analytical checks.

Created by Ameur Hamdane · All rights reserved

**Release history:** See the [changelog](../CHANGELOG.md) for the current patch and earlier releases. See [validation history](history/TEST-RESULTS.md) and [development roadmap](history/ROADMAP.md).

## Developer build and validation

Edit the ordered source fragments under `src/`, then run `node scripts/build.mjs` (Node 22). CI verifies byte equality using `node scripts/build.mjs --check`. See [architecture and release gates](history/PHASE4-ARCHITECTURE.md), [release notes](history/RELEASE-v4.5.md), and [CI results](history/CI-RESULTS.md).


### Design of the main window

**File → Preferences** offers five designs over the same model and functions: Workspace, Original (a ribbon), Signal chain (the steps as pictures), Single sheet, and Earth block (the model as a solid). Each one keeps its own layout and colours. A link can open one: `online.html?design=block`, or `original`, `chain`, `sheet`. A window narrower than 950 pixels always has the Workspace.

## Run

Open [SeisModel Studio](https://amham2018.github.io/SeisModel-Studio/) in a modern browser. The application is self-contained; no build, backend, external JavaScript libraries or numerical dataset downloads are needed for modeling. A browser must support Blob-backed Web Workers for parallel generation. Single-thread mode is available.

## Features

- Opt-in experimental persistent WebGPU DEM with bounded spatial hash-grid contact search and short-run CPU parity. See [GPU DEM methods](history/V4.8.3-GPU-DEM.md).

- CPU-worker particle mechanics and exact spatial-index rasterization; see [v4.8.3 methods](history/V4.8.2-WORKERS.md).

- Experimental translational disk DEM, contact friction, tensile bond failure, particle export/import and nearest-neighbor structural rasterization. See [particle mechanics methods](history/V4.8-DEM.md).

- Independent structural geology workspace: kinematic fault/fold proxies, grid import, linked well logs and depth convolution / lateral PSF approximation. See [structural methods and limitations](history/V4.7-STRUCTURAL.md).

- Prestack PP and PS angle and offset gathers for every earth model, with SEG-Y export, two-term PP AVA fitting and mixed-saturation fluid substitution; see [v4.6 scientific scope](history/V4.6-SCIENCE.md).

- 88 geological presets and custom structural styles; editable properties and reference links.
- Post-stack idealized seismic images in time or depth; physical survey geometry and rotated XY coordinates.
- Ricker, generalized Ricker, Ormsby, Butterworth, Klauder, Morlet, Berlage, Küpper, air-gun, Gaussian derivative and custom wavelets, with minimum-phase conversion and phase rotation.
- Far-field signature: source and receiver ghosts, bubble, arrays, sensor response and recording filter, with a setup window and preview.
- Adjustable attenuation, noise, multiples, ghosts, converted-wave and migration-artifact proxies, lateral amplitude imbalance and surface-consistent amplitude compensation proxy.
- Live modeling, configurable CPU Web Workers, seismic and velocity palettes, zoom/pan and inline/crossline/time or depth slices.
- Seismic, interval velocity, density and impedance SEG-Y, NumPy and Parquet exports; seismic + velocity ZIP, SU, RSF, raw samples, QC/geometry exports and saved projects.
- Independent material-body editor, external velocity grid import, seismic attributes, QC plots, batch training-data generation and numerical self-test controls.
- Processing and rock physics laboratories, 4D time-lapse, uncertainty ensembles, interpretation, project snapshots and 89 categorized advanced attributes with RGB spectral decomposition and batch exports. These remain experimental; see [the tutorial](tutorial.md) and [attribute methods](attributes.md).

## GitHub Pages

The application is published from `main` at [the live website](https://amham2018.github.io/SeisModel-Studio/). Updates automatically trigger GitHub Pages deployment. The `.nojekyll` file bypasses Jekyll processing.

## Model assumptions and limitations

The Analogue Models tab contains procedural geology. The Grid-Based Models tab includes published benchmark grids. The convolutional engine does not perform actual wave-equation propagation or numerical migration. Noise, attenuation, and correction algorithms are approximations; Surface-consistent amplitude compensation estimates smooth spatial log-RMS gains from post-stack traces; it is not a prestack source/receiver decomposition. The application uses a selectable estimated memory budget, with browser allocation limits and SEG-Y Rev 1 restrictions also applying. ZIP export uses conventional ZIP (not ZIP64); do not rely on combined ZIP for archives near or above 4 GiB. Use individual exports when practical. A bounded 400-trace depth fixture and oversized-allocation rejection are tested; multi-GiB performance scaling remains unverified. SEG-Y depth sampling is encoded using a millimetre convention; verify the importer and units in your seismic processing system. Time-domain seismic is paired with depth-domain interval velocity.

## References

Published model and dataset links appear in the application. See [SEG Open Data](https://wiki.seg.org/wiki/Open_data), [SEAM Open Data](https://seg.org/seam/open-data/), and [OpenFWI datasets](https://openfwi-lanl.github.io/docs/data.html). External benchmark datasets retain their own licenses.

### Published benchmark grids

In **Earth model → Grid-Based Models**, select a benchmark and click **Load benchmark grid**. The hosted app includes the compressed Vp data. Loading sets the survey geometry to the grid’s extent and horizontal spacing. The synthetic output starts at 10 m depth sampling and the velocity grid keeps its listed sample interval. A saved Studio project records the selected bundled benchmark so it can reopen the same grid without embedding the volume in the project JSON. External NPY and raw float32 imports are available in the same panel.

| Benchmark | Grid (X × Y × depth) | Spacing | Source |
|---|---:|---|---|
| Marmousi2 | 1701 × 1 × 351 | 10 m X, 10 m depth | Allied Geophysical Laboratories, University of Houston. Martin, Wiley, and Marfurt (2006), [Marmousi2: An elastic upgrade for Marmousi](https://doi.org/10.1190/1.2172306). [Madagascar Vp SEG-Y](https://ahay.org/data/marm2/vp_marmousi-ii.segy), [SEG distribution and terms](https://zenodo.org/records/23469300). |
| SEG/EAGE 3D Salt | 136 × 136 × 70 | 100 m X/Y, 60 m depth | Aminzadeh, Brac, and Kunz (1997), SEG/EAGE 3-D Modeling Series No. 1. [SEG distribution and terms](https://zenodo.org/records/23469308). |
| SEG/EAGE 3D Overthrust | 101 × 101 × 94 | 200 m X/Y, 50 m depth | Aminzadeh, Brac, and Kunz (1997), SEG/EAGE 3-D Modeling Series No. 1. [SEG distribution and terms](https://zenodo.org/records/23469292). |
| Bay of Plenty, New Zealand | 228 × 1 × 178 | 720 m X, 180 m depth | Andrew Gase, [Bay of Plenty P-wave model](https://zenodo.org/records/5224617), from Gase et al. (2019), [Seismic Evidence of Magmatic Rifting](https://doi.org/10.1029/2019GL085269). |
| Los Angeles Basin (Chrono-MUSCAL crop) | 59 × 48 × 51 | ≈462 m X, ≈556 m Y, 40 m depth | Te-Yang Yeh, Kim Olsen, and Monica Kohler, [Chronostratigraphic Seismic Basin Models of the Los Angeles Basin](https://zenodo.org/records/23029069). |
| BP 2004 velocity benchmark | 1799 × 1 × 956 | 37.5 m X, 12.5 m depth | Provided courtesy of BP and Frederic Billette. Billette and Brandsberg-Dahl (2005), The 2004 BP velocity benchmark, 67th EAGE Conference, B035. [Distribution and terms](https://zenodo.org/records/23469290). BP terms, not CC BY. |
| Marmousi2 VTI | 1301 × 1 × 351 | 10 m X and depth | wavetomo, [VTIAcousticModeling](https://zenodo.org/records/16753397), derived from Marmousi2. Includes published density, epsilon and delta. |
| Marmousi2 (5 m) | 3401 × 1 × 701 | 5 m X and depth | As Marmousi2, from the [SEG distribution](https://zenodo.org/records/23469300). |
| SEG/EAGE Salt sections — Y = 5640 and 7200 m, X = 4800 and 7660 m | 676 × 1 × 210 each | 20 m horizontal and depth | As SEG/EAGE 3D Salt. |
| SEG/EAGE Overthrust sections — Y = 5000 and 15000 m, X = 5000 and 10000 m | 801 × 1 × 187 each | 25 m horizontal and depth | As SEG/EAGE 3D Overthrust. |
| Beaufort Sea mud volcano (field FWI) | 1001 × 1 × 121 | 12.5 m X and depth | Jaehoon Cho and Woodon Jeong, [Processed Seismic Imaging Data Along the MCS05 Profile Across Submarine Mud Volcano MV420](https://zenodo.org/records/22249405). |
| Los Humeros geothermal field, Mexico | 61 × 69 × 25 | 250 m X, Y and depth | Gualtiero Böhm, Erika Barison and Flavio Poletto, [P-S waves 3D velocity model of Los Humeros area](https://zenodo.org/records/3826681). Elevations above 3,000 m are omitted. |
| Hikurangi margin, New Zealand | 1168 × 1 × 357 | 180 m X, 90 m depth | Andrew Gase, [2D P-wave velocity model of the northern Hikurangi margin](https://zenodo.org/records/5744981), from Gase et al. (2021), JGR Solid Earth 126(5), e2020JB021176. |
| Multiparameter FWI Fault | 600 × 1 × 265 | 20 m X and depth | J. P. S. de Santana and Universidade Federal da Bahia, [Synthetic dataset for multiparameter full-waveform inversion](https://zenodo.org/records/23126067). |
| Multiparameter FWI Overthrust (2D) | 801 × 1 × 187 | 25 m X and depth | J. P. S. de Santana and Universidade Federal da Bahia, [Synthetic dataset for multiparameter full-waveform inversion](https://zenodo.org/records/23126067). |
| GeoFWI — 60 published 2D realizations | 100 × 1 × 100 each | 10 m X and depth | Chao Li, Yiran Shen, Sergey Fomel, Umair bin Waheed, Alexandros Savvaidis, and Yangkang Chen, [GeoFWI benchmark dataset](https://zenodo.org/records/24061019). The three catalog groups cover folded layers, faults, and salt bodies. |

The collection includes synthetic benchmarks and velocity models derived from field data. Studio rounds published Vp to the nearest m/s, stores gzip-compressed unsigned 16-bit deltas along X, and uses constant density unless the source publishes it. Marmousi2 includes published density and S-wave velocity, BP 2004 density and Los Humeros S-wave velocity, rounded to 1 kg/m³ and 1 m/s. Marmousi2 VTI includes density, epsilon and delta, with the last two rounded to 0.0001. The compact Salt grid ends 40 m above the last original sample. Bay of Plenty selects the nearest published nodes on a uniform local section, with its top corresponding to −2,000 m on the source depth axis. Los Angeles uses a complete crop from 33.72° to 33.955° N, 118.2725° to 117.9825° W, and 0 to 2 km depth. Its local horizontal spacings approximate the geographic spacing near the crop centre. FWI Fault keeps every second node on both axes. FWI Overthrust retains the published 2D sampling.

The GeoFWI collection contains two original realizations from each combination of structure family and layer count (2–11 layers). Studio takes the samples one-third and two-thirds of the way through each publisher-defined category, uses the 10 m spacing in the publisher's forward-modelling example, and retains the full 100 × 100 sampling. Each catalog entry gives its zero-based index in the source `geofwi.npy`.

To regenerate the grids, run `python scripts/prepare-benchmark-grids.py MODEL FILE` with NumPy installed. The script checks each input against its recorded SHA-256.

| MODEL | Source FILE |
|---|---|
| `marmousi2` | `vp_marmousi-ii.segy` |
| `salt` | `Salt_Model_3D.tar.gz` |
| `overthrust` | `Overthrust_3D_CD1.tar.gz` |
| `bay-of-plenty` | `Vp_BOP.dat` |
| `los-angeles` | `model_ChronoVsMUSCALGP3.nc` (also requires h5py) |
| `fwi-fault` | `true_fault_vp.bin` |
| `fwi-overthrust` | `true_over_model-vp.bin` |
| `geofwi` | `geofwi.zip` |
| `bp-2004` | `vel_z6.25m_x12.5m_exact.segy.gz` |
| `hikurangi` | `Vp_model_Line1Hik.dat` |
| `salt-sections` | `Salt_Model_3D.tar.gz` |
| `overthrust-sections` | `Overthrust_3D_CD1.tar.gz` |
| `marmousi2-5m` | `elastic-marmousi-model.tar.gz` |
| `beaufort` | `MCS05_final_FWI_velocity.npy` |
| `los-humeros` | `OGS_seismo_model_P_S_LosHumeros.csv` |
| `marmousi2-elastic` | `elastic-marmousi-model.tar.gz` |
| `bp-2004-density` | `density_z6.25m_x12.5m.segy.gz` |
| `los-humeros-vs` | `OGS_seismo_model_P_S_LosHumeros.csv` |

The BP 2004 model comes with its own terms. The app includes BP’s documentation and a record of changes, and asks each user to accept the terms once before loading. Projects that use this grid ask for the same acceptance on another computer. If you pass the data on, include `src/data/bp-2004-terms.txt`.

#### Models that are not included

| Model | Reason | What to do |
|---|---|---|
| Sigsbee 2A, Hess VTI, SEAM, F3 Netherlands | No redistribution licence compatible with this app was found | Obtain the velocity model from its owner. Import SEG-Y or NPY under **Grid-Based Models → Import velocity grid**, with epsilon, delta and dip if available |
| BP 2007 TTI | Its terms require users to indemnify BP | [Download it](https://zenodo.org/records/23475636) under those terms and import `Vp_Model.sgy` |
| OpenFWI, Kimberlina CO2 | CC BY-NC-SA 4.0 does not allow commercial use | Use the 60 bundled GeoFWI grids, or import your own copy as NPY |

SEG-Y import reads big-endian, fixed-length IBM or IEEE float files with depth samples. Regular inline and crossline numbers make a 3D grid. Other files become one 2D section. The depth interval comes from the header interval ÷ 1000, and trace spacing comes from CDP or source coordinates if they are even. The status line shows the values used. Output sampling is refined where the wavelet needs it, as for the published grids. Choose **Feet** for models in feet and ft/s.

The other models are licensed under the [Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/). The license permits copying and redistribution in any medium or format, and remixing, transforming, and building upon the material for any purpose, including commercially. The license contains the terms and disclaimer of warranties. Keep the license, source attribution, and modification notice with redistributed data.

### Expanded model library

The original 26 choices are retained. The 24 additions are grouped as follows:

- **Structural geology:** Horst and graben, Thrust and duplex, Angular unconformity, Flower structures.
- **Depositional environments:** Deltaic clinoforms, Turbidite channels and fans, Carbonate reefs, Mass transport deposits, Thin-bed wedge.
- **Complex overburden:** Complex salt canopy, Volcanic basalt and intrusions, Shallow gas complex, Complex karst system, Complex near surface.
- **Regional analogues:** Arabian Gulf, Red Sea, East Mediterranean, West Africa, Caspian Sea, Gulf of Mexico Shelf, Norwegian Sea, Algeria / Sahara, Canadian foothills, Permian Basin.

Version 9.1.0 adds 18 models with their own Vp, Vs and density for every layer. Beds can pinch out, end against salt or be cut by erosion:

- **More regional analogues:** Zagros fold belt, Southern North Sea Zechstein, Niger Delta, Nile Delta, NW Shelf Australia, Barents Sea, Accretionary prism, Pre-Caspian platform, Vaca Muerta clinoforms, Michigan pinnacle reefs, Upper Rhine Graben, Cuu Long basement high.
- **Crustal settings:** Oceanic crust and Moho, Buried impact crater.
- **Energy transition and near surface:** Sleipner CO2 plume, Oil sands point bars, Offshore wind site, Permafrost and taliks. These set finer sampling and a higher frequency.

Depths, shapes and properties are illustrative values, not measurements from the named areas. Each interface has one depth per location, so overhanging salt and repeated thrust sheets are not represented. The Vp/Vs control does not change these models. The offline runner does not support them.

The new presets are original procedural approximations using stratigraphic interfaces and material contrasts; they are not imported benchmark grids or detailed field reconstructions. Several regional models reuse a structural family with different parameters. Unconformities, salt bodies and other complex geometries are simplified by the ordered-layer representation. Additional user-controlled geological bodies can be superimposed.

General geological context (not numerical model sources): [USGS Energy Resources](https://www.usgs.gov/programs/energy-resources-program), [USGS Coastal and Marine Hazards and Resources](https://www.usgs.gov/programs/coastal-and-marine-hazards-and-resources-program), [USGS Volcano Hazards](https://www.usgs.gov/programs/volcano-hazards-program), and [USGS Water Resources](https://www.usgs.gov/mission-areas/water-resources). Existing benchmark references are retained.

## Geological effects and earth properties

Choose **Seismic effects only**, **Geological bodies only**, or **Geological bodies + residual effects** in the Earth model tab. Feature strengths default to zero; new sessions default to geological bodies. Older project files without a mode retain seismic-only behavior.

- Diffractors: seeded inclusions with radius and relative Vp/density contrasts.
- Gas: low-velocity, low-density reservoir lenses and optional chimney height.
- Karst: seeded irregular cavities with selectable absolute Vp/density and collapse relief.
- Strong impedance: lenses with polarity, thickness and relative material contrasts.

The same piecewise material columns determine depth-domain Vp (m/s), density (g/cm3), impedance (MRayl), normal-incidence reflection coefficients and vertical two-way travel time. In the earth model viewer select a property; in Export select its individual SEG-Y file. The original seismic + velocity ZIP remains available. Overlapping bodies are applied in diffractor, gas, karst, impedance order. Contrasts are bounded to positive material properties; the absolute karst target saturates at 100% strength.

These are idealized convolutional bodies, not finite-difference, ray-tracing or full-wave simulations. Residual diffraction and scattering remain analytic proxies; gas shadow is an optional amplitude proxy, and extra gas time pull-down applies only to seismic-only mode. Sampling can miss bodies thinner than the export grid interval. Numerical and browser validation of these new features is pending.

### Vertical reflection benchmark

To reproduce the layered example in `tests/browser.mjs`, use 150 m of water at 1500 m/s above flat sediment layers. Start the sediment at 2000 m/s and 2 g/cm³. Each row gives the properties immediately **below** the interface.

| Depth below seabed (m) | Vp (m/s) | Density (g/cm³) | Two-way time from surface (s) | Pressure reflection coefficient |
|---:|---:|---:|---:|---:|
| 200 | 2000 | 2.5 | 0.40 | +1/9 |
| 500 | 2500 | 2.0 | 0.70 | 0 |
| 750 | 2000 | 1.5 | 0.90 | −1/4 |

Sum twice each interval thickness divided by its velocity, including 0.20 s through water. For acoustic impedance Z = ρVp, the normal-incidence coefficient is (Z₂ − Z₁)/(Z₂ + Z₁). The first boundary reflects because density changes. The second has equal impedance on both sides despite a velocity change, so its primary reflection vanishes. These values describe events before wavelet convolution, attenuation or noise. The browser suite also checks time-weighted RMS velocity, the regional event calculation and a separate constant-density velocity grid.

## NumPy and Parquet exports

SEG-Y textual headers and Parquet metadata identify the exporting SeisModel Studio release. Synthetic seismic exports also record the configured model method, random seed, wavelet and frequency in Hz. These settings describe the model configuration. They do not measure the output spectrum or capture the complete processing history. Keep the project JSON, source grids and processing recipe alongside the data for reproducibility.

For zero-offset SEG-Y exports, source, receiver and ensemble (CDP) coordinates coincide. The writer rounds each coordinate to the nearest centimetre and stores a scalar of −100 in trace header bytes 71–72. Divide raw X and Y integers by 100 to recover metres. If your reader already applies the scalar, use its coordinates directly. The maximum rounding error is 5 mm per axis. Confirm the survey coordinate reference system separately before overlaying external maps.

In Export & project, choose seismic, interval velocity, density or acoustic impedance and select NumPy (.npy) or Apache Parquet (.parquet). NumPy stores little-endian float32 arrays in C order, with shape `(nx, ns)` for 2D and `(ny, nx, ns)` for 3D (inline, crossline, sample). NumPy does not embed survey metadata; retain the project JSON or geometry CSV. Parquet stores one row per sample with inline, crossline, X/Y metres, zero-based sample index, depth metres or time seconds, and the selected float32 property. File metadata includes geometry, dimensions and units. Parquet uses uncompressed PLAIN pages and can require substantially more memory and disk space than NPY or SEG-Y. The writers are self-contained. The browser regression suite exports a synthetic 2D time line and 3D time and depth volumes for independent NumPy and PyArrow checks. Parquet retains the inline axis (length one for 2D) in its shape metadata. Property exports use depth in metres even when the seismic model uses time. Separate tests check velocity (m/s), density (g/cm³) and acoustic impedance (MRayl) against a flat 2D water–sediment boundary and a 3D imported velocity grid. With these units, impedance equals velocity × density / 1000.

## Quick start

1. **Survey geometry:** choose 2D or 3D, lengths, bin sizes, line numbering, origin and azimuth (clockwise from north).
2. **Earth model:** choose one of 50 model choices or edit custom layers. Expand Geological effects or Geological body editor to add material contrasts.
3. **Method and Wavelet:** select depth/time output, sample interval and wavelet.
4. **Effects & correction:** optionally introduce propagation proxies, noise and lateral amplitude distortion. Advanced spatial effects default to zero.
5. **Generate:** use live updates or Regenerate now, and select the CPU worker count.
6. **Export & project:** select the desired property and file format.
7. **R&D tools:** import external Vp, compute attributes/QC, generate paired ML data or run performance checks. Use the main inline, crossline and time/depth slice controls.

## Viewers and independent bodies

Earth properties are Vp in m/s, density in g/cm³ and acoustic impedance in MRayl. The default velocity color scale is **1500–5500 m/s**. Density defaults to 0.1–3.5 g/cm³ and impedance to 0–25 MRayl. Each property has independent editable color limits and reset controls; these limits do not modify data.

Under Earth model → Geological body editor, define an ellipsoid or rectangular body with center X/Y/depth, lateral radii, half thickness, Vp, density, rotation and category. X and Y are local survey distances, not absolute map coordinates. Pick a center on the earth canvas or enter coordinates, then Add body or Update selected. Bodies are clipped to the sediment column and later bodies take precedence where they overlap. Category is a descriptive label, not an automatic material preset. Custom bodies are saved in project JSON; imported grids are session-only and override procedural material properties. Polygon drawing and drag/resize handles are not implemented.

The standalone projected 3D orthogonal slice viewer has been removed; standard 3D generation and inline, crossline and horizontal slice navigation remain available.

## Advanced spatial effects

| Control | Interpretation |
|---|---|
| Spatial Q variation | Lateral modulation of nonzero Q attenuation |
| Spatial bandwidth variation | Lateral modulation of wavelet bandwidth |
| Wavelet phase rotation | Windowed Hilbert-transform approximation |
| Acquisition footprint | Periodic amplitude modulation |
| Missing inlines / crosslines | Periodic zero-filled traces (0 disables) |
| Low-frequency noise | Analytic 2 Hz contribution |
| Local time shift | Smooth lateral shift in milliseconds |
| Directional illumination | Analytic amplitude modulation, not anisotropic propagation |
| Local polarity reversal | Spatially controlled sign reversal |

These effects are post-stack proxies, not simulations of acquisition or wave-equation propagation. Phase rotation is applied to the synthesized trace before the added low-frequency noise and final gain controls.

## R&D tools

### External velocity import

Supported inputs: C-order float32 NPY with shape `(nx, nz)` or `(ny, nx, nz)`, and little-endian raw float32 with dimensions inferred from the current survey bins and file length. Specify depth interval in metres and a positive constant density. The importer sets depth-domain geometry and zero water depth; imported Vp overrides procedural earth material. Keep the source file separately because project JSON does not embed the grid. SEG-Y, Parquet, RSF and CSV/XYZ **import** are not implemented.

### Attributes and QC

Basic attribute exports record units in Parquet metadata and SEG-Y text headers. Basic phase uses radians, while Advanced Attributes phase uses degrees. Instantaneous frequency is especially sensitive to weak amplitudes and trace edges. The first basic frequency sample is a zero placeholder.

Compute envelope, instantaneous phase (radians), instantaneous frequency (Hz in time or cycles/m in depth), sweetness, local RMS, local variance, adjacent-trace similarity or current-minus-clean difference. Analytic attributes use a short windowed Hilbert approximation; local statistics use an 11-sample window truncated at edges. Similarity is normalized adjacent-trace correlation, not a full 3D coherence algorithm. Attribute NPY, SEG-Y and Parquet exporters are available; verify metadata and scaling in independent readers.

QC plots show amplitude histogram, a central-trace amplitude spectrum and current/clean trace comparison. The reported reference-to-difference energy ratio includes all enabled effects, not just random noise. Phase spectrum, F-K spectrum, spatial RMS/SNR maps, dip/azimuth, curvature and spectral decomposition remain future work.

### Advanced seismic display

Open **Seismic section → Advanced display**. **Style** switches the main plot between **Amplitude**, **Wiggle**, **2D relief**, and **3D relief**. Select an inline or crossline for wiggle or relief. Map slices use amplitude. The panel can be closed while the selected view stays on screen. **Zoom** adjusts the current view, **Velocity** overlays interval velocity on a flat section, and **Events** isolates modeled components or inspects a bin.

Both relief views use the optional **Depth or time interval**. In **2D relief**, **Relief strength** controls the embossing. The embossed display uses signed amplitude for the surface color and luminance, with upper-left lighting and short cast shadows from the pseudo-relief surface. One smooth display gain curve per section keeps weaker reflectors visible through depth and preserves relative amplitudes across traces at each depth. The shadow calculation looks toward the light across nearby samples of the derived relief surface. Section envelope percentiles set the noise gate. The renderer averages nearby slopes only when they agree, which helps keep reflector crests continuous across traces while retaining abrupt changes. The surface is derived from the Hilbert transform of the analytic envelope. Enter interval bounds in metres or milliseconds. Leave the bounds blank for the full section. The setting affects the viewer and section PNG. Numerical exports retain the seismic amplitudes.

In **3D relief**, **Event height** sets the apparent height of reflector crests from 0× (flat) to 4×. At 1× the surface uses the reference height. The default is 2×. Drag or use the arrow keys to rotate. Scroll over a reflector to zoom around that point, or use + or − to zoom around the center. Double-click the surface to reset the camera. Under **Zoom**, turn off **Zoom at pointer with mouse wheel** to scroll the page over the display. The surface height represents the display attribute. **2D relief** provides labeled depth or time axes for interpretation. Section PNG export always captures the flat section. Browsers without WebGL2 automatically use 2D relief.

### Fault gallery

**Earth → Fault gallery** draws one random example of nine fault types as a section, a depth slice and a cube. **Faults in red** shows or hides the labels, **New examples** draws others, and **Save image** writes one picture. **Use in my model** puts the events on flat layers at the scale of the current survey, ready to edit in the geology builder. The pictures use normal-incidence reflectivity with a short wavelet.

![Fault gallery with nine fault types, each as a section, a depth slice and a cube with the faults in red](v10/fault-gallery.png)

![Prestack offset gather beside a salt diapir, with its settings docked at the side](v10/prestack-salt.png)

The tectonic inversion example after **Use in my model**: the beds that filled the rift lie against the fault, and a fold sits over its tip.

![Seismic section and velocity model of an inverted normal fault in the main window](v10/tectonic-inversion.png)

### ML dataset generation

**Results → Training data** makes 1–1000 models with their seismic and the true answer for every sample.

The models can be **detailed earths**: salt sheets, salt walls, deltas, channels, reefs, rifts, thrust belts, volcanic margins, shelves and subduction margins, each with its own shape, faults, sand, water depth and place along the line. The generator writes the labels itself: fault planes, package of beds, relative age, rock and fluid.

![Six detailed earths with the relative age of every sample drawn over the seismic](v10/training-earths.png)

![Training data window with six examples from different geological scenarios and the rock class drawn over the seismic](v10/training-data.png)

1. Choose a **goal**, such as rock and salt, gas, impedance, velocity, relative age, noise removal or faults. It selects the files.
2. Choose the **geology**: 23 geological scenarios that vary, random structures, both, variations of your own model, or your model with new noise only.
3. **Show examples** draws the first models of the dataset with their labels. **Open this model** takes one to the main window.
4. **Generate dataset** saves ZIP files, or choose **Generate into a folder** for large sets.

| File | Content |
|---|---|
| `noisy`, `clean` | Seismic with all effects, and the reference without them |
| `near`, `mid`, `far` | Angle stacks, if chosen |
| `rock_class` | Water, layered beds, sand, mud, carbonate, coal, salt, igneous rock or basement, channel, delta or other body |
| `deposit`, `fluid` | Deposit inside a simulated system, and gas, oil or CO₂ |
| `layer`, `horizons`, `relative_age` | Layer number, the sample where a layer starts, and age that grows downwards |
| `fault_mask`, `fault_id` | Faults as wide as you choose, and the number of each fault |
| `velocity`, `shear`, `density`, `impedance`, `reflectivity` | True rock properties |
| JSON file of each model | Survey, faults with dip and throw, scale, split and all settings |

All labels have the axes and samples of the seismic, in depth or in two-way time.

**Vary wavelet and field noise** draws the frequency, phase, wavelet type, attenuation, dead traces and one or two noise types for every model, so that a network does not learn a single recording. The seismic can come from 1D convolution, adaptive PSF, exploding reflector with migration, or the elastic method.

**Patches** of 64, 128 or 256 samples are cut from the same place in every file. For rock, fluid and fault goals, half of them hold the target. In 3D they are cubes where the survey has enough lines. All patches of a model stay in the same part of the split.

Every dataset comes with a `README.md` that describes it, statistics, `index.csv`, and Python: `load_dataset.py` reads it, `train_unet.py` trains a small U-Net with PyTorch, `score.py` scores predictions. `recipe.json` makes the same dataset again, or a larger one that starts with the same models.

**Blind test** gives each model a random name. `blind_test` holds only the seismic and the survey. `answer_key` holds everything else.

Labels cover faults drawn by hand and faults of the geological history. Faults and bodies that are built into a preset are not labelled as such, and the metadata says so. Imported grids have rock properties but no labels. For a fault of a **tectonic inversion**, `throw_m` is the normal throw below the rift beds and `upper_throw_m` the reverse throw above them.

The models are geometric, not mechanical, simulations. Test on field data before drawing conclusions about field data.

### Performance and validation

The application reports generation elapsed time and seismic array size. The CPU benchmark times up to 32 traces on one thread. CPU worker generation is chunked and the worker configuration is transferred once per worker. The direct-to-disk NPY option uses the File System Access API where available; it writes an already generated seismic array, not an out-of-core modeling pipeline. WebGPU availability is detected but the engine still uses CPUs.

The numerical self-test button checks deterministic/finite trace samples, an elementary reflection-coefficient identity, NPY magic/alignment, positive material properties and SEG-Y IEEE format code. These checks are not independent reader tests or comprehensive scientific validation. See [TEST-RESULTS.md](history/TEST-RESULTS.md) for the historical tested baseline and pending checks.

## Technical references

The app's References section also links to the following format specifications and general scientific background (not evidence of numerical validation):

- [NumPy NPY format](https://numpy.org/doc/stable/reference/generated/numpy.lib.format.html)
- [Apache Parquet file format](https://parquet.apache.org/docs/file-format/)
- [SEG technical standards](https://seg.org/technical-standards/)
- [SEG Wiki — seismic data analysis](https://wiki.seg.org/wiki/Seismic_Data_Analysis)
- [MDN Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API)
- [MDN File System API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API)

## Enhanced migration smiles

Under **Effects & correction → Secondary events & imaging artifacts → Migration smiles**, use the dedicated compact group to set strength (0–200% of local primary reference), count (1–40), aperture (50–10,000 m), minimum/maximum centre depth (0–100% of the local sediment interval), signed curvature (−300 to +300%), polarity (±1), wavelet frequency scale (0.25–2), and effective curvature velocity error (−50 to +100%). Strength defaults to zero. Migration swings retain their own count and aperture controls.

Seeded centres are placed on survey bins. At each centre, vertical two-way time and effective RMS velocity are calculated from the local material column. The analytic time perturbation is Δt = C [sqrt(t0² + (2r/ve)²) − t0], where C is signed curvature divided by 100, r is horizontal radial distance and ve is centre RMS velocity multiplied by (1 + velocity error/100). Depth is approximated as z0 + Δt Vp/2 using centre interval velocity. A cosine taper goes to zero at the selected aperture. Negative time/depth events are omitted; events beyond the output sampling window are naturally truncated. The selected wavelet is frequency-scaled with a nominal Nyquist safeguard, which does not guarantee strict band-limiting of Ricker or Gaussian derivative wavelets. These are synthetic residual artifacts, not actual migrated wavefields or a calibrated migration-velocity-error inversion. The effective velocity error controls curvature only; it does not modify the earth model.

Smile controls are saved with project/effect settings and disabled in clean reference generation. Older projects inherit smile count and aperture from their former shared artifact settings; their enhanced smile shapes will differ from the legacy algorithm. The new helper passed 13 focused JavaScript checks using a controlled constant-velocity event stub; full browser, worker and scientific validation remain pending.

## License

Copyright (c) 2026 Ameur Hamdane. The current application release is proprietary. See [LICENSE](../LICENSE) for the hosted-use permission, earlier releases, and third-party materials. General interface icons are from [Phosphor Icons](https://phosphoricons.com) (MIT, notice in `src/icon-set.js`). The geoscience icons were drawn for this app.

## Surface-consistent amplitude compensation

The two former SRAC/SCAD controls are replaced by a single **Surface-consistent amplitude compensation (%)** slider (0–100%, step 5%, default 0) under Effects & correction → Amplitude imbalance & compensation. The algorithm estimates per-trace log RMS, excludes zero-energy traces, robustly clips amplitude outliers using median absolute deviation, and smooths the log-RMS field using the existing lateral balancing radius. Correction factors are bounded by the maximum estimated correction in dB and normalized to zero mean log gain over valid traces (unit geometric mean). This is not a guarantee of unchanged arithmetic RMS or preservation of geological amplitude variations. Known synthetic gain removal remains a separate benchmark control. Older project files without the new setting inherit the maximum of the two former correction percentages, not their exact old processing behavior. The post-stack proxy cannot independently estimate source and receiver terms; true surface-consistent decomposition requires prestack redundancy. See Yilmaz, *Seismic Data Analysis* (2001), SEG, for general processing context.

## Main window

The menu bar, one line of tools and the tabs of open windows stand at the top. Each panel keeps one line of controls: the slider button opens its display settings, the three dots list every function, **Display** in the result panel opens its files, colours, gain and zoom, and **Show** in the 3D view lists the corner, the block, the volume, measuring and the sliders. **View › Stage bar** shows the six stages, and **View › Explanations** shows the notes beside the settings.

- **Project** (left): layers with their Vp, geological events, faults, bodies, survey, waves, noise, results, wells and real data.
- **Edit layers in the section**: click a layer in the earth model, then drag its top up or down, or type its top, Vp, density and Vs in the settings panel. Split and Delete are beside the fields. Layers of imported grids, regional models and geological histories are edited in their own tools.
- **Well log** (right of the earth model): Vp, density, impedance, Vs and the synthetic trace on the depth axis of the section. The log follows the pointer, and a click keeps the well in place. It hides when the earth model is narrower than 400 pixels; choose **Earth only** to give it room. The synthetic trace is scaled to its own peak and shows for depth sections. **Earth → Save log (LAS)** writes a LAS 2.0 file with depth, Vp, Vs, density and impedance. These are model values, not measured logs.
- **Settings** (right): the parameters of the current step. Drag the header of a panel to move it. Press **P** to hide the tree and the settings.
- Saved layouts are in the list at the right of the section toolbar. Themes, text size and control height are in **File → Preferences**.

## Interface controls

Compact 13 px base typography, aligned responsive control grids and grouped sliders, in Light and Dark themes. Plots render at display resolution. Keyboard focus indicators, reduced-motion support and larger mobile controls remain available. The projected 3D orthogonal slice panel was removed at the user's request; standard 3D data generation and slices are unchanged.

## Velocity overlay on seismic

In the seismic viewer, expand **Velocity overlay**, enable **Overlay interval Vp on seismic**, and adjust opacity from 0 to 100% (default 35%). Independent color limits default to 1500–5500 m/s; the overlay follows the earth-model velocity palette. Inline, crossline and horizontal slice navigation and zoom are shared with seismic. Depth-domain overlay samples interval velocity at the seismic depth; time-domain overlay maps each material column using vertical two-way travel time. This is not migration-based registration, and residual seismic shifts are not compensated. Out-of-model samples remain transparent. The overlay is display-only; numerical exports are unchanged. The projected 3D cube viewer remains removed, while 3D modeling and standard slices remain supported. Five focused depth/time lookup assertions passed; browser rendering and performance remain to be tested.

## Release version

Advance the patch in `src/version.txt` for routine releases. A documented feature release increments the minor number and resets the patch to zero. A major release advances the major number by one, resets minor and patch to zero and requires a matching release heading in CHANGELOG.md. Run `node scripts/build.mjs`, then `node scripts/build.mjs --check-release origin/main` before submitting the PR. The version in the application header, page title and build metadata comes from this file. GitHub Actions runs the same version check against the base revision.

### Workstation menu · 6.1.63

Open **Help → All commands** for projects, views and analysis. In **Dataset library**, store an up-to-date generated run with its settings and inspect, rename, compare or delete it. Runs are grouped by persistent project ID (older runs use the project name) and stored in this browser's IndexedDB, up to 256 MiB per run and subject to device quota. Choose **Back up project** to bundle all stored runs in a group, including their settings, processing recipes, bookmarks and samples. The active project’s latest settings are saved separately from each run’s original settings. Store any new sample data first. For inactive projects the library uses the latest available local project or stored run. Packages support up to 512 MiB of data and 48 MiB of metadata per run, subject to memory limits. **Import backup** verifies SHA-256 checksums and creates a separate project group. Use **Restore project** on the imported group to open the backed-up project, or **Restore settings** to revisit an individual run. Older SeisPack-1 backups remain readable and contain only run settings. **Unload comparison** releases the cached comparison without deleting the stored run. Raw sample order is crossline index, inline-direction bin, offset, vertical sample (fastest). Keep original imported grids for relinking.

**Linked sections** shares one cursor across inline, crossline, horizontal slice and trace. Click a panel or use arrow keys. The viewer scales against the full absolute peak. In linked sections and run comparisons, each compressed image pixel shows its strongest signed sample. Pointing at a comparison or clicking a section selects that same sample. Use arrow keys to inspect neighboring samples. The trace draws every sample in the selected vertical window. A 2D line displays the section and trace only. Comparison and linked sections require one trace per bin.

Project JSON includes bookmarks, processing stages and the **Start from original model** setting. Older projects default to the original model. With the option cleared, processing uses the current processed result if available and otherwise falls back to the original. Recreate prior processing before replaying a chained workflow. Workflow JSON records the application version, sampling interval and units, source choice and ordered stages. Bookmarks are disabled on incompatible survey geometry. Stored volumes are separate from JSON. Run the workstation checks with Node and Playwright using `node tests/workspace.mjs`. The browser regression also runs them.

[Custom geological modeling and trace comparison](geology.md)

### Fill the traps

**Earth → Fill the traps** puts oil and gas where the sands of any detailed earth or grid would hold them. Oil rises through connected sand and stays where every way out first leads down. It fills the sand to that depth, the spill point, or until the column is as tall as the seal can hold. Faults that put sand against shale, salt walls and pinched-out sands make the traps by themselves.

![Traps in tilted rift blocks, full and dry](v10/fill-the-traps.png)

Choose oil, gas, or gas over oil, how many of the largest traps are full, the strength of the seal and the shallowest depth. *Another draw* changes which traps are full, and a click on a trap fills or empties it. The sands take the speed and density they have with that fluid at their depth, so the seismic shows bright spots, flat contacts and changes with offset. The assistant does it too: *Fill the traps with gas over oil*.

The side edges of the model and the sea bed let oil leave. Cells touch through their faces, so a trap depends on the detail of the earth.

### Study a target

**Survey → Study a target** asks every part of the program about one bed and gives one page of answers. Point at a bed, or press *Find the thickest oil or gas*.

![One page about an oil sand](v10/study-a-target.png)

- **Does it show?** Exact traces of the column with the bed and with the rock above it in its place. Seen means more than three times the noise and more than 0.8 times the reflections around it.
- **Can its thickness be read?** Top and base separate at a quarter of the wavelength.
- **Does the fluid show?** The same sand with water instead of oil or gas, and the reflection at its top at every angle (Zoeppritz), with intercept, gradient and class.
- **Is the survey good enough?** Frequency, trace spacing and offsets against what this bed takes.
- **Would an electrical survey help?** The change of a controlled source at the sea bed, for a wide bed in layered rock.
- **Can it be drilled?** A straight well with its pipe, mud and dangers.

**All targets** finds every body of oil, gas and CO₂ in the line or volume and ranks them by size. The chance to see one, and to tell its fluid from water, comes from 60 trials in which speeds are wrong by 3 %, densities by 1.2 %, thickness by 20 % and the noise by a quarter. For the fluid, half of the trials hold water, every trial has its own errors in the sand and its cover, and the amplitude at the top and at 30° decide: 50 % is no better than a guess. In a volume you get the area and the oil or gas in place, with porosity from the density, 72 % of the pores filled, and usual volume factors. Press a row to study that target.

![Every target of a salt basin on a map, with the chance to see each](v10/all-targets.png)

*Save as PDF* and *Save as slides* add the survey and the well for the same target. The assistant does it too: *Study the oil sand*. A right-click on a section offers **Study this bed**.

### Earth to decision

**Survey › Earth to decision** runs every study of the model with one button and lays the answers on one board.

![Traps, targets, volumes, seismic, survey and well of the best target on one board](v10/earth-to-decision.png)

1. **Traps.** A model without oil or gas gets some, where its sands would hold it. A tick fills the traps of other models too.
2. **Targets.** Every body of oil and gas, with the chance that the seismic shows it.
3. **Volumes and risk.** All targets are ranked by volume × chance, by what the seismic shows best, or by volume.
4. **Seismic, survey and well** of the best target.
5. **Shoot and image** the line with the wave equation, if you tick it.

The top of the board says what speaks for and against the target. Click a row of the table to take another target, and a card to open its window with the same target. The report comes as PDF or slides with all figures. Or ask the assistant: *What should I drill?*

### How sure is the depth?

**Interpret › How sure is the depth?** tests whether a trap is still there when the velocity is a little wrong. Seismic gives the time of a surface. Its depth also needs the velocity above, which is known only at wells.

![Chance that each place lies in the trap, and the doubt of the depth around a well](v10/depth-doubt.png)

- **Surface.** The horizons of an earth from the library, the layers of a layered model, or depth surfaces that you loaded. It starts with the one that holds most. Works on lines and volumes.
- **Doubt.** Error of the mean velocity far from wells, the distance within which errors are alike, the error at a well, and the error of picking.
- **Wells.** Click the map to add or remove one, or take the wells of the project. Every draw agrees with them.
- **Is it a trap?** The share of the draws in which each place lies in the trap, and how far the depth can be off.
- **Possible depths** shows some of the draws in section. **How much** shows the rock above the spill point and the depth of the crest in all draws.
- **One more well** marks the place where a well takes away most of the doubt over the trap. *Add the best next well* puts it there.
- **Plan a well at the crest** goes on in *Plan a well*. Save the draws and the map as CSV.

How it works: each draw adds a smooth random error to the depth below the seabed, made to fit the wells by kriging. Then every draw is searched for its spill point, the deepest point of the easiest way out. The edges of the map let oil out, so a trap cut by the edge counts only up to there. Rock volume takes one thickness for the whole bed and holds no porosity or contact; *Volumes and risk* does that. Faults move with the surface and count as open. P90 is the amount that 90 % of the draws exceed.

### Volumes and risk

**Survey › Volumes and risk** turns a target of the model into a range of oil, gas or CO₂, and a chance. It opens from *Study a target* too.

![P90, P50 and P10 of one target, and what drives them](v10/volumes-and-risk.png)

The shape comes from the earth. The sand volume above every depth is counted from the crest, through connected sand, down to the spill point. In a line you give the width across. For the contact, sand in the bed, porosity, saturation, volume factor and recovery you enter a low and a high guess. Nine in ten cases lie above the low one and one in ten above the high one, and 4,000 draws give the curve. The bars show how far each guess moves the answer while the others stay in the middle.

The chance is the product of source and way up, trap and seal, and reservoir. *Chance if seismic shows it* raises it with the share of trials in which the seismic of this model tells the fluid from water. **All together** adds all targets, each there or not on its own, with the chance that all are dry.

**Worth of the seismic** asks what to do with the target: drill now, shoot first and drill only if the seismic shows it, or leave it. Give the worth of a barrel after all costs, and the price of the well and of the survey. How often the seismic is right comes from this model, or from you. A survey is worth what its answer can change: if you would drill in any case, it is worth nothing. The two curves show where that turns. The prices are only starting values.

![Value of drilling now and of shooting first, against how often the seismic is right and against the chance](v10/worth-of-seismic.png)

The first guesses are common values, not measurements. Volume factors of gas follow from hydrostatic pressure and 30 °C per km. Targets that share a source or seal are not independent, so the sum is then too narrow. This is a tool for models and teaching, not a statement of reserves.

### Survey for a target

**Survey → Survey for a target** starts from what you want to see. Point at a place on the section, or press *Find the thickest oil or gas*, and say how thin a bed you must separate and which angles you need. The program traces rays through the rocks above it and gives the peak frequency, the farthest offset, the spacing of receivers and shots, how far the line must reach past the target, the record length and the depth of the source below the sea.

![Rays to an oil sand and the line it needs](v10/survey-for-target.png)

*Put it into the shots* fills in the wave equation window, *Put it into the prestack line* does the same there, and *Use its wavelet* changes the model. A right-click on any section offers **Survey for this point**, and the assistant answers *Design a survey for a 15 m sand*.

Frequency: a bed of thickness d separates at v / (4 d), lowered where attenuation takes those frequencies, with 40 dB as the limit. Bins: v / (4 f sin dip). Line: the larger of the reach of the steepest bed and the Fresnel zone.

### Long lines: the earth around each shot

In the wave equation window, **Only the earth around each shot** gives every shot its own piece of the model, as wide as its spread plus the distance you set. Results are the same as with the whole model as long as the waves of interest stay inside the piece. Long lines run several times faster, and higher frequencies fit.

### Survey designer · 6.1.69

Open Survey geometry → Survey designer on a layered Earth model. Choose a 2D line or 3D block, or edit the current acquisition grid. Set the minimum velocity, highest useful frequency, maximum dip, safety factor and volume budget. Use recommended spacing updates the proposed bins and the active vertical interval. Time designs keep the sample count, so check the resulting record duration. Apply design uses the current Live or manual generation setting. Cancel leaves the main grid untouched.

For zero-offset reflections, the lateral spacing target is v / (4 f sin(dip) S), the depth target is v / (4 f S), and the time target in milliseconds is 500 / (f S), where S is the safety factor. These bounds are screening estimates for constant velocity. The budget covers one float32 stack, excluding processing overhead. The depth estimate uses the current extent until Apply checks the proposed model. Local profiles save the active survey and target fields in this browser. Select the matching time or depth domain before loading a profile. Existing coordinates, geology and wavelet settings are preserved.

### SEG-Y tools

**Results → SEG-Y tools** reads local SEG-Y files: line index, inline and crossline sections, trace statistics, a 3D volume, trace conditioning, spectral Q and sparse inversion. [See the guide](labs/README.md#seg-y-tools).

Run numerical checks with `node tests/quantitative.mjs`. Run the integration test with `node tests/science-labs.mjs` with Playwright installed.
