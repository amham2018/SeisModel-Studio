package main

import (
	"embed"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/wailsapp/go-webview2/pkg/edge"
)

// The language models of the assistant: the small one and what runs the large one are inside the program. The large one is a file beside it.
//
//	assistant/own.bin, assistant/wllama.js, assistant/wllama.wasm
//	assistant/size               → size of the model, 0 when it is not here
//	assistant/model/FROM/LENGTH  → a piece of it

//go:embed wllama.js wllama.wasm own.bin
var mind embed.FS

const modelFile = "Qwen3-1.7B-Q4_K_M.gguf"

func modelPath() string {
	exe, err := os.Executable()
	if err != nil {
		return ""
	}
	for _, path := range []string{filepath.Join(filepath.Dir(exe), "assistant", modelFile), filepath.Join(filepath.Dir(exe), modelFile)} {
		if s, err := os.Stat(path); err == nil && s.Mode().IsRegular() {
			return path
		}
	}
	return ""
}

func assistantKind(address string) string {
	switch {
	case strings.HasSuffix(address, ".js"):
		return "text/javascript"
	case strings.HasSuffix(address, ".wasm"):
		return "application/wasm"
	}
	return "application/octet-stream"
}

func assistant(address string, _ *edge.ICoreWebView2WebResourceRequest) ([]byte, error) {
	if address == "wllama.js" || address == "wllama.wasm" || address == "own.bin" {
		return mind.ReadFile(address)
	}
	path := modelPath()
	if address == "size" {
		if s, err := os.Stat(path); err == nil {
			return []byte(strconv.FormatInt(s.Size(), 10)), nil
		}
		return []byte("0"), nil
	}
	p := strings.Split(address, "/")
	if p[0] != "model" || len(p) != 3 || path == "" {
		return nil, errors.New("Unknown request")
	}
	from, err1 := strconv.ParseInt(p[1], 10, 64)
	size, err2 := strconv.ParseInt(p[2], 10, 64)
	if err1 != nil || err2 != nil || from < 0 || size < 1 || size > largestPiece {
		return nil, errors.New("Unknown piece")
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	out := make([]byte, size)
	if n, err := f.ReadAt(out, from); err != nil && !(err == io.EOF && int64(n) == size) {
		return nil, err
	}
	return out, nil
}
