// The engine and the way to a language model behind a local port, for the tests only. It is not part of the program.
package main

import (
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"strconv"
	"strings"

	"seismodel-desktop/engine"
	"seismodel-desktop/model"
)

func main() {
	if k, err := strconv.Atoi(os.Getenv("ENGINE_KIND")); err == nil && k <= engine.Kind() {
		engine.Kind = func() int { return k }
	}
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		panic(err)
	}
	fmt.Println(l.Addr().(*net.TCPAddr).Port)
	http.Serve(l, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		w.Header().Set("Access-Control-Allow-Origin", "*")
		handle, address := engine.Handle, strings.TrimPrefix(r.URL.Path, "/host/native/")
		if rest, other := strings.CutPrefix(address, "/host/model/"); other {
			handle, address = model.Handle, rest
		}
		out, err := handle(address, r.Method == "POST", body)
		if err != nil {
			w.WriteHeader(400)
			out = []byte(err.Error())
		}
		w.Write(out)
	}))
}
