const regionalBathymetrySource = Object.freeze({
    id: 'emodnet-dtm-2024-north-sea-v1',
    title: 'EMODnet Digital Bathymetry (DTM 2024)',
    provider: 'EMODnet Bathymetry Consortium',
    url: 'https://doi.org/10.12770/cf51df64-56f9-4a99-b1aa-36b8d7b743a1',
    service: 'https://ows.emodnet-bathymetry.eu/wcs',
    coverage: 'emodnet__mean',
    retrieved: '2026-12-08',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    kind: 'Published gridded compilation of survey, composite and gap-fill data',
    crs: 'EPSG:4326',
    datum: 'LAT',
    unit: 'm',
    convention: 'Elevation positive up',
    processing: 'Regional subset, nearest-neighbor resampling to 0.01°, decimetre quantization and offshore bilinear interpolation',
    extent: [2, 51, 8, 56]
});
let regionalWorkspaceActive = false;
const regionalDefaultId = 'dutch-north-sea';
const regionalEtopoSource = Object.freeze({
    id:'noaa-etopo-2022-v1-regional',
    title:'NOAA ETOPO 2022 Global Relief Model',
    provider:'NOAA National Centers for Environmental Information',
    url:'https://doi.org/10.25921/fd45-gt74',
    sourceGrid:'ETOPO_2022_v1_60s_N90W180_surface.tif',
    retrieved:'2026-12-08',
    license:'CC0 1.0',
    licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/',
    kind:'Published gridded compilation of topography and bathymetry',
    crs:'EPSG:4326', verticalCrs:'EPSG:3855', datum:'EGM2008', unit:'m', convention:'Elevation positive up',
    processing:'Nearest-neighbor resampling to 2.5 arc minutes, quantization to metres, coastal masking and offshore bilinear interpolation'
});
const regionalRegions = {
    [regionalDefaultId]:{name:'Dutch North Sea',group:'EMODnet · higher resolution',extent:regionalBathymetrySource.extent,
        nx:600,ny:500,survey:[4.02,53.02,4.08,53.06],payload:regionalBathymetryPayload},
    ...etopoRegions
};
let regionalState = {enabled:false,survey:null,horizons:[],top:[2000,1100,2],bathymetry:null};
const regionalBathymetryCache = new Map(), regionalBathymetryJobs = new Map();

function regionalGet(id) {
    if (!Object.hasOwn(regionalRegions,id)) throw Error('Unknown regional survey.');
    return regionalRegions[id];
}

function regionalSource(id) {
    const {extent,sha256} = regionalGet(id);
    return id === regionalDefaultId ? regionalBathymetrySource : {...regionalEtopoSource,extent,sha256};
}

async function regionalLoadBathymetry(id = regionalDefaultId) {
    const cached = regionalBathymetryCache.get(id);
    if (cached) return cached;
    const job = regionalBathymetryJobs.get(id);
    if (job) return job;
    const {extent,payload,nx,ny} = regionalGet(id);
    const promise = (async () => {
        studioCheckAllocation(nx*ny*10,'Regional bathymetry');
        const compressed = Uint8Array.from(atob(payload), c => c.charCodeAt(0));
        const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
        const bytes = await new Response(stream).arrayBuffer();
        if (bytes.byteLength !== nx*ny*2) throw Error('Invalid bundled bathymetry');
        const scale = id === regionalDefaultId ? .1 : 1;
        const view = new DataView(bytes), values = new Float32Array(nx*ny);
        for (let i=0;i<values.length;i++) {
            const value = view.getInt16(i*2,true);
            values[i] = value === -32768 ? NaN : value*scale;
        }
        const [w,s,e,n] = extent, dx=(e-w)/nx,dy=(n-s)/ny;
        const grid = {x0:w+dx/2,y0:s+dy/2,dx,dy,nx,ny,values};
        regionalBathymetryCache.set(id,grid);
        if (regionalBathymetryCache.size>2) regionalBathymetryCache.delete(regionalBathymetryCache.keys().next().value);
        return grid;
    })();
    regionalBathymetryJobs.set(id,promise);
    try {
        return await promise;
    } finally {
        regionalBathymetryJobs.delete(id);
    }
}

function regionalCrs(zone,south) {
    return 'EPSG:'+(south?'327':'326')+String(zone).padStart(2,'0');
}

// WGS 84 transverse Mercator series for the North Sea, with UTM scale and false easting.
function regionalUtm(lon, lat, zone, south = lat < 0) {
    const rad = Math.PI / 180, phi = lat * rad;
    const e = .0066943799901413165, ep = e / (1 - e), sin = Math.sin(phi), cos = Math.cos(phi);
    const n = 6378137 / Math.sqrt(1 - e * sin ** 2), t = Math.tan(phi) ** 2, c = ep * cos ** 2;
    const a = (lon - (zone * 6 - 183)) * rad * cos;
    const m = 6378137 * ((1 - e/4 - 3*e**2/64 - 5*e**3/256) * phi
        - (3*e/8 + 3*e**2/32 + 45*e**3/1024) * Math.sin(2*phi)
        + (15*e**2/256 + 45*e**3/1024) * Math.sin(4*phi) - 35*e**3/3072 * Math.sin(6*phi));
    return [
        500000 + .9996 * n * (a + (1-t+c)*a**3/6 + (5-18*t+t*t+72*c-58*ep)*a**5/120),
        (south?10000000:0) + .9996 * (m + n*Math.tan(phi)*(a*a/2 + (5-t+9*c+4*c*c)*a**4/24 + (61-58*t+t*t+600*c-330*ep)*a**6/720))
    ];
}

function regionalLonLat(x, y, zone, south = false) {
    const e = .0066943799901413165, ep = e / (1-e), root = (1-Math.sqrt(1-e))/(1+Math.sqrt(1-e));
    const u = (y-(south?10000000:0)) / (.9996 * 6378137 * (1-e/4-3*e**2/64-5*e**3/256));
    const phi = u + (3*root/2-27*root**3/32)*Math.sin(2*u) + (21*root**2/16-55*root**4/32)*Math.sin(4*u)
        + 151*root**3/96*Math.sin(6*u) + 1097*root**4/512*Math.sin(8*u);
    const cos = Math.cos(phi), sin = Math.sin(phi), tan = Math.tan(phi), t = tan*tan, c = ep*cos*cos;
    const n = 6378137 / Math.sqrt(1-e*sin*sin), r = n*(1-e)/(1-e*sin*sin);
    const d = (x-500000)/(n*.9996), deg = 180/Math.PI;
    return [
        zone*6-183 + deg/cos*(d-(1+2*t+c)*d**3/6+(5-2*c+28*t-3*c*c+8*ep+24*t*t)*d**5/120),
        deg*(phi-n*tan/r*(d*d/2-(5+3*t+10*c-4*c*c-9*ep)*d**4/24+(61+90*t+298*c+45*t*t-252*ep-3*c*c)*d**6/720))
    ];
}

function regionalSample(g, x, y, ocean = false) {
    let u = (x-g.x0)/g.dx, v = (y-g.y0)/g.dy;
    if (u < -1e-7 || u > g.nx-1+1e-7 || v < -1e-7 || v > g.ny-1+1e-7) return NaN;
    u = Math.max(0, Math.min(g.nx-1, u));
    v = Math.max(0, Math.min(g.ny-1, v));
    const i = Math.min(g.nx-2, Math.floor(u)), j = Math.min(g.ny-2, Math.floor(v));
    const a = u-i, b = v-j, k = j*g.nx+i;
    const values = [g.values[k], g.values[k+1], g.values[k+g.nx], g.values[k+g.nx+1]];
    const weights = [(1-a)*(1-b), a*(1-b), (1-a)*b, a*b];
    let result = 0;
    for (let q = 0; q < 4; q++) {
        if (weights[q] <= 1e-9) continue;
        if (!Number.isFinite(values[q]) || (ocean && values[q] >= 0)) return NaN;
        result += weights[q]*values[q];
    }
    return result;
}

function regionalColumn(c, x, y) {
    const {bathymetry, zone, south, horizons, top} = c.regional;
    const {mx, my, il, xl} = geom(c, x, y, 0);
    const [lon, lat] = regionalLonLat(mx, my, zone, south);
    const location = () => 'inline '+il+', crossline '+xl
        +' ('+lon.toFixed(4)+'°, '+lat.toFixed(4)+'°)';
    const mapDepth = -regionalSample(bathymetry, lon, lat, true);
    if (!(mapDepth > 0)) throw Error('No offshore bathymetry coverage at '+location()+'. Move or shrink the survey.');
    const water=c.regional.seabed?.mode==='constant'?c.regional.seabed.depth:mapDepth;
    const bounds = [];
    let last = water, lastTime = 2*water/1500, interval = top;
    const measure = (horizon, last, lastTime, interval) => {
        const xy = horizon.crs === 'EPSG:4326' ? [lon,lat]
            : horizon.crs === regionalCrs(zone,south) ? [mx,my]
                : regionalUtm(lon,lat,Number(horizon.crs.slice(-2)),horizon.crs.startsWith('EPSG:327'));
        const value = regionalSample(horizon.grid, ...xy);
        if (!Number.isFinite(value)) throw Error('Horizon "'+horizon.name+'" has no coverage at '+location()+'.');
        return horizon.reference === 'below-seabed' ? water + value
            : horizon.reference.endsWith('-TWT') ? last + (value-lastTime)*interval[0]/2 : value;
    };
    // Beds of the geological column share the interval above the first real horizon.
    const beds = c.regional.strata && horizons[0]?.virtual ? horizons.findIndex(h=>!h.virtual) : 0;
    const base = beds ? measure(horizons[beds],last,lastTime,interval) : 0;
    const shares = beds ? regionalStrataAt(c.regional.strata,mx,my) : null;
    for (let k = 0; k < horizons.length; k++) {
        const horizon = horizons[k];
        const z = k < beds ? water + (base-water)*shares[k] : k === beds && beds ? base : measure(horizon,last,lastTime,interval);
        if (!(z > last + 1e-5)) throw Error('Horizon "'+horizon.name+'" meets or crosses the preceding surface at '+location()+'.');
        if (z > 30000) throw Error('Horizon "'+horizon.name+'" exceeds 30 km depth at '+location()+'.');
        lastTime += 2*(z-last)/interval[0];
        bounds.push(z);
        last = z;
        interval = horizon.below;
    }
    // Faults move the surfaces after they are placed, and depth uncertainty stretches them. Order and the seabed are kept.
    if (c.customFaults?.length || c.regional.stretch) {
        last = water; lastTime = 2*water/1500;
        bounds.forEach((bound,k) => {
            let z = water+(bound-water)*(c.regional.stretch || 1);
            for (const f of c.customFaults || []) {
                const d = faultDistance(f,x*c.dx,y*c.dy,z);
                if (f.width > 0) z += f.throw*(.5+.5*Math.tanh(d/f.width));
                else if (d > 0) z += f.throw;
            }
            bounds[k] = Math.max(last+1,z);
            lastTime += 2*(bounds[k]-last)/(k ? horizons[k-1].below : top)[0];
            last = bounds[k];
        });
    }
    return {x, y, water, bounds, bottom: last, bottomTwt: lastTime, bodies: []};
}

async function regionalScan(c, isCurrent, onProgress) {
    const bins = c.nx*c.ny;
    const {top,horizons}=c.regional;
    const impedance=material=>material[0]*material[2];
    let above=top;
    const intervals=horizons.map(horizon=>{
        const upper=impedance(above), lower=impedance(horizon.below);
        above=horizon.below;
        return {base:horizon.name,bed:!!horizon.virtual&&!horizon.end,minThickness:Infinity,maxThickness:0,totalThickness:0,
            normalIncidenceRc:(lower-upper)/(lower+upper)};
    });
    const qc = {bins, minWater:Infinity, maxWater:0, maxPrimaryTwt:0, intervals};
    let maxDepth=0, stamp=performance.now();
    for (let i=0;i<bins;i++) {
        const column=regionalColumn(c,i%c.nx,Math.floor(i/c.nx));
        qc.minWater=Math.min(qc.minWater,column.water);
        qc.maxWater=Math.max(qc.maxWater,column.water);
        const bottomTime=(c.geoMode==='custom'||materialCells(c))&&column.bounds.length
            ?eventList(c,column.x,column.y).at(-1)[0]:column.bottomTwt;
        qc.maxPrimaryTwt=Math.max(qc.maxPrimaryTwt,bottomTime);
        maxDepth=Math.max(maxDepth,column.bottom);
        let previous=column.water;
        for(let k=0;k<intervals.length;k++){
            const summary=intervals[k], depth=column.bounds[k], thickness=depth-previous;
            if(summary.bed)continue;
            summary.minThickness=Math.min(summary.minThickness,thickness);
            summary.maxThickness=Math.max(summary.maxThickness,thickness);
            summary.totalThickness+=thickness;
            previous=depth;
        }
        if ((i%32)===31 && performance.now()-stamp>=12) {
            onProgress((i+1)/bins);
            await new Promise(resolve=>setTimeout(resolve,0));
            if (!isCurrent()) return null;
            stamp=performance.now();
        }
    }
    qc.intervals=intervals.filter(q=>!q.bed).map(({totalThickness,bed,...summary})=>({...summary,meanThickness:totalThickness/bins}));
    c.regional.qc=qc;
    const dz=c.dz>0?c.dz:5;
    return Math.ceil((maxDepth+150)/dz)*dz;
}

function regionalTimeSamples(c) {
    const required=Math.ceil((c.regional.qc.maxPrimaryTwt+waveHalf(c))*1000/c.dt)+1;
    if (required>65535) {
        throw Error('Regional primaries and wavelet require '+required.toLocaleString()
            +' samples, above the SEG-Y limit of 65,535. Increase the time sample interval.');
    }
    return Math.max(c.ns,required);
}

function regionalEvents(c, col) {
    let t = 2*col.water/1500, last = col.water, v2 = t*1500**2;
    let [vp, , rho] = c.regional.top;
    return col.bounds.map((z, k) => {
        const [next, , density] = c.regional.horizons[k].below;
        const dt = 2*(z-last)/vp, rc = (next*density-vp*rho)/(next*density+vp*rho);
        t += dt;
        v2 += dt*vp*vp;
        const event = [t, rc, z, vp, Math.sqrt(v2/t), t];
        last = z;
        vp = next;
        rho = density;
        return event;
    });
}

const regionalPublishedName = 'Base of sediment · GlobSed';

async function regionalPublishedHorizon(regionId) {
    if (!Object.hasOwn(globSedRegions,regionId)) throw Error('GlobSed has no complete grid for the default survey in this region.');
    const {x0,y0,dx,dy,nx,ny,sha256,payload} = globSedRegions[regionId];
    studioCheckAllocation(nx*ny*48,'Published horizon');
    const compressed=Uint8Array.from(atob(payload),c=>c.charCodeAt(0));
    const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
    const bytes=await new Response(stream).arrayBuffer();
    if(bytes.byteLength!==nx*ny*2)throw Error('Invalid bundled GlobSed horizon');
    const view=new DataView(bytes);
    const values=Array.from({length:nx*ny},(_,i)=>{
        const depth=view.getInt16(i*2,true);
        return depth>0?depth:null;
    });
    const horizon=regionalHorizon({
        name:regionalPublishedName,crs:'EPSG:4326',reference:'below-seabed',unit:'m',
        source:{kind:'estimated',provider:'Straume et al. (2019) · GlobSed',
            reference:'https://doi.org/10.25921/xs0z-z845',
            license:'CC0 1.0 · https://creativecommons.org/publicdomain/zero/1.0/',
            processing:'GlobSed_v2.nc from the authors’ download linked by NOAA. Native 5 arc-minute cells cropped and quantized to 1 m. Positive sediment thickness gives estimated base depth below the local seabed. Non-positive and missing values are masked. Source subset SHA-256: '+sha256},
        grid:{x0,y0,dx,dy,nx,ny,values},
        below:[4500,2400,2.55]
    });
    return {...horizon,regionId};
}

async function regionalMeanHorizon(c, published, isCurrent) {
    const {zone,south,regionId}=c.regional;
    const bins=c.nx*c.ny;
    let sum=0, covered=0, stamp=performance.now();
    for(let index=0;index<bins;index++){
        const {mx,my}=geom(c,index%c.nx,Math.floor(index/c.nx),0);
        const thickness=regionalSample(published.grid,...regionalLonLat(mx,my,zone,south));
        if(Number.isFinite(thickness)&&thickness>0){
            sum+=thickness;
            covered++;
        }
        if((index%64)===63&&performance.now()-stamp>=12){
            await new Promise(resolve=>setTimeout(resolve,0));
            if(!isCurrent())return null;
            stamp=performance.now();
        }
    }
    if(!covered)throw Error('GlobSed has no valid sediment thickness samples along this survey.');
    const mean=Math.fround(sum/covered);
    const [west,southBound,east,north]=regionalGet(regionId).extent;
    const analogue=regionalHorizon({
        ...published,
        source:{...published.source,kind:'analogue',
            processing:'Constant sediment thickness below the local seabed. Mean '+mean.toFixed(1)+' m from '
                +covered+' of '+bins+' survey bins with valid bilinear GlobSed samples. Missing samples excluded. '
                +published.source.processing},
        grid:{x0:west,y0:southBound,dx:east-west,dy:north-southBound,nx:2,ny:2,values:[mean,mean,mean,mean]}
    });
    return {horizon:{...analogue,regionId},mean,covered,bins};
}

const regionalDgmSource = 'https://www.nlog.nl/en/dgm-deep-v5-and-offshore';

async function regionalDgmHorizon(code, depthOffset) {
    if(!Object.hasOwn(regionalDgmSurfaces,code))throw Error('Choose a DGM-deep horizon.');
    if(!Number.isFinite(depthOffset))throw Error('Enter the verified correction from depth below NAP to depth below LAT.');
    const {name,sourceGrid,sha256,payload,...grid}=regionalDgmSurfaces[code];
    studioCheckAllocation(grid.nx*grid.ny*48,'DGM-deep horizon');
    const compressed=Uint8Array.from(atob(payload),character=>character.charCodeAt(0));
    const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
    const bytes=await new Response(stream).arrayBuffer();
    if(bytes.byteLength!==grid.nx*grid.ny*2)throw Error('Invalid bundled DGM-deep horizon.');
    const view=new DataView(bytes);
    const values=Array.from({length:grid.nx*grid.ny},(_,index)=>{
        const depth=view.getInt16(index*2,true);
        const adjusted=depth+depthOffset;
        return depth===-32768||adjusted<=0||adjusted>30000?null:adjusted;
    });
    const properties={NU:[2500,1300,2.2],CK:[3000,1550,2.3],RB:[4100,2250,2.5],ZE:[4300,2350,2.55]};
    return {...regionalHorizon({
        name:name+' · DGM-deep V5',crs:'EPSG:4326',reference:'LAT-depth',unit:'m',
        source:{kind:'interpreted',provider:'TNO / NLOG.NL · DGM-deep V5',reference:regionalDgmSource,
            license:'NLOG.NL source attribution · https://www.nlog.nl/en/disclaimer',
            processing:sourceGrid+'; ED50 / UTM 31N reprojected and sampled to 0.02° WGS 84; '
                +'NAP elevations converted to positive-down depths in metres; user-supplied depth offset '
                +depthOffset+' m added to reference LAT. Decoded subset SHA-256: '+sha256},
        grid:{...grid,values},below:properties[code]
    }),regionId:regionalDefaultId};
}

function regionalInterval(values) {
    if (!Array.isArray(values) || values.length !== 3 || !values.every(Number.isFinite)) throw Error('Provide Vp, Vs and density for each interval.');
    const [vp, vs, rho] = values;
    if (vp < 340 || vp > 12000 || vs <= 0 || vs >= vp*Math.sqrt(.75) || rho < .1 || rho > 5) {
        throw Error('Interval requires Vp 340–12000 m/s, positive Vs below √¾ Vp, and density 0.1–5 g/cm³.');
    }
    return values.slice();
}

function regionalHorizon(input) {
    if (!input || typeof input !== 'object') throw Error('Invalid horizon object.');
    const {crs, reference, unit, grid: g, source} = input;
    const clean = (value, label, limit = 250) => {
        if (typeof value !== 'string' || !value.trim() || value.length > limit) throw Error('Provide a valid ' + label + '.');
        return value.trim();
    };
    const name = clean(input.name, 'horizon name', 100);
    if (crs !== 'EPSG:4326' && !/^EPSG:32[67](0[1-9]|[1-5][0-9]|60)$/.test(crs)) throw Error('Horizon CRS must be EPSG:4326 or a WGS 84 UTM CRS.');
    const time = typeof reference === 'string' && reference.endsWith('-TWT');
    if (!['LAT-depth','below-seabed','LAT-TWT','EGM2008-depth','EGM2008-TWT'].includes(reference) || !(time ? ['s','ms'] : ['m','ft']).includes(unit)) {
        throw Error('Set a supported vertical reference and unit.');
    }
    if (!source || !['interpreted', 'estimated', 'analogue', 'synthetic', 'unspecified'].includes(source.kind)) throw Error('Specify the horizon source classification.');
    const metadata = {
        kind: source.kind,
        provider: clean(source.provider, 'provider'),
        reference: clean(source.reference, 'source citation, DOI or URL', 600),
        license: clean(source.license, 'license or rights statement'),
        processing: clean(source.processing, 'processing history', 600)
    };
    if (!g || ![g.x0,g.y0,g.dx,g.dy].every(Number.isFinite) || g.dx <= 0 || g.dy <= 0
        || ![g.nx,g.ny].every(n => Number.isInteger(n) && n >= 2) || g.nx*g.ny > 100000
        || !Array.isArray(g.values) || g.values.length !== g.nx*g.ny) throw Error('Use a regular grid with 2 or more samples on both axes and at most 100,000 nodes.');
    const x1 = g.x0 + (g.nx-1)*g.dx, y1 = g.y0 + (g.ny-1)*g.dy;
    if (crs === 'EPSG:4326' && (g.x0 < -180 || x1 > 180 || g.y0 < -90 || y1 > 90)) throw Error('Invalid longitude or latitude extent.');
    if (crs !== 'EPSG:4326' && (g.x0 < 100000 || x1 > 900000 || g.y0 < 0 || y1 > 10000000)) throw Error('Invalid UTM extent.');
    const factor = unit === 'ft' ? .3048 : unit === 'ms' ? .001 : 1;
    const canonical = input.normalized === true;
    let count = 0;
    const values = Float32Array.from(g.values, item => {
        if (item === null) return NaN;
        if (!Number.isFinite(item)) throw Error('Grid values must be numbers or null (no data).');
        const value = item * (canonical ? 1 : factor);
        if (value <= 0 || value > (time ? 60 : 30000)) throw Error('Expected positive down depths ≤30 km or positive two-way times ≤60 s.');
        count++;
        return value;
    });
    if (!count) throw Error('Horizon has no valid samples.');
    return {name, crs, reference, unit, source: metadata, normalized: true, included: input.included !== false,
        grid: {x0:g.x0,y0:g.y0,dx:g.dx,dy:g.dy,nx:g.nx,ny:g.ny,values}, below: regionalInterval(input.below)};
}

function regionalProjectRecord(state = regionalState) {
    if (!state.enabled && !state.survey && !state.horizons.length) return undefined;
    const {enabled,survey,horizons,top} = state;
    const seabed=regionalSeabed(state.seabed);
    const bathymetrySource = regionalSource(survey?.regionId ?? regionalDefaultId);
    return {enabled,survey,top,seabed,strata:{on:regionalStrataOn(state),regions:state.strata?.regions??{}},rock:true,version:2,bathymetryId:bathymetrySource.id,bathymetrySource:regionalSeabedSource(bathymetrySource,seabed),
        horizons:horizons.map(h=>({...h,grid:{...h.grid,values:Array.from(h.grid.values,v=>Number.isFinite(v)?v:null)}}))};
}

function regionalSelection(bounds, regionId = regionalDefaultId, line = 'diagonal') {
    if (!Array.isArray(bounds) || bounds.length !== 4 || !bounds.every(Number.isFinite)) throw Error('Provide four numeric survey bounds.');
    const [west,south,east,north] = bounds;
    const {extent,nx,ny} = regionalGet(regionId);
    const [w,s,e,n] = extent, dx=(e-w)/(2*nx), dy=(n-s)/(2*ny);
    if (west < w+dx || east > e-dx || south < s+dy || north > n-dy || (line==='endpoints'?Math.hypot(east-west,north-south)<.00001:east-west<.001) || north < south) {
        throw Error(line==='endpoints'?'Choose two distinct line endpoints inside the map.':'Choose ordered survey bounds inside the map and an east–west span of at least 0.001°.');
    }
    if (south < 0 && north >= 0) throw Error('Keep the survey within one UTM hemisphere.');
    return {regionId,bounds:bounds.slice(),zone:1+Math.floor(((west+east)/2+180)/6),south:south<0,line};
}

function regionalLineSelection(endpoints, regionId) {
    if(!Array.isArray(endpoints)||endpoints.length!==4||!endpoints.every(Number.isFinite)) {
        throw Error('Enter longitude and latitude for both line endpoints.');
    }
    const [x0,y0,x1,y1]=endpoints;
    const bounds=[Math.min(x0,x1),Math.min(y0,y1),Math.max(x0,x1),Math.max(y0,y1)];
    return {...regionalSelection(bounds,regionId,'endpoints'),endpoints:endpoints.slice()};
}

function regionalReadProject(record) {
    if (record === undefined) return {enabled:false,survey:null,horizons:[],top:[2000,1100,2],bathymetry:null};
    if (!record || ![1,2].includes(record.version) || !Array.isArray(record.horizons)
        || record.horizons.length>12 || typeof record.enabled !== 'boolean') throw Error('Unsupported regional project.');
    const id = record.version===1 ? regionalDefaultId : record.survey?.regionId ?? regionalDefaultId;
    if (record.bathymetryId !== regionalSource(id).id) throw Error('Unsupported regional bathymetry version.');
    let survey=null;
    if(record.survey){
        survey=record.survey.line==='endpoints'?regionalLineSelection(record.survey.endpoints,id)
            :regionalSelection(record.survey.bounds,id,record.survey.line==='diagonal'?'diagonal':'centerline');
    }
    if (record.enabled && !survey) throw Error('Regional project needs a geographic survey.');
    const horizons = record.horizons.map(h=>{
        const regionId = record.version===1 ? regionalDefaultId : h?.regionId ?? id;
        regionalGet(regionId);
        return {...regionalHorizon(h),regionId};
    });
    if (new Set(horizons.map(h=>h.regionId+'\n'+h.name)).size !== horizons.length) throw Error('Horizon names must be unique within a region.');
    return {enabled:record.enabled,survey,horizons,top:regionalInterval(record.top),seabed:regionalSeabed(record.seabed),strata:regionalStrataRead(record.strata),bathymetry:null};
}

function regionalSeabed(input) {
    if (input===undefined || input===null || input.mode==='published') return {mode:'published'};
    if (input.mode==='constant' && Number.isFinite(input.depth) && input.depth>=.1 && input.depth<=12000) {
        return {mode:'constant',depth:input.depth};
    }
    throw Error('Enter a constant seabed depth from 0.1 to 12,000 m.');
}

function regionalSeabedSource(source,seabed) {
    if (seabed.mode==='published') return source;
    return {title:'User-assigned constant seabed',kind:'Modeled',datum:source.datum,unit:'m',
        depth:seabed.depth,convention:'Depth positive down',coverageMask:source};
}

function regionalConfiguration(c) {
    if (!regionalState.enabled) return;
    if (c.importGrid) throw Error('Clear the imported Vp grid before using a regional model.');
    const {bathymetry,survey,top} = regionalState;
    if (!bathymetry || !survey) throw Error('Apply a geographic survey first.');
    const {regionId,zone,south} = survey, source = regionalSource(regionId);
    const horizons = regionalState.horizons.filter(h=>h.included&&h.regionId===regionId);
    for (const h of horizons) {
        if (h.reference!=='below-seabed' && !h.reference.startsWith(source.datum+'-')) {
            throw Error('Horizon "'+h.name+'" must use '+source.datum+' or below-seabed depths for this region.');
        }
        if(h.crs!=='EPSG:4326' && h.crs.startsWith('EPSG:327')!==south) {
            throw Error('Horizon "'+h.name+'" and survey must use the same UTM hemisphere.');
        }
    }
    const seabed=regionalSeabed(regionalState.seabed);
    c.regional = regionalStrataApply({bathymetry,regionId,source:regionalSeabedSource(source,seabed),seabed,zone,south,horizons,top},regionalState,survey);
    c.layers = c.regional.horizons.map((h,i)=>[i+1,h.below[0],h.below[2],h.below[1]]);
    c.structure = regionalGet(regionId).name+' regional';
    c.overridePreset = false;
    c.water = 0;
    if(c.geoMode!=='custom'){c.geoMode = 'seismic';c.customBodies=[];}
}

function regionalManifest(c) {
    const {zone,south,top,source,regionId,strata} = c.regional, horizons = c.regional.horizons.filter(h=>!h.virtual);
    const bounds = [[0,0],[c.nx-1,0],[c.nx-1,c.ny-1],[0,c.ny-1]].map(([x,y]) => {
        const g = geom(c,x,y,0);
        return regionalLonLat(g.mx,g.my,zone,south);
    });
    return {
        survey: {regionId,region:regionalGet(regionId).name,crs:regionalCrs(zone,south), unit:'m', geographicCrs:'EPSG:4326', geographicCorners:bounds,
            x0:c.x0,y0:c.y0,azimuth:c.az,nx:c.nx,ny:c.ny,dx:c.dx,dy:c.dy},
        bathymetry: source,
        ...(c.regional.qc ? {surveyQc:c.regional.qc} : {}),
        horizons: horizons.map(({grid, ...h}) => ({...h, grid: {...grid, values:undefined}, normalizedUnit:h.reference.endsWith('-TWT') ? 's' : 'm'})),
        ...(strata ? {geologicalColumn:{kind:'Synthetic',note:'Simplified column for the setting. Not well data or a published interpretation.',thicknessAtCentre:strata.thickness,...strata.column,
            beds:[{name:strata.column.units[0].name,properties:top},...c.regional.horizons.filter(h=>h.virtual).map(h=>({topOf:h.name,properties:h.below}))]}} : {}),
        intervals: {kind:'User-assigned model parameters', method:'Piecewise constant between gridded interfaces',
            units:['m/s','m/s','g/cm³'], order:['Vp','Vs','density'], belowSeabed:top,
            belowHorizons:horizons.map(h => ({name:h.name, properties:h.below}))},
        outputs: {seismic:'Synthetic convolutional response', depthDatum:source.datum, depthUnit:'m', travelTimeUnit:'s'}
    };
}
