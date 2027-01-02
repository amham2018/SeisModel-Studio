package model

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func whole(t *testing.T, q question) news {
	t.Helper()
	b, _ := json.Marshal(q)
	id, err := Handle("start", true, b)
	if err != nil {
		t.Fatal(err)
	}
	var all news
	for i := 0; i < 500; i++ {
		b, err := Handle("more/"+string(id), false, nil)
		if err != nil {
			t.Fatal(err)
		}
		var n news
		if err := json.Unmarshal(b, &n); err != nil {
			t.Fatal(err)
		}
		if strings.ContainsRune(n.Text, '\uFFFD') {
			t.Fatal("A letter was cut")
		}
		all.Text += n.Text
		all.Status, all.Done, all.Error = n.Status, n.Done, n.Error
		if n.Done {
			return all
		}
		time.Sleep(2 * time.Millisecond)
	}
	t.Fatal("No end")
	return all
}

func TestTalk(t *testing.T) {
	gone := make(chan bool, 1)
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/v1/chat/completions":
			b, _ := io.ReadAll(r.Body)
			for _, c := range []byte("é→" + r.Header.Get("Authorization") + string(b)) {
				w.Write([]byte{c})
				w.(http.Flusher).Flush()
			}
		case "/api/version":
			fmt.Fprint(w, `{"version":"1"}`)
		case "/v1/models":
			http.Redirect(w, r, "https://example.com/", http.StatusFound)
		case "/api/chat":
			w.(http.Flusher).Flush()
			<-r.Context().Done()
			gone <- true
		}
	}))
	defer s.Close()
	a := s.URL + "/v1/"
	if n := whole(t, question{a, "/chat/completions", "k", json.RawMessage(`{"x":1}`)}); n.Status != 200 || n.Text != `é→Bearer k{"x":1}` {
		t.Fatalf("%+v", n)
	}
	if n := whole(t, question{a, "/api/version", "", nil}); n.Text != `{"version":"1"}` {
		t.Fatalf("%+v", n)
	}
	if n := whole(t, question{a, "/models", "", nil}); n.Status != 302 {
		t.Fatalf("Followed a redirect: %+v", n)
	}
	b, _ := json.Marshal(question{a, "/api/chat", "", json.RawMessage(`{}`)})
	id, err := Handle("start", true, b)
	if err != nil {
		t.Fatal(err)
	}
	time.Sleep(30 * time.Millisecond)
	if _, err := Handle("stop/"+string(id), true, nil); err != nil {
		t.Fatal(err)
	}
	select {
	case <-gone:
	case <-time.After(3 * time.Second):
		t.Fatal("Stop did not reach the server")
	}
	if len(talks) != 0 {
		t.Fatal("Left over")
	}
}

func TestPlace(t *testing.T) {
	for _, c := range []struct{ address, path, want string }{
		{"http://localhost:11434/v1", "/models", "http://localhost:11434/v1/models"},
		{"http://127.0.0.1:1234/v1/", "/api/pull", "http://127.0.0.1:1234/api/pull"},
		{"http://192.168.1.5/v1", "/models", "http://192.168.1.5/v1/models"},
		{"https://example.com/v1", "/chat/completions", "https://example.com/v1/chat/completions"},
		{"http://example.com/v1", "/models", ""},
		{"http://localhost.example.com/v1", "/models", ""},
		{"file:///C:/x", "/models", ""},
		{"https://a:b@example.com/v1", "/models", ""},
		{"https://example.com/v1?x=", "/models", ""},
		{"https://example.com/v1", "/files", ""},
		{"https://example.com/v1", "/../admin", ""},
	} {
		got, _, err := place(c.address, c.path)
		if got != c.want || (err == nil) != (c.want != "") {
			t.Errorf("%s %s: %q %v", c.address, c.path, got, err)
		}
	}
}
