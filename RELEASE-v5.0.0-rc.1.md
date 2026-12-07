# v5.0.0 release candidate 1

Production baseline remains v4.8.3 until final acceptance and deployment. This candidate consolidates experimental features without intermediate production releases.

## Implemented scope
- Bounded constant-density 2D and 3D finite-difference acoustic reference solvers, Ricker sources and receiver sampling.
- Multi-shot acquisition, constant-velocity straight-ray Kirchhoff migration and small-grid RTM cross-correlation reference imaging.
- Interactive laboratory in the structural geology workspace, with synthetic or current Earth model layer properties for a bounded 3D volume.
- GPU DEM checkpoint capture, resume and JSON interchange (8 MiB limit); original model and simulation horizon required.
- GPU broad-phase bounding-box rejection for distant nonbonded particles, retaining dense all-pairs search and history buffers. CPU worker remains the default.

## Verified baseline before candidate versioning
GitHub Actions run [47730222093](https://github.com/amham2018/SeisModel-Studio/actions/runs/47730222093) on commit a6d3a89141dbbdbbdb11889198dc328feb864b1b passed the configured numerical, browser, bundle and export suite. Software WebGPU restart equivalence with nonzero contact history was demonstrated in previous run 47728156923. This is not physical GPU validation.

## Outstanding acceptance and limitations
- Full spatial indexing of GPU interactions and measured physical GPU acceleration are not complete.
- Project integration is limited to layer properties in a small reference volume, not arbitrary imported 3D grids.
- No validated field imaging, production RTM adjoint, elastic 3D propagation or calibrated mechanical model is claimed.
- Dedicated checkpoint UI interaction and broader geological benchmark validation remain outstanding.
- Candidate changes require their own regression; no release or deployment is claimed here.

Rollback reference: backup/v4.8.3-production at 0479138816d8475bcbcceffd4b984b57242b7468.
