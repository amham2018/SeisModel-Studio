// Published grid sources, licences and attribution are documented in README.md.
@@SEIS_INCLUDE:src/data/marmousi2-vp.js@@
@@SEIS_INCLUDE:src/data/seg-eage-salt-vp.js@@
@@SEIS_INCLUDE:src/data/seg-eage-overthrust-vp.js@@
@@SEIS_INCLUDE:src/data/bay-of-plenty-vp.js@@
@@SEIS_INCLUDE:src/data/los-angeles-basin-vp.js@@
@@SEIS_INCLUDE:src/data/fwi-fault-vp.js@@
@@SEIS_INCLUDE:src/data/fwi-overthrust-vp.js@@
@@SEIS_INCLUDE:src/data/geofwi-vp.js@@
@@SEIS_INCLUDE:src/data/bp-2004-vp.js@@
@@SEIS_INCLUDE:src/data/hikurangi-vp.js@@
@@SEIS_INCLUDE:src/data/seg-eage-salt-sections.js@@
@@SEIS_INCLUDE:src/data/seg-eage-overthrust-sections.js@@
@@SEIS_INCLUDE:src/data/marmousi2-5m-vp.js@@
@@SEIS_INCLUDE:src/data/beaufort-vp.js@@
@@SEIS_INCLUDE:src/data/los-humeros-vp.js@@
@@SEIS_INCLUDE:src/data/marmousi2-elastic.js@@
@@SEIS_INCLUDE:src/data/marmousi2-5m-elastic.js@@
@@SEIS_INCLUDE:src/data/bp-2004-density.js@@
@@SEIS_INCLUDE:src/data/los-humeros-vs.js@@
@@SEIS_INCLUDE:src/data/marmousi2-vti.js@@
// The BP distribution must travel with its documentation, and each recipient must accept it.
const benchmarkTerms = {
    'bp-2004':{title:'BP 2004 terms and documentation', credit:'Provided courtesy of BP and Frederic Billette.', text:`@@SEIS_INCLUDE:src/data/bp-2004-terms.txt@@`},
};
const benchmarkAccepted = new Set();
function benchmarkTermsAccepted(key) {
    if (benchmarkAccepted.has(key)) return true;
    try {return localStorage.getItem('seismodel.terms.'+key)==='accepted';} catch {return false;}
}
function acceptBenchmarkTerms(key) {
    benchmarkAccepted.add(key);
    try {localStorage.setItem('seismodel.terms.'+key,'accepted');} catch {}
}
const benchmarkGrids = new Map([
    ['marmousi2-vp-10m', {name:'Marmousi2', nx:1701, ny:1, nz:351, dx:10, dz:10, data:marmousi2Vp, elastic:marmousi2Elastic, source:'https://zenodo.org/records/23469300'}],
    ['marmousi2-vp-5m', {name:'Marmousi2 (5 m)', nx:3401, ny:1, nz:701, dx:5, dz:5, data:marmousi2FineVp, elastic:marmousi2FineElastic, source:'https://zenodo.org/records/23469300',
        note:'Finer sampling for high-frequency work. Every fourth published sample.'}],
    ['marmousi2-vti', {name:'Marmousi2 VTI', nx:1301, ny:1, nz:351, dx:10, dz:10, data:marmousi2Vti.vp, elastic:marmousi2Vti, source:'https://zenodo.org/records/16753397',
        note:'Vp, density, epsilon and delta. Loads with VTI anisotropy on.'}],
    ['seg-eage-salt-vp', {name:'SEG/EAGE 3D Salt', nx:136, ny:136, nz:70, dx:100, dy:100, dz:60,
        data:segEageSaltVp, source:'https://zenodo.org/records/23469308'}],
    ['seg-eage-overthrust-vp', {name:'SEG/EAGE 3D Overthrust', nx:101, ny:101, nz:94, dx:200, dy:200, dz:50,
        data:segEageOverthrustVp, source:'https://zenodo.org/records/23469292'}],
    ['bay-of-plenty-vp', {name:'Bay of Plenty, New Zealand', nx:228, ny:1, nz:178, dx:720, dz:180,
        data:bayOfPlentyVp, source:'https://zenodo.org/records/5224617',
        note:'Local section depth starts at −2,000 m on the published depth axis.'}],
    ['los-angeles-basin-vp', {name:'Los Angeles Basin (Chrono-MUSCAL crop)', nx:59, ny:48, nz:51, dx:462, dy:556, dz:40,
        data:losAngelesBasinVp, source:'https://zenodo.org/records/23029069',
        note:'Top 2 km of the published basin model. Horizontal distances approximate the geographic grid.'}],
    ['bp-2004-vp', {name:'BP 2004 velocity benchmark', nx:1799, ny:1, nz:956, dx:37.5, dz:12.5,
        data:bp2004Vp, elastic:bp2004Elastic, source:'https://zenodo.org/records/23469290', terms:'bp-2004',
        note:'Exact velocity and density models, every third trace and second depth sample.'}],
    ['hikurangi-vp', {name:'Hikurangi margin, New Zealand', nx:1168, ny:1, nz:357, dx:180, dz:90,
        data:hikurangiVp, source:'https://zenodo.org/records/5744981',
        note:'Local section depth starts at −2,000 m on the published depth axis.'}],
    ['beaufort-vp', {name:'Beaufort Sea mud volcano (field FWI)', nx:1001, ny:1, nz:121, dx:12.5, dz:12.5,
        data:beaufortVp, source:'https://zenodo.org/records/22249405',
        note:'Full-waveform inversion of field profile MCS05 across mud volcano MV420, water included.'}],
    ['los-humeros-vp', {name:'Los Humeros geothermal field, Mexico (3D)', nx:61, ny:69, nz:25, dx:250, dy:250, dz:250,
        data:losHumerosVp, elastic:losHumerosElastic, source:'https://zenodo.org/records/3826681',
        note:'Smooth earthquake tomography. Depth starts at 3,000 m elevation and includes air at about 1,000 m/s.'}],
    ['fwi-fault-vp', {name:'Multiparameter FWI Fault', nx:600, ny:1, nz:265, dx:20, dz:20,
        data:fwiFaultVp, source:'https://zenodo.org/records/23126067'}],
    ['fwi-overthrust-vp', {name:'Multiparameter FWI Overthrust (2D)', nx:801, ny:1, nz:187, dx:25, dz:25,
        data:fwiOverthrustVp, source:'https://zenodo.org/records/23126067'}],
]);

// Full-resolution vertical sections cut from the 3D volumes at a zero-based source index.
for (const [volume,label,sections,nx,nz,step,record] of [
    ['salt','Salt',saltSections,676,210,20,'23469308'],
    ['overthrust','Overthrust',overthrustSections,801,187,25,'23469292'],
]) for (const [cut,data] of Object.entries(sections)) {
    const fixed=cut[0].toUpperCase(), index=Number(cut.slice(1));
    benchmarkGrids.set('seg-eage-'+volume+'-'+cut, {
        name:label+' section '+fixed+' = '+index*step+' m',
        displayName:'SEG/EAGE '+label+' section '+fixed+' = '+index*step+' m',
        group:'SEG/EAGE sections · full resolution',
        nx, ny:1, nz, dx:step, dz:step, data, source:'https://zenodo.org/records/'+record,
        note:'Horizontal axis is source '+(fixed==='X'?'Y':'X')+'.',
    });
}

const geoFwiFamilies = {fold:'Folded layers',fault:'Faults',salt:'Salt bodies'};
for (const [index,family,layers,data] of geoFwiVp) {
    benchmarkGrids.set('geofwi-'+index, {
        name:layers+' layers · sample '+index,
        displayName:'GeoFWI '+family+' · '+layers+' layers · sample '+index,
        group:'GeoFWI · '+geoFwiFamilies[family],
        nx:100, ny:1, nz:100, dx:10, dz:10, data,
        source:'https://zenodo.org/records/24061019',
        note:'Published synthetic realization, zero-based source index '+index+'.',
    });
}

async function unpackGrid(data, count, nx, nz) {
    const bytes = Uint8Array.from(atob(data), character => character.charCodeAt(0));
    const decoded = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const packed = new DataView(await new Response(decoded).arrayBuffer());
    if (packed.byteLength !== count*2) throw Error('Unexpected benchmark grid size');
    const values = new Float32Array(count);
    for (let i=0;i<count;i++) {
        const previous = i%(nx*nz)<nz ? 0 : values[i-nz];
        values[i] = (previous + packed.getUint16(i*2,true)) & 65535;
    }
    return values;
}

@@SEIS_INCLUDE:src/earth-models.js@@
async function readBenchmarkGrid(id, tell) {
    // A detailed earth model is built from the settings in its id.
    if (earthModels.parse(id)) {
        const {shape,detail,name} = earthModels.parse(id), [nx,ny,,,dz] = earthModels.presets[shape][detail];
        studioCheckAllocation(nx*ny*(earthModels.recipes[name].H/dz+1)*13,'Detailed earth model');
        return earthModels.make(id,{step:p=>{tell?.(p);return new Promise(r=>setTimeout(r,0,true));}});
    }
    const source = benchmarkGrids.get(id);
    if (!source) throw Error('Unknown bundled benchmark grid');
    if (source.terms && !benchmarkTermsAccepted(source.terms))
        throw Error('Accept the terms of '+source.name+' in Earth model → Grid-Based Models before loading it.');
    const {nx,ny,nz,dx,dy,dz,name,data,displayName,elastic={}} = source, count=nx*ny*nz;
    studioCheckAllocation(count*(6+4*Object.keys(elastic).filter(k=>k!=='vp').length),'Benchmark velocity grid');
    const grid = {benchmarkId:id,name:displayName??name,nx,ny,nz,dx,dy,dz,rho:2.2,values:await unpackGrid(data,count,nx,nz)};
    // Published density is stored in kg/m³ and Vs in m/s. Zero Vs marks water.
    if (elastic.rho) grid.rhoValues = (await unpackGrid(elastic.rho,count,nx,nz)).map(v=>v/1000);
    // Thomsen parameters are stored in units of 0.0001.
    if (elastic.eps) grid.epsValues = (await unpackGrid(elastic.eps,count,nx,nz)).map(v=>v/10000);
    if (elastic.delta) grid.deltaValues = (await unpackGrid(elastic.delta,count,nx,nz)).map(v=>v/10000);
    if (elastic.vs) grid.vsValues = await unpackGrid(elastic.vs,count,nx,nz);
    return grid;
}
