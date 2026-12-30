# Phase 4 architecture and release preparation

## Baseline and source layout
The Phase 3 baseline is commit 29e4fb46ddc186c8498475f49ebb55e626eb0dc1, validated in successful [run #9](https://github.com/amham2018/SeisModel-Studio/actions/runs/47539988185). Tag v4.5-phase3-baseline was created by [the baseline-tag workflow](https://github.com/amham2018/SeisModel-Studio/actions/runs/47542963024) and its tagged HTML blob was verified. Main was unchanged during Phase 4 development; v4.5 was subsequently merged.

Edit src/index.template.html for markup/styles and src/sections/01.js through 19.js for ordered application scripts. Shared fragments: configuration.js (effect defaults/bounds), configuration-validation.js (effect normalization/validation), project-schema.js (project normalization and structural validation), project-controller.js (transactional loading), elastic-engine.js, wavelets.js and memory-budget.js. These are ordered source fragments, not isolated ES modules. Shared browser globals and worker serialization remain intentionally unchanged. Further decomposition into independent modules is a subsequent incremental change.

Run `node scripts/build.mjs` to regenerate index.html and `node scripts/build.mjs --check` to verify the committed standalone distribution. Node 22 is the supported build runtime. No bundler dependency or runtime fetch of source files is required. Existing analytics script remains unchanged. The first extraction (f2d35a7) reproduced the baseline HTML byte-for-byte; the next commit (b7cb961) separated project schema normalization without altering validation ordering.

## Validation
The previous Phase 1, Phase 2 and Phase 3 suites remain in CI. Phase 4 adds bundle equality, a 400-trace depth-domain browser case, multiple Parquet row groups, independent depth-coordinate and SEG-Y depth-convention checks, plus over-budget survey rejection without allocating the oversized volume. These are bounded stress checks, not a multi-GiB allocation test. GitHub Actions dependencies updated to checkout v5, setup-node v5, setup-python v6 and upload-artifact v5; scientific reader and Playwright versions retained. CI runs on Ubuntu 24.04.

Observed [run #10](https://github.com/amham2018/SeisModel-Studio/actions/runs/47542962957): build reproducibility, Node scientific and memory tests passed; browser and independent depth export results were pending when this document was written. All 19 inline scripts compiled and 126 Phase 2 checks were also executed against generated HTML. First extraction was byte-equivalence verified rather than separately CI-run because the original workflow did not yet target Phase 4.

## Documentation index
- PHASE1-CHANGES.md: critical corrections
- PHASE2-VALIDATION.md: scientific benchmark scope
- PHASE3-RELIABILITY.md: automated browser and export infrastructure
- CI-RESULTS.md: prior CI diagnosis and recovery
- README.md, ROADMAP.md, ATTRIBUTES.md: existing product reference and plans

## Release gates
Confirm all expanded CI checks, test actual hardware GPU and larger memory/disk workflows, independently validate additional scientific reference cases, and complete review before release candidate/merge. The standalone interface and controls are retained; no production deployment performed. The baseline tag is created by a separate narrowly triggered workflow with contents-write permission, not by the read-only regression workflow.

## Confirmed Phase 4 acceptance results
[Run #11](https://github.com/amham2018/SeisModel-Studio/actions/runs/47543048310) passed the reproducible build, all Node suites, browser regression, 400-trace/264400-sample depth case, and independent readers in both domains. CPU smoke benchmark 3.6 ms; convolution 2.6 ms, CPU or hybrid fallback. Hardware GPU, multi-GiB stress, and independent full-wave benchmarking remain future work. Release uses the validated incremental source-fragment architecture rather than an untested full rewrite.
