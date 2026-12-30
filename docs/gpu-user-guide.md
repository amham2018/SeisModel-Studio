# User guide: laptop GPU setup and performance benchmarking
Applicable to SeisModel Studio v4.8.1 and later versions that retain these controls. Updated December 6, 2026.

## 1. Choose a browser and GPU
The standalone application computes locally. No paid cloud compute or CUDA installation is required for the browser WebGPU path. Use a supported, updated browser and graphics driver. Firefox on Windows was tested in the reference case below; Chrome and Edge are alternative browsers, not prerequisites. WebGPU availability depends on hardware, browser, drivers and policy. CPU fallback remains important.

On Windows 11, open Settings > System > Display > Graphics. From Command Prompt (CMD), the equivalent shortcut is:

```cmd
start ms-settings:display-advancedgraphics
```

Expand Firefox if already listed, or Add desktop app and browse to `C:\Program Files\Mozilla Firefox\firefox.exe` (adjust for your installation). Under GPU preference choose High performance, checking that the desired discrete GPU is named. Close all Firefox windows using Ctrl+Shift+Q after saving any work, then reopen. No need to disable integrated graphics or change browser security flags. Respect enterprise IT policies. This is a preference, not a guarantee of adapter selection.

### Google Chrome and Microsoft Edge
Apply the same Windows Graphics settings independently to each browser. Typical executable locations (verify the actual installation path):
- Chrome: `C:\Program Files\Google\Chrome\Application\chrome.exe`
- Edge: `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`

Add the desktop app or expand its existing entry, select **High performance**, and check the discrete GPU name. Save work and exit the browser fully before restarting. In Chrome open `chrome://settings/system`; in Edge open `edge://settings/system`. Ensure **Use graphics acceleration when available** is enabled (search settings if the page has moved), then relaunch. Do not override driver blocklists or enterprise policy.

| Browser | Graphics diagnostics | Process check from CMD |
|---|---|---|
| Firefox | `about:support` | `tasklist \| findstr /i firefox.exe` |
| Chrome | `chrome://gpu` | `tasklist \| findstr /i chrome.exe` |
| Edge | `edge://gpu` | `tasklist \| findstr /i msedge.exe` |

In Chrome and Edge check Graphics Feature Status > WebGPU and Driver Information (active adapter). Where available inspect WebGPU/Dawn adapter details. Graphics acceleration and active rendering adapter do not independently establish the compute adapter used by a specific dispatch. Use Task Manager GPU engine and dedicated GPU activity during sustained computation as additional evidence. A browser may retain background processes; use its normal exit controls and check again before relaunching. If preference is not honored, consult IT or use the working CPU/integrated-GPU path.

## 2. Verify the adapter
In Firefox open `about:support`, find Graphics > WebGPU Default Adapter. Check the reported adapter name, device type and isFallbackAdapter; also inspect GPU #1/#2. On the reference workstation, the report changed from Intel Iris Xe (IntegratedGpu) to NVIDIA RTX 2000 Ada Generation Laptop GPU (DiscreteGpu), both using Dx12 and isFallbackAdapter=false. WebGL renderer also changed. The default adapter report is not a direct trace of every application dispatch. Browser privacy protections can leave ordinary website adapter vendor/name blank even when hardware computation succeeds.

If Windows preference needs checking, use this read-only command:

```cmd
reg query "HKCU\Software\Microsoft\DirectX\UserGpuPreferences" /v "C:\Program Files\Mozilla Firefox\firefox.exe"
```

GpuPreference=2 indicates high-performance preference. To check whether Firefox remains running after exit:

```cmd
tasklist | findstr /i firefox.exe
```

No output means no matching process was found. In Chrome or Edge, the graphics diagnostic pages are chrome://gpu and edge://gpu respectively; the active graphics adapter alone does not prove the compute adapter.

## 3. Benchmark
Open the live application at https://amham2018.github.io/SeisModel-Studio/ and refresh with Ctrl+F5. Select Compute & Performance. Click Detect WebGPU; choose Auto / verified GPU FFT; set a sensible CPU worker cap; click Run local benchmark. Record CPU stencil time/throughput/checksum, GPU FFT elapsed time and maximum absolute error. Repeat three or more times with the same settings and model inputs; report first-run and warm-run times separately, ideally median and range. Keep laptop power mode, background workload and browser version consistent. CPU worker cap applies to trace generation, not the single-thread stencil benchmark. The quality preset changes structural/DEM sampling inputs, not this fixed benchmark. A vendor-not-reported message is not a failed test.

### Cross-browser comparison
Run the identical SeisModel Studio benchmark in Firefox, Chrome and Edge on the same machine with the same GPU preference, worker cap, power mode and app version. Record browser version, adapter evidence, first-run timing, warm-run median/range and maximum absolute error. Do not assume the same backend or performance across browsers. Leave unmeasured entries blank.

| Browser | Observed FFT time before / after GPU preference | Status |
|---|---|---|
| Firefox 161.0.1 | 2687 / 747 ms | User-observed, 3.60x |
| Google Chrome | Not measured | Pending equivalent benchmark |
| Microsoft Edge | Not measured | Pending equivalent benchmark |

## 4. Measured user benchmark — 3.60x observed improvement
Reference laptop: Intel Core i7-13800H, 14 physical cores / 20 logical threads; 64 GB LPDDR5 system RAM; NVIDIA RTX 2000 Ada Generation Laptop GPU with 8 GB dedicated VRAM; Intel Iris Xe; NVMe SSD; Windows; Firefox 161.0.1. User-provided screenshots and Firefox troubleshooting reports, December 6, 2026; no personal profile paths or full diagnostic dumps retained here.

| Metric | Before GPU preference change | After NVIDIA preference change |
|---|---:|---:|
| Default WebGPU adapter in Firefox report | Intel Iris Xe | NVIDIA RTX 2000 Ada |
| CPU stencil time | 35 ms | 33 ms |
| CPU stencil throughput | 89.9 million updates/s | 95.3 million updates/s |
| CPU checksum | 0.160990 | 0.160990 |
| Verified GPU FFT elapsed time | 2687 ms | 747 ms |
| Maximum absolute error against direct convolution | 1.185e-4 | 4.874e-6 |
| Worker cap | 12 | 20 |
| Reported maximum adapter buffer/storage binding | ~2 GiB | ~2 GiB |

**Observed FFT benchmark improvement: 2687/747 = 3.60x; elapsed time reduced by 72.2%.** Maximum absolute error was about 24.3x smaller in this particular comparison. Both runs passed the application verification threshold. These are two user-observed end-to-end timings, not controlled repeated trials or a guarantee of performance; adapter reports establish the default selection but do not instrument each dispatch. Cold/warm initialization, allocation, transfers, shader compilation, verification and system activity may affect timing. The worker cap differed between runs. CPU stencil and GPU FFT are different workloads and cannot establish CPU-versus-GPU speedup. Do not extrapolate this result to DEM, wave propagation, migration, or other hardware. No claim of intrinsically greater numerical precision on NVIDIA is made.

## 5. Memory and resource recommendations
For this reference laptop, start with 12 CPU workers for trace generation and a conservative 4 GiB model budget, increasing only after testing; reserve resources for Windows and other applications. The worker cap is not a general scheduler yet. GPU maxBufferSize and maxStorageBufferBindingSize are adapter limits, not available VRAM; device-requested limits may be lower. Shared GPU memory is not additional dedicated VRAM. Use smaller grids, bounded batches, typed arrays and explicit memory preflight. The memory estimator calculates Float32 bytes = 4 x Nx x Ny x Nz x (working arrays + stored wavefields), with Ny=1 in 2D; retained models, browser overhead and GPU allocations are not included. For example, 256 x 1 x 256 with 10 arrays = 2.5 MiB. A 512-cubed grid with 10 arrays = 5 GiB before overhead. Avoid treating these theoretical sizes as supported model capacities.

## 6. Scope and future validation
v4.8.1 exposes hardware hints, trace-worker cap, sampling presets, CPU stencil and verified FFT benchmark. DEM and wave-equation acceleration, persistent GPU buffers, checkpointing, migration and 3D scalability remain future implementation/validation gates; current structural depth convolution is not actual PSDM. Future benchmarks should compare identical CPU/GPU kernels, report numerical tolerances, cold and warm runs, transfer time and memory usage, and test fallback behavior.

## Technical references
- Microsoft Windows per-app graphics preferences: https://support.microsoft.com/en-us/windows/hardware/display-graphics/optimizations-for-windowed-games-in-windows-11
- Chrome WebGPU troubleshooting: https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips
- Microsoft Edge graphics acceleration policy reference: https://learn.microsoft.com/en-us/deployedge/microsoft-edge-browser-policies/hardwareaccelerationmodeenabled
- W3C WebGPU specification: https://www.w3.org/TR/webgpu/
- MDN GPU.requestAdapter: https://developer.mozilla.org/en-US/docs/Web/API/GPU/requestAdapter
- MDN GPUSupportedLimits: https://developer.mozilla.org/en-US/docs/Web/API/GPUSupportedLimits
- MDN Web Workers: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API
- Mozilla troubleshooting information: https://support.mozilla.org/en-US/kb/use-troubleshooting-information-page-fix-firefox
- [Compute foundation and roadmap](history/V4.8.1-COMPUTE.md)
