// Published grid sources and CC BY 4.0 attribution are documented in README.md.
@@SEIS_INCLUDE:src/data/marmousi2-vp.js@@
@@SEIS_INCLUDE:src/data/seg-eage-salt-vp.js@@
@@SEIS_INCLUDE:src/data/seg-eage-overthrust-vp.js@@
const benchmarkGrids = new Map([
    ['marmousi2-vp-10m', {name:'Marmousi2', nx:1701, ny:1, nz:351, dx:10, dz:10, data:marmousi2Vp, source:'https://zenodo.org/records/23469300'}],
    ['seg-eage-salt-vp', {name:'SEG/EAGE 3D Salt', nx:136, ny:136, nz:70, dx:100, dy:100, dz:60,
        data:segEageSaltVp, source:'https://zenodo.org/records/23469308'}],
    ['seg-eage-overthrust-vp', {name:'SEG/EAGE 3D Overthrust', nx:101, ny:101, nz:94, dx:200, dy:200, dz:50,
        data:segEageOverthrustVp, source:'https://zenodo.org/records/23469292'}],
]);

async function readBenchmarkGrid(id) {
    const source = benchmarkGrids.get(id);
    if (!source) throw Error('Unknown bundled benchmark grid');
    const {nx,ny,nz,dx,dy,dz,name,data} = source;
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
    return {benchmarkId:id,name,nx,ny,nz,dx,dy,dz,rho:2.2,values};
}
