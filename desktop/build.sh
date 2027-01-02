#!/bin/sh
# Builds desktop/SeisModel-Studio.exe on Linux, macOS or Windows (Git Bash). Needs Go 1.26 or newer, and a C compiler for Windows: CC=x86_64-w64-mingw32-gcc on Linux.
# "sh build.sh inspect" builds the copy for the automatic test, which the test can look into.
set -e
cd "$(dirname "$0")"
version=$(cat ../src/version.txt)
# The desktop program has no visitor counter and loads nothing from the internet.
sed 's/<!-- Cloudflare Web Analytics -->.*<!-- End Cloudflare Web Analytics -->//' ../index.html > app.html
if grep -qiE "cloudflareinsights|<(script|iframe|img)[^>]* src=['\"]?https?:|<link[^>]* href=['\"]?https?:[^>]*stylesheet" app.html; then echo "The page still loads something from the internet."; exit 1; fi
cp ../assistant/wllama.js ../assistant/wllama.wasm ../assistant/own.bin .
go run github.com/tc-hib/go-winres@v0.3.3 make --arch amd64 --file-version "$version.0" --product-version "$version.0"
name=SeisModel-Studio.exe; [ "$1" = inspect ] && name=inspect.exe
node ../scripts/build-native-kernel.mjs --check
GOOS=windows GOARCH=amd64 CGO_ENABLED=1 CC=${CC:-gcc} go build -trimpath -buildvcs=false -tags "$1" -ldflags "-H windowsgui -linkmode external -extldflags '-static -Wl,--no-insert-timestamp'" -o "$name" .
rm -f rsrc_windows_amd64.syso
sha256sum "$name"
