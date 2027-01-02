// Package model passes a conversation to the language model that the user named. The page itself has no way out.
//
//	model/start    {"address","path","key","body"} → number of the request
//	model/more/N   → {"status","text","done","error"}, with the text since the last call
//	model/stop/N
package model

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

const (
	largestQuestion = 32 << 20
	largestAnswer   = 64 << 20
	most            = 4 // requests at a time
)

// The only things that can be asked for. Under /api are the ways of Ollama, beside its address.
var paths = map[string]string{
	"/chat/completions": "POST", "/models": "GET",
	"/api/version": "GET", "/api/chat": "POST", "/api/pull": "POST",
}

type question struct {
	Address string          `json:"address"`
	Path    string          `json:"path"`
	Key     string          `json:"key"`
	Body    json.RawMessage `json:"body"`
}

type news struct {
	Status int    `json:"status"`
	Text   string `json:"text"`
	Done   bool   `json:"done"`
	Error  string `json:"error,omitempty"`
}

type talk struct {
	sync.Mutex
	stop   context.CancelFunc
	status int
	text   []byte
	size   int
	done   bool
	wrong  string
}

var (
	lock   sync.Mutex
	talks  = map[int]*talk{}
	last   int
	client = &http.Client{
		// A server cannot send the conversation somewhere else.
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
)

// near reports whether a host is this computer or one in the same network, where a connection without encryption is usual.
func near(host string) bool {
	if host == "localhost" {
		return true
	}
	ip := net.ParseIP(host)
	return ip != nil && (ip.IsLoopback() || ip.IsPrivate())
}

func place(address, path string) (string, string, error) {
	method, known := paths[path]
	if !known {
		return "", "", errors.New("Unknown request")
	}
	u, err := url.Parse(strings.TrimRight(strings.TrimSpace(address), "/"))
	if err != nil || u.Hostname() == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" {
		return "", "", errors.New("This address is not complete. It looks like http://localhost:11434/v1.")
	}
	if u.Scheme != "https" && !(u.Scheme == "http" && near(u.Hostname())) {
		return "", "", errors.New("Outside your own network the address must begin with https.")
	}
	base := u.String()
	if strings.HasPrefix(path, "/api/") {
		base = strings.TrimSuffix(base, "/v1")
	}
	return base + path, method, nil
}

func start(body []byte) (int, error) {
	var q question
	if len(body) > largestQuestion || json.Unmarshal(body, &q) != nil {
		return 0, errors.New("The question cannot be read")
	}
	address, method, err := place(q.Address, q.Path)
	if err != nil {
		return 0, err
	}
	ctx, stop := context.WithTimeout(context.Background(), 12*time.Hour)
	var content io.Reader
	if method == "POST" {
		content = bytes.NewReader(q.Body)
	}
	r, err := http.NewRequestWithContext(ctx, method, address, content)
	if err != nil {
		stop()
		return 0, errors.New("This address cannot be used")
	}
	r.Header.Set("User-Agent", "SeisModel-Studio")
	if method == "POST" {
		r.Header.Set("Content-Type", "application/json")
	}
	if q.Key != "" {
		r.Header.Set("Authorization", "Bearer "+q.Key)
	}
	lock.Lock()
	defer lock.Unlock()
	if len(talks) >= most {
		stop()
		return 0, errors.New("The language model is still busy with other questions")
	}
	last++
	t := &talk{stop: stop}
	talks[last] = t
	go t.run(r)
	return last, nil
}

func (t *talk) run(r *http.Request) {
	defer t.stop()
	end := func(wrong string) {
		t.Lock()
		t.done, t.wrong = true, wrong
		t.Unlock()
	}
	a, err := client.Do(r)
	if err != nil {
		end("No answer from " + r.URL.Host + ".")
		return
	}
	defer a.Body.Close()
	t.Lock()
	t.status = a.StatusCode
	t.Unlock()
	piece := make([]byte, 16<<10)
	for {
		n, err := a.Body.Read(piece)
		t.Lock()
		t.text = append(t.text, piece[:n]...)
		t.size += n
		big := t.size > largestAnswer
		t.Unlock()
		if big {
			end("The answer is too long.")
			return
		}
		if err == io.EOF {
			end("")
			return
		}
		if err != nil {
			end("The connection to " + r.URL.Host + " broke off.")
			return
		}
	}
}

// What came since the last call. A letter that has not come completely waits for its rest.
func (t *talk) more() news {
	t.Lock()
	defer t.Unlock()
	n := len(t.text)
	if !t.done {
		for k := 1; k <= 3 && k <= n; k++ {
			if b := t.text[n-k]; utf8.RuneStart(b) {
				if !utf8.FullRune(t.text[n-k:]) {
					n -= k
				}
				break
			}
		}
	}
	out := news{t.status, string(t.text[:n]), t.done, t.wrong}
	t.text = append([]byte(nil), t.text[n:]...)
	return out
}

// Handle answers one request of the page. It never waits for the model.
func Handle(address string, post bool, body []byte) ([]byte, error) {
	p := strings.Split(address, "/")
	if p[0] == "start" && len(p) == 1 && post {
		n, err := start(body)
		return []byte(strconv.Itoa(n)), err
	}
	if len(p) != 2 {
		return nil, errors.New("Unknown request")
	}
	n, err := strconv.Atoi(p[1])
	lock.Lock()
	t := talks[n]
	lock.Unlock()
	if err != nil || t == nil {
		return nil, errors.New("Unknown conversation")
	}
	drop := func() { lock.Lock(); delete(talks, n); lock.Unlock() }
	switch {
	case p[0] == "more" && !post:
		out := t.more()
		if out.Done {
			drop()
		}
		return json.Marshal(out)
	case p[0] == "stop" && post:
		t.stop()
		drop()
		return nil, nil
	}
	return nil, errors.New("Unknown request")
}
