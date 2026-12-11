# Windows desktop edition

The Windows installer wraps the existing self-contained web application in Electron, with a loopback-only HTTP origin for browser APIs. It does not change the numerical engine.

Run the Windows desktop installer workflow in GitHub Actions and download the Windows x64 artifact. Extract the ZIP and run the Setup.exe. The build is unsigned, so Windows may display a reputation warning. Verify the source and artifact before installing.

Core modeling works offline; remote regional datasets and external references still require internet. GPU acceleration depends on drivers and Chromium support. Validate modeling, workers, WebGPU and export dialogs on a real Windows workstation before distribution. Dependencies are not yet lockfile-pinned.

## Security gates (experimental desktop branch)

The installer workflow pins direct dependencies and action revisions, resolves a lockfile without running lifecycle scripts, audits all dependencies (including build tooling), verifies npm registry signatures, emits a CycloneDX dependency SBOM and scans both the installer and unpacked files with Microsoft Defender. A failed gate prevents installer artifact publication. Security reports are uploaded even on failure when available. SHA-256 and Authenticode status are recorded after successful scans. The generated dependency lockfile is retained as evidence; commit and review it before claiming repeatable dependency resolution. The SBOM is for npm dependencies, not a complete inventory of Windows or embedded Chromium components.

The desktop renderer uses sandboxing, context isolation, no Node integration, restricted navigation, denied permission requests, an unguessable loopback URL, and a CSP that allows inline scripts/styles and HTTPS connections for existing features. This is not a strict XSS policy; migrating inline code and narrowing remote origins requires application review. Test local file imports, exports, workers, WebGPU, regional network requests and links on Windows. Do not treat automated scans as proof of absence of malware. Code signing, signed provenance, independent static analysis and runtime security assessment remain outstanding. No external malware scanning service receives the application from this workflow.
