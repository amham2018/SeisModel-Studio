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
let regionalState = {enabled: false, survey: null, horizons: [], top: [2000, 1100, 2]};
let regionalBathymetry = null;
let regionalBathymetryJob = null;

async function regionalLoadBathymetry() {
    if (regionalBathymetry) return regionalBathymetry;
    regionalBathymetryJob ??= (async () => {
        studioCheckAllocation(3000000, 'Regional bathymetry');
        const compressed = Uint8Array.from(atob(regionalBathymetryPayload), c => c.charCodeAt(0));
        const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
        const bytes = await new Response(stream).arrayBuffer();
        if (bytes.byteLength !== 600 * 500 * 2) throw Error('Invalid bundled bathymetry');
        const view = new DataView(bytes);
        const values = new Float32Array(600 * 500);
        for (let i = 0; i < values.length; i++) {
            const value = view.getInt16(i * 2, true);
            values[i] = value === -32768 ? NaN : value / 10;
        }
        regionalBathymetry = {x0: 2.005, y0: 51.005, dx: .01, dy: .01, nx: 600, ny: 500, values};
        return regionalBathymetry;
    })();
    try {
        return await regionalBathymetryJob;
    } finally {
        regionalBathymetryJob = null;
    }
}

// WGS 84 transverse Mercator series for the North Sea, with UTM scale and false easting.
function regionalUtm(lon, lat, zone) {
    const rad = Math.PI / 180, phi = lat * rad;
    const e = .0066943799901413165, ep = e / (1 - e), sin = Math.sin(phi), cos = Math.cos(phi);
    const n = 6378137 / Math.sqrt(1 - e * sin ** 2), t = Math.tan(phi) ** 2, c = ep * cos ** 2;
    const a = (lon - (zone * 6 - 183)) * rad * cos;
    const m = 6378137 * ((1 - e/4 - 3*e**2/64 - 5*e**3/256) * phi
        - (3*e/8 + 3*e**2/32 + 45*e**3/1024) * Math.sin(2*phi)
        + (15*e**2/256 + 45*e**3/1024) * Math.sin(4*phi) - 35*e**3/3072 * Math.sin(6*phi));
    return [
        500000 + .9996 * n * (a + (1-t+c)*a**3/6 + (5-18*t+t*t+72*c-58*ep)*a**5/120),
        .9996 * (m + n*Math.tan(phi)*(a*a/2 + (5-t+9*c+4*c*c)*a**4/24 + (61-58*t+t*t+600*c-330*ep)*a**6/720))
    ];
}

function regionalLonLat(x, y, zone) {
    const e = .0066943799901413165, ep = e / (1-e), root = (1-Math.sqrt(1-e))/(1+Math.sqrt(1-e));
    const u = y / (.9996 * 6378137 * (1-e/4-3*e**2/64-5*e**3/256));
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
    const {bathymetry, zone, horizons, top} = c.regional;
    const {mx, my} = geom(c, x, y, 0);
    const [lon, lat] = regionalLonLat(mx, my, zone);
    const water = -regionalSample(bathymetry, lon, lat, true);
    if (!(water > 0)) throw Error('No offshore EMODnet depth at ' + lon.toFixed(4) + '°, ' + lat.toFixed(4) + '°.');
    const bounds = [];
    let last = water, lastTime = 2*water/1500, interval = top;
    for (const horizon of horizons) {
        const xy = horizon.crs === 'EPSG:4326' ? [lon, lat]
            : Number(horizon.crs.slice(-2)) === zone ? [mx, my] : regionalUtm(lon, lat, Number(horizon.crs.slice(-2)));
        const value = regionalSample(horizon.grid, ...xy);
        if (!Number.isFinite(value)) throw Error('Horizon "' + horizon.name + '" has no coverage at ' + lon.toFixed(4) + '°, ' + lat.toFixed(4) + '°.');
        const z = horizon.reference === 'below-seabed' ? water + value
            : horizon.reference === 'LAT-TWT' ? last + (value-lastTime)*interval[0]/2 : value;
        if (!(z > last + 1e-5) || z > 30000) throw Error('Horizon "' + horizon.name + '" crosses the preceding surface or exceeds 30 km.');
        lastTime += 2*(z-last)/interval[0];
        bounds.push(z);
        last = z;
        interval = horizon.below;
    }
    return {x, y, water, bounds, bottom: last, bodies: []};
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
    if (!['EPSG:4326', 'EPSG:32631', 'EPSG:32632'].includes(crs)) throw Error('Horizon CRS must be EPSG:4326, EPSG:32631 or EPSG:32632.');
    const time = reference === 'LAT-TWT';
    if (!['LAT-depth', 'below-seabed', 'LAT-TWT'].includes(reference) || !(time ? ['s','ms'] : ['m','ft']).includes(unit)) {
        throw Error('Set a supported vertical reference and unit.');
    }
    if (!source || !['interpreted', 'estimated', 'synthetic', 'unspecified'].includes(source.kind)) throw Error('Specify the horizon source classification.');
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
    return {...state, version: 1, bathymetryId: regionalBathymetrySource.id, bathymetrySource: regionalBathymetrySource,
        horizons: state.horizons.map(h => ({...h, grid: {...h.grid, values: Array.from(h.grid.values, value => Number.isFinite(value) ? value : null)}}))};
}

function regionalSelection(bounds) {
    if (!Array.isArray(bounds) || bounds.length !== 4 || !bounds.every(Number.isFinite)) throw Error('Provide four numeric survey bounds.');
    const [west, south, east, north] = bounds;
    const [w, s, e, n] = regionalBathymetrySource.extent;
    if (west < w+.005 || east > e-.005 || south < s+.005 || north > n-.005 || east-west < .001 || north < south) {
        throw Error('Choose ordered survey bounds inside the map and an east–west span of at least 0.001°.');
    }
    return {bounds: bounds.slice(), zone: (west+east)/2 < 6 ? 31 : 32};
}

function regionalReadProject(record) {
    if (record === undefined) return {enabled:false, survey:null, horizons:[], top:[2000,1100,2]};
    if (!record || record.version !== 1 || record.bathymetryId !== regionalBathymetrySource.id
        || !Array.isArray(record.horizons) || record.horizons.length > 12
        || typeof record.enabled !== 'boolean') throw Error('Unsupported regional project or bathymetry version.');
    const survey = record.survey ? regionalSelection(record.survey.bounds) : null;
    if (record.enabled && !survey) throw Error('Regional project needs a geographic survey.');
    const horizons = record.horizons.map(regionalHorizon);
    if (new Set(horizons.map(h => h.name)).size !== horizons.length) throw Error('Horizon names must be unique.');
    return {enabled: record.enabled, survey, horizons, top: regionalInterval(record.top)};
}

function regionalConfiguration(c) {
    if (!regionalState.enabled) return;
    if (c.importGrid) throw Error('Clear the imported Vp grid before using a regional model.');
    if (!regionalBathymetry || !regionalState.survey) throw Error('Apply a geographic survey first.');
    const horizons = regionalState.horizons.filter(h => h.included);
    c.regional = {bathymetry: regionalBathymetry, zone: regionalState.survey.zone, horizons, top: regionalState.top};
    c.layers = horizons.map((h, i) => [i+1, h.below[0], h.below[2], h.below[1]]);
    c.structure = 'Dutch North Sea regional';
    c.overridePreset = false;
    c.water = 0;
    c.geoMode = 'seismic';
    c.geoHetero = 0;
    c.customBodies = [];
    c.customFaults = [];
}

function regionalManifest(c) {
    const {zone, horizons, top} = c.regional;
    const bounds = [[0,0],[c.nx-1,0],[c.nx-1,c.ny-1],[0,c.ny-1]].map(([x,y]) => {
        const g = geom(c,x,y,0);
        return regionalLonLat(g.mx,g.my,zone);
    });
    return {
        survey: {crs:'EPSG:326'+zone, unit:'m', geographicCrs:'EPSG:4326', geographicCorners:bounds,
            x0:c.x0,y0:c.y0,azimuth:c.az,nx:c.nx,ny:c.ny,dx:c.dx,dy:c.dy},
        bathymetry: regionalBathymetrySource,
        horizons: horizons.map(({grid, ...h}) => ({...h, grid: {...grid, values:undefined}, normalizedUnit:h.reference === 'LAT-TWT' ? 's' : 'm'})),
        intervals: {kind:'User-assigned model parameters', method:'Piecewise constant between gridded interfaces',
            units:['m/s','m/s','g/cm³'], order:['Vp','Vs','density'], belowSeabed:top,
            belowHorizons:horizons.map(h => ({name:h.name, properties:h.below}))},
        outputs: {seismic:'Synthetic convolutional response', depthDatum:'LAT', depthUnit:'m', travelTimeUnit:'s'}
    };
}
