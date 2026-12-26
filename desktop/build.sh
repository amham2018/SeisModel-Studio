#!/bin/sh
# Builds desktop/SeisModel-Studio-<version>.exe on Linux, macOS or Windows (Git Bash). Needs Go 1.23 or newer.
set -e
cd "$(dirname "$0")"
version=$(cat ../src/version.txt)
gzip -9 -n -c ../index.html > app.html.gz
go run github.com/tc-hib/go-winres@v0.3.3 make --arch amd64 --file-version "$version.0" --product-version "$version.0"
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -buildvcs=false -ldflags "-s -w -H windowsgui" -o "SeisModel-Studio-$version.exe" .
rm -f app.html.gz rsrc_windows_amd64.syso
sha256sum "SeisModel-Studio-$version.exe"
