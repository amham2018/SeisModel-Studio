// Published grid sources and CC BY 4.0 attribution are documented in README.md.
@@SEIS_INCLUDE:src/data/marmousi2-vp.js@@
@@SEIS_INCLUDE:src/data/seg-eage-salt-vp.js@@
@@SEIS_INCLUDE:src/data/seg-eage-overthrust-vp.js@@
@@SEIS_INCLUDE:src/data/bay-of-plenty-vp.js@@
@@SEIS_INCLUDE:src/data/los-angeles-basin-vp.js@@
@@SEIS_INCLUDE:src/data/fwi-fault-vp.js@@
@@SEIS_INCLUDE:src/data/fwi-overthrust-vp.js@@
@@SEIS_INCLUDE:src/data/geofwi-vp.js@@
const benchmarkGrids = new Map([
    ['marmousi2-vp-10m', {name:'Marmousi2', nx:1701, ny:1, nz:351, dx:10, dz:10, data:marmousi2Vp, source:'https://zenodo.org/records/23469300'}],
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
    ['fwi-fault-vp', {name:'Multiparameter FWI Fault', nx:600, ny:1, nz:265, dx:20, dz:20,
        data:fwiFaultVp, source:'https://zenodo.org/records/23126067'}],
    ['fwi-overthrust-vp', {name:'Multiparameter FWI Overthrust (2D)', nx:801, ny:1, nz:187, dx:25, dz:25,
        data:fwiOverthrustVp, source:'https://zenodo.org/records/23126067'}],
]);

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

async function readBenchmarkGrid(id) {
    const source = benchmarkGrids.get(id);
    if (!source) throw Error('Unknown bundled benchmark grid');
    const {nx,ny,nz,dx,dy,dz,name,data,displayName} = source;
    studioCheckAllocation(nx*ny*nz*6,'Benchmark velocity grid');
    const bytes = Uint8Array.from(atob(data), character => character.charCodeAt(0));
    const decoded = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const packed = new DataView(await new Response(decoded).arrayBuffer());
    if (packed.byteLength !== nx*ny*nz*2) throw Error('Unexpected benchmark grid size');
    const values = new Float32Array(nx*ny*nz);
    for (let i=0;i<values.length;i++) {
        const previous = i%(nx*nz)<nz ? 0 : values[i-nz];
        values[i] = (previous + packed.getUint16(i*2,true)) & 65535;
    }
    return {benchmarkId:id,name:displayName??name,nx,ny,nz,dx,dy,dz,rho:2.2,values};
}
