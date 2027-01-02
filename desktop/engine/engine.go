// Package engine runs 3D waves on all cores of the processor, outside the page.
//
// The page sends the plan and the model, starts a shot or an image, asks how far it is, and fetches the result.
package engine

/*
#cgo CFLAGS: -O3 -std=gnu11 -Wno-unused-function
#cgo LDFLAGS: -lm
#include "engine.h"
#include <stdlib.h>
*/
import "C"

import (
	"encoding/json"
	"errors"
	"math"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
	"unsafe"
)

// Plan has the names of the plan in src/wave-volume.js.
type Plan struct {
	Edge  int     `json:"edge"`
	Nx    int     `json:"nx"`
	Ny    int     `json:"ny"`
	Nz    int     `json:"nz"`
	X     int     `json:"X"`
	Y     int     `json:"Y"`
	Z     int     `json:"Z"`
	Every int     `json:"every"`
	Lead  int     `json:"lead"`
	Ns    int     `json:"ns"`
	Nt    int     `json:"nt"`
	Free  bool    `json:"free"`
	Hx    float64 `json:"hx"`
	Hy    float64 `json:"hy"`
	Hz    float64 `json:"hz"`
	Dt    float64 `json:"dt"`
	Freq  float64 `json:"freq"`
	Vmax  float64 `json:"vmax"`
	Fade  *struct {
		Decay [3]float64 `json:"decay"`
		Gain  [3]float64 `json:"gain"`
		Real  float64    `json:"real"`
		Imag  float64    `json:"imag"`
	} `json:"fade"`
	Aniso   bool `json:"aniso"`
	Tilt    bool `json:"tilt"`
	Lossy   bool `json:"lossy"`
	Zero    bool `json:"zero"`
	Calm    bool `json:"calm"`
	Elastic bool `json:"elastic"`
	Threads int  `json:"threads"`
}

// Job is one shot, or the image of one shot.
type Job struct {
	Shot      []int     `json:"shot"`
	Receivers []int     `json:"receivers"` // x and y in turn
	ReceiverZ int       `json:"receiverZ"`
	Gap       int       `json:"gap"` // samples between two pictures, or 0
	Frames    int       `json:"frames"`
	Thin      [3]int    `json:"thin"`
	Wide      [3]int    `json:"wide"`
	Cut       [3]int    `json:"cut"`
	Image     bool      `json:"image"`
	Forward   int       `json:"forward"`
	Last      int       `json:"last"`
	Limit     int       `json:"limit"`
	Gain      []float32 `json:"gain"`
	// Images of elastic shots: the records are motion, down, along X and along Y, and Shear is the gain of the last two.
	Motion bool      `json:"motion"`
	Shear  []float32 `json:"shear"`
	// Elastic waves: the strength of an explosion, or of each of four vertical velocities below each other for a force. Push is a
	// force on a free surface. Taps are the levels around the receivers.
	Strength float64    `json:"strength"`
	Force    bool       `json:"force"`
	Push     bool       `json:"push"`
	Depth    [4]int     `json:"depth"`
	Pull     [4]float64 `json:"pull"`
	Taps     [4]int     `json:"taps"`
	Tap      [4]float32 `json:"tap"`
}

type way struct{ slots, strips int }

type session struct {
	plan    Plan
	e       *C.engine
	lock    sync.Mutex // one job at a time
	threads int
	best    way
	tuned   [2]bool
	near    []int
	busy    atomic.Bool
	part    atomic.Uint64 // float64 bits
	pace    atomic.Uint64
	failed  atomic.Value
	out     map[string][]float32
	data    []float32
	ready   bool
}

var (
	all    = map[int]*session{}
	next   int
	access sync.Mutex
	kind   = int(C.engine_kind())
	// Slow reference versions for the tests.
	Kind = func() int { return kind }
)

var models = map[string]int{"vp": C.VP, "rho": C.RHO, "loss": C.LOSS, "eps": C.EPS, "delta": C.DELTA, "ax": C.AX, "ay": C.AY,
	"c11": C.E11, "c13": C.E13, "c33": C.E33, "c66": C.E66, "c55": C.E55, "rhoE": C.ERHO, "rhoz": C.ERHOZ, "n55": C.ENODE, "tp": C.ETP, "ts": C.ETS}

func flag(b bool) C.int {
	if b {
		return 1
	}
	return 0
}

func (p Plan) check() error {
	for _, n := range []int{p.Nx, p.Ny, p.Nz, p.X, p.Y, p.Z} {
		if n < 8 || n > 20000 {
			return errors.New("the grid has a wrong size")
		}
	}
	low := 1
	if !p.Free {
		low = 2
	}
	if p.Edge < 10 || p.Edge > 100 || p.X != p.Nx+2*p.Edge || p.Y != p.Ny+2*p.Edge || p.Z != p.Nz+low*p.Edge || float64(p.X+8)*float64(p.Y+8)*float64(p.Z+23) > 2e9 {
		return errors.New("the grid has a wrong size")
	}
	if p.Every < 1 || p.Lead < 1 || p.Ns < 2 || p.Ns > 1e6 || p.Nt != p.Lead+(p.Ns-1)*p.Every || p.Nt > 1e8 || p.Lossy != (p.Fade != nil) || p.Tilt && !p.Aniso && !p.Elastic || p.Elastic && (p.Aniso || p.Zero || p.Edge < C.SIDE) {
		return errors.New("the steps are wrong")
	}
	for _, v := range []float64{p.Hx, p.Hy, p.Hz, p.Dt, p.Freq} {
		if !(v > 0) || math.IsInf(v, 0) {
			return errors.New("the spacing is wrong")
		}
	}
	return nil
}

func (p Plan) c() C.plan {
	q := C.plan{edge: C.int(p.Edge), nx: C.int(p.Nx), ny: C.int(p.Ny), nz: C.int(p.Nz), X: C.int(p.X), Y: C.int(p.Y), Z: C.int(p.Z), every: C.int(p.Every), lead: C.int(p.Lead), ns: C.int(p.Ns), nt: C.int(p.Nt),
		free: flag(p.Free), aniso: flag(p.Aniso), tilt: flag(p.Tilt), lossy: flag(p.Lossy), zero: flag(p.Zero), calm: flag(p.Calm && p.Aniso), elastic: flag(p.Elastic),
		hx: C.double(p.Hx), hy: C.double(p.Hy), hz: C.double(p.Hz), dt: C.double(p.Dt), freq: C.double(p.Freq), vmax: C.double(p.Vmax)}
	if p.Fade != nil {
		for i := range 3 {
			q.decay[i], q.gain[i] = C.double(p.Fade.Decay[i]), C.double(p.Fade.Gain[i])
		}
		q.real[0], q.imag[0] = C.double(p.Fade.Real), C.double(p.Fade.Imag)
	}
	return q
}

func (s *session) each(n int, f func(part int)) {
	var wait sync.WaitGroup
	for i := range n {
		wait.Add(1)
		go func() { defer wait.Done(); f(i) }()
	}
	wait.Wait()
}

func (s *session) stopped() bool { return atomic.LoadInt32((*int32)(unsafe.Pointer(&s.e.stop))) != 0 }

var errStopped = errors.New("stopped")

// Density, stiffness and rock of the planes from a to b.
func (s *session) fill(a, b int, near []int) error {
	n := b - a
	if n < 1 {
		return nil
	}
	parts := min(s.threads, n)
	vmax, bad := make([]C.double, parts), make([]C.int, parts)
	x, y, z := -1, 0, 0
	if near != nil {
		x, y, z = near[0], near[1], near[2]
	}
	s.each(parts, func(i int) {
		if s.plan.Elastic {
			bad[i] = C.solid_fill(s.e, C.int(a+n*i/parts), C.int(a+n*(i+1)/parts), &vmax[i])
			return
		}
		bad[i] = C.engine_fill(s.e, C.int(a+n*i/parts), C.int(a+n*(i+1)/parts), C.int(x), C.int(y), C.int(z), &vmax[i])
	})
	for i, v := range vmax {
		if bad[i] == 1 && s.plan.Elastic {
			return errors.New("Invalid elastic properties.")
		}
		if bad[i] == 1 {
			return errors.New("Invalid velocity or density.")
		}
		if bad[i] == 2 {
			return errors.New("Anisotropic waves need −0.5 < delta ≤ epsilon < 2.")
		}
		if s.plan.Vmax == 0 && v > s.e.p.vmax {
			s.e.p.vmax = v
		}
	}
	return nil
}

// The rest of an elastic model: stiffness between the nodes, and room for the edges.
func (s *session) knit() error {
	for pass := range 4 {
		if pass > 1 && !s.plan.Tilt {
			break
		}
		parts, n := s.threads, s.plan.X
		if pass == 1 {
			parts = 1 // each plane reads the next one before that one changes
		}
		s.each(parts, func(i int) { C.solid_knit(s.e, C.int(pass), C.int(n*i/parts), C.int(n*(i+1)/parts)) })
	}
	if C.solid_edges(s.e) == 0 {
		return errors.New("Windows did not give enough memory.")
	}
	p := s.e.p
	if float64(p.vmax*p.dt)*1.2863*math.Sqrt(1/float64(p.hx*p.hx)+1/float64(p.hy*p.hy)+1/float64(p.hz*p.hz)) >= 1 {
		return errors.New("Unstable time step.")
	}
	return nil
}

// An elastic shot, or the source wave of an image. Models that let energy grow run again with firmer edges, like the engine of the graphics card.
func (s *session) solid(j Job, traces []float32, pin *runtime.Pinner, steps int, share float64) error {
	p, e := s.plan, s.e
	e.push, e.force, e.strength = -1, flag(j.Force), C.float(j.Strength)
	for i := range 4 {
		k, l := j.Depth[i]+int(e.top), j.Taps[i]+j.ReceiverZ+int(e.top)
		if j.Force && !j.Push && (k < 0 || k >= p.Z) || l < 0 || l >= p.Z {
			return errors.New("the shot is too near the edge")
		}
		e.depth[i], e.pull[i], e.taps[i], e.tap[i] = C.int(k), C.double(j.Pull[i]), C.int(j.Taps[i]), C.float(j.Tap[i])
	}
	if j.Push {
		if !p.Free || j.Shot[2] != 0 {
			return errors.New("the push needs a free surface")
		}
		e.force = 0
		e.push = (e.shot[0]+4)*e.S + (e.shot[1]+4)*e.row + 4
	}
	watch := max(1, int(math.Round(.05/p.Freq/p.Dt)))
	span, tests := int(math.Ceil(2/(p.Freq*float64(watch)*p.Dt))), p.Nt/watch+1
	sums := make([]float64, tests*C.MOSTTHREADS)
	pin.Pin(&sums[0])
	e.sums, e.watch, e.tests = (*C.double)(&sums[0]), C.int(watch), C.int(tests)
	stable := func() bool {
		peak, least, most, seen := 0., math.Inf(1), 0., 0
		for t := 2*p.Lead + 1; t < steps; t++ {
			if t%watch != 0 {
				continue
			}
			v := 0.
			for i := range C.MOSTTHREADS {
				v += sums[i*tests+t/watch]
			}
			peak = math.Max(peak, v)
			if seen++; seen == span {
				most = math.Max(most, peak)
				if math.IsNaN(peak) || math.IsInf(peak, 0) || peak > 4*least && peak > 1e-10*most {
					return false
				}
				least = math.Min(least, peak)
				peak, seen = 0, 0
			}
		}
		for _, v := range traces {
			if v != v || v-v != 0 {
				return false
			}
		}
		return true
	}
	for level := range 3 {
		clear(sums)
		clear(traces)
		C.solid_level(e, C.int(level))
		s.each(s.threads, func(i int) { C.engine_rest(e, C.int(i), C.int(s.threads)) })
		if err := s.march(steps, 0, share); err != nil {
			return err
		}
		if stable() {
			return nil
		}
	}
	return errors.New("The wavefield became unstable. Raise the slowest velocity or reduce contrasts.")
}

// Anisotropy is elliptical next to a source, so each shot has its own rock there.
func (s *session) around(shot []int) error {
	if !s.plan.Aniso {
		return nil
	}
	for _, at := range [][]int{s.near, shot} {
		if at != nil {
			if err := s.fill(max(-4, at[0]+s.plan.Edge-16), min(s.plan.X+4, at[0]+s.plan.Edge+17), shot); err != nil {
				return err
			}
		}
	}
	s.near = shot
	return nil
}

func (s *session) step(w way, from, to int) {
	C.engine_begin(s.e)
	s.each(w.slots*w.strips, func(i int) {
		C.engine_sweep(s.e, C.int(Kind()), C.int(i/w.strips), C.int(i%w.strips), C.int(w.slots), C.int(w.strips), C.int(from), C.int(to))
	})
}

func (s *session) ways() []way {
	lag := 8
	if s.plan.Tilt {
		lag = 16
	}
	if s.plan.Elastic {
		lag++
		if s.plan.Tilt {
			lag = 18
		}
	}
	list := []way{}
	for _, n := range []int{s.threads, (s.threads*3 + 3) / 4, (s.threads + 1) / 2} {
		for slots := 1; slots <= n && slots <= 16; slots++ {
			if strips := n / slots; slots*strips == n && (slots == 1 || (slots+1)*lag < s.plan.X) && strips <= max(1, s.plan.Y/12) {
				list = append(list, way{slots, strips})
			}
		}
	}
	if len(list) == 0 {
		list = append(list, way{1, max(1, min(s.threads, s.plan.Y/12))})
	}
	return list
}

// March takes the steps. The first ones on a full grid try how many steps at a time suit the cache of this computer.
func (s *session) march(steps int, from, share float64) error {
	done := make(chan bool)
	begin := time.Now()
	atomic.StoreInt32((*int32)(unsafe.Pointer(&s.e.step)), 0)
	atomic.StoreInt64((*int64)(unsafe.Pointer(&s.e.cells)), 0)
	go func() {
		for {
			select {
			case <-done:
				return
			case <-time.After(50 * time.Millisecond):
				n := atomic.LoadInt32((*int32)(unsafe.Pointer(&s.e.step)))
				s.part.Store(math.Float64bits(from + share*float64(n)/float64(steps)))
			}
		}
	}()
	defer func() { done <- true }()
	full := func(t int) bool {
		var box [6]C.int
		C.engine_box(s.e, C.int(t), &box[0])
		return float64(box[1]-box[0])*float64(box[3]-box[2])*float64(box[5]-box[4]) > .6*float64(s.plan.X)*float64(s.plan.Y)*float64(s.plan.Z)
	}
	t, half := 0, 0
	if s.e.mode == 2 {
		half = 1
	}
	if !s.tuned[half] {
		for t < steps && !full(t) {
			to := min(steps, t+32)
			s.step(s.best, t, to)
			if t = to; s.stopped() {
				return errStopped
			}
		}
		best := 0.0
		for _, w := range s.ways() {
			n := max(12, 4*w.slots)
			if t+n > steps {
				break
			}
			a, c := time.Now(), atomic.LoadInt64((*int64)(unsafe.Pointer(&s.e.cells)))
			s.step(w, t, t+n)
			if t += n; s.stopped() {
				return errStopped
			}
			if pace := float64(atomic.LoadInt64((*int64)(unsafe.Pointer(&s.e.cells)))-c) / time.Since(a).Seconds(); pace > best {
				best, s.best = pace, w
				s.tuned[half] = true
			}
		}
	}
	if t < steps {
		s.step(s.best, t, steps)
	}
	if s.stopped() {
		return errStopped
	}
	s.pace.Store(math.Float64bits(float64(atomic.LoadInt64((*int64)(unsafe.Pointer(&s.e.cells)))) / time.Since(begin).Seconds()))
	return nil
}

func inside(at []int, size ...int) bool {
	if len(at) != len(size) {
		return false
	}
	for i, v := range at {
		if v < 0 || v >= size[i] {
			return false
		}
	}
	return true
}

func buffer(n int) (a []float32, err error) {
	defer func() {
		if recover() != nil {
			err = errors.New("not enough memory for the results")
		}
	}()
	return make([]float32, n), nil
}

func (s *session) run(j Job) (err error) {
	p, e := s.plan, s.e
	E := p.Edge
	count := len(j.Receivers) / 2
	if j.Shot != nil && !inside(j.Shot, p.Nx, p.Ny, p.Nz) || (j.Shot == nil) != p.Zero || j.ReceiverZ < 0 || j.ReceiverZ >= p.Nz || count < 1 || len(j.Receivers)%2 != 0 {
		return errors.New("the shot is outside the model")
	}
	// Receivers in the order of their planes.
	planes := make([]C.int, p.X+2)
	for i := 0; i < 2*count; i += 2 {
		if !inside(j.Receivers[i:i+2], p.Nx, p.Ny) {
			return errors.New("a receiver is outside the model")
		}
		planes[j.Receivers[i]+E+1]++
	}
	for i := range p.X + 1 {
		planes[i+1] += planes[i]
	}
	fill, at, number := append([]C.int{}, planes...), make([]C.int64_t, count), make([]C.int, count)
	for i := range count {
		x, y := j.Receivers[2*i]+E, j.Receivers[2*i+1]+E
		n := fill[x]
		fill[x]++
		at[n] = C.int64_t(x+4)*e.S + C.int64_t(y+4)*e.row + C.int64_t(j.ReceiverZ+int(e.top)+4)
		number[n] = C.int(i)
	}
	var pin runtime.Pinner
	defer pin.Unpin()
	pin.Pin(&planes[0])
	pin.Pin(&at[0])
	pin.Pin(&number[0])
	e.planes, e.at, e.number, e.points = &planes[0], &at[0], &number[0], C.int(count)
	e.shot[0], e.gap, e.mode = -1, 0, 0
	if err = s.around(j.Shot); err != nil {
		return err
	}
	if j.Shot != nil {
		e.shot[0], e.shot[1], e.shot[2] = C.int64_t(j.Shot[0]+E), C.int64_t(j.Shot[1]+E), C.int64_t(j.Shot[2]+int(e.top))
		if !p.Elastic {
			k := (e.shot[0]+4)*e.S + (e.shot[1]+4)*e.row + e.shot[2] + 4
			f := func(n int) float64 {
				return float64(*(*float32)(unsafe.Add(unsafe.Pointer(e.f[n]), int64(k)*4)))
			}
			e.strength = C.float(f(C.FK) / f(C.FR) / (p.Hx * p.Hy * p.Hz))
		}
	}
	rest := func() { s.each(s.threads, func(i int) { C.engine_rest(e, C.int(i), C.int(s.threads)) }) }
	if !j.Image {
		parts := 1
		if p.Elastic {
			parts = 4
		}
		traces, err := buffer(parts * count * p.Ns)
		if err != nil {
			return err
		}
		s.out["traces"] = traces
		pin.Pin(&traces[0])
		e.traces = (*C.float)(&traces[0])
		if j.Gap > 0 {
			size := j.Wide[0]*j.Wide[2] + j.Wide[0]*j.Wide[1] + j.Wide[1]*j.Wide[2]
			for i, n := range []int{p.Nx, p.Ny, p.Nz} {
				if j.Thin[i] < 1 || j.Wide[i] != (n+j.Thin[i]-1)/j.Thin[i] || j.Cut[i] < 0 || j.Cut[i] >= n {
					return errors.New("the pictures are wrong")
				}
				e.thin[i], e.wide[i], e.cut[i] = C.int(j.Thin[i]), C.int(j.Wide[i]), C.int(j.Cut[i])
			}
			if j.Frames != (p.Ns-1)/j.Gap+1 {
				return errors.New("the pictures are wrong")
			}
			film, err := buffer(size * j.Frames)
			if err != nil {
				return err
			}
			s.out["film"] = film
			pin.Pin(&film[0])
			e.film, e.gap = (*C.float)(&film[0]), C.int(j.Gap)
		}
		if p.Elastic {
			return s.solid(j, traces, &pin, p.Nt+1, 1)
		}
		rest()
		return s.march(p.Nt, 0, 1)
	}
	// Reverse time migration: the nodes keep the strongest pressure of the source wave, then the records run backwards.
	nodes, parts := p.Nx*p.Ny*p.Nz, 1
	if p.Elastic && j.Motion {
		parts = 3
	}
	if j.Shot == nil || p.Free || len(j.Gain) != count || len(s.data) != parts*count*p.Ns || p.Elastic && (len(j.Shear) != count || j.Push) || j.Limit < 1 || j.Last != (p.Ns-1)*p.Every || j.Limit > j.Last || j.Forward < 1 || j.Forward > p.Nt {
		return errors.New("the records do not fit the image")
	}
	hold := []C.int{C.FPEAK, C.FWHEN}
	if p.Elastic {
		hold = append(hold, C.SGOX, C.SGOY, C.STURNX, C.STURNY)
	}
	for _, f := range hold {
		if C.engine_hold(e, f) == 0 {
			return errors.New("not enough memory for the image")
		}
	}
	const share = .4
	e.mode, e.last, e.limit = 1, C.int(j.Last), C.int(j.Limit)
	if p.Elastic {
		err = s.solid(j, nil, &pin, j.Forward, share)
	} else {
		rest()
		err = s.march(j.Forward, 0, share)
	}
	if err != nil {
		return err
	}
	starts, order := make([]C.int, p.Nx*(j.Limit+2)), make([]C.int, nodes)
	pin.Pin(&starts[0])
	pin.Pin(&order[0])
	var plane atomic.Int64
	s.each(s.threads, func(int) {
		for x := int(plane.Add(1)) - 1; x < p.Nx; x = int(plane.Add(1)) - 1 {
			C.engine_sort(e, C.int(x), &starts[x*(j.Limit+2)], &order[x*p.Ny*p.Nz], C.int(j.Limit))
		}
	})
	num, err := buffer(nodes)
	if err != nil {
		return err
	}
	den, err := buffer(nodes)
	if err != nil {
		return err
	}
	data, gain, shear := make([]float32, parts*count*p.Ns), make([]float32, count), make([]float32, count)
	for n, i := range number {
		for c := range parts {
			to, from := (c*count+n)*p.Ns, (c*count+int(i))*p.Ns
			copy(data[to:to+p.Ns], s.data[from:])
		}
		if gain[n] = j.Gain[i]; p.Elastic {
			shear[n] = j.Shear[i]
		}
	}
	s.data = nil
	for _, a := range [][]float32{num, den, data, gain, shear} {
		pin.Pin(&a[0])
	}
	s.out["num"], s.out["den"] = num, den
	e.num, e.den, e.data, e.gain = (*C.float)(&num[0]), (*C.float)(&den[0]), (*C.float)(&data[0]), (*C.float)(&gain[0])
	if p.Elastic {
		turned, err := buffer(nodes)
		if err != nil {
			return err
		}
		strong, err := buffer(nodes)
		if err != nil {
			return err
		}
		pin.Pin(&turned[0])
		pin.Pin(&strong[0])
		s.out["numS"], s.out["denS"] = turned, strong
		e.turned, e.strong, e.gains, e.each, e.motion = (*C.float)(&turned[0]), (*C.float)(&strong[0]), (*C.float)(&shear[0]), C.int64_t(count*p.Ns), flag(j.Motion)
	}
	e.starts, e.nodes, e.mode = &starts[0], &order[0], 2
	rest()
	return s.march(j.Last, share, 1-share)
}

// Start a piece of work that the page asks about later.
func (s *session) start(f func() error) error {
	if !s.busy.CompareAndSwap(false, true) {
		return errors.New("the engine is busy")
	}
	s.part.Store(0)
	s.failed.Store("")
	atomic.StoreInt32((*int32)(unsafe.Pointer(&s.e.stop)), 0)
	go func() {
		s.lock.Lock()
		defer s.lock.Unlock()
		defer s.busy.Store(false)
		if err := f(); err != nil {
			s.failed.Store(err.Error())
		}
	}()
	return nil
}

func (s *session) close() {
	atomic.StoreInt32((*int32)(unsafe.Pointer(&s.e.stop)), 1)
	go func() {
		s.lock.Lock()
		defer s.lock.Unlock()
		C.engine_free(s.e)
		s.out, s.data = nil, nil
	}()
}

// Reset ends everything, for a page that starts anew.
func Reset() {
	access.Lock()
	defer access.Unlock()
	for id, s := range all {
		s.close()
		delete(all, id)
	}
}

func floats(a []float32) []byte {
	if len(a) == 0 {
		return nil
	}
	return unsafe.Slice((*byte)(unsafe.Pointer(&a[0])), len(a)*4)
}

func open(body []byte) ([]byte, error) {
	p := Plan{}
	if err := json.Unmarshal(body, &p); err != nil {
		return nil, err
	}
	if err := p.check(); err != nil {
		return nil, err
	}
	q := p.c()
	need, _, free := float64(C.engine_bytes(&q)), 0, 0.0
	if _, free = memory(); free > 0 && need > .9*free {
		return nil, errors.New("The grid needs " + strconv.FormatFloat(need/1e9, 'f', 1, 64) + " GB, and " + strconv.FormatFloat(free/1e9, 'f', 1, 64) + " GB are free.")
	}
	e := C.engine_new(&q)
	if e == nil {
		return nil, errors.New("Windows did not give enough memory.")
	}
	n := runtime.NumCPU()
	if p.Threads > 0 {
		n = min(n, p.Threads)
	}
	n = max(1, min(n, C.MOSTTHREADS))
	s := &session{plan: p, e: e, threads: n, out: map[string][]float32{}}
	s.best = way{1, max(1, min(n, p.Y/12))}
	s.failed.Store("")
	access.Lock()
	next++
	id := next
	all[id] = s
	access.Unlock()
	return json.Marshal(map[string]any{"id": id, "threads": n, "bytes": need})
}

// Handle answers one request of the page. The address is about, new, or a word and the number of a session.
func Handle(address string, post bool, body []byte) ([]byte, error) {
	part := strings.Split(address, "/")
	switch {
	case part[0] == "about":
		total, free := memory()
		return json.Marshal(map[string]any{"threads": runtime.NumCPU(), "kind": []string{"SSE2", "AVX2", "AVX-512"}[Kind()], "memory": total, "free": free})
	case part[0] == "new" && post:
		return open(body)
	case len(part) < 2:
		return nil, errors.New("Unknown request")
	}
	id, _ := strconv.Atoi(part[1])
	access.Lock()
	s := all[id]
	if part[0] == "free" && s != nil {
		delete(all, id)
		s.close()
	}
	access.Unlock()
	if s == nil {
		return nil, errors.New("The engine has no such run.")
	}
	number := func(i int) int {
		if i < len(part) {
			if n, err := strconv.Atoi(part[i]); err == nil {
				return n
			}
		}
		return -1
	}
	if !post {
		switch part[0] {
		case "state":
			w := s.best
			return json.Marshal(map[string]any{"busy": s.busy.Load(), "part": math.Float64frombits(s.part.Load()), "error": s.failed.Load(), "pace": math.Float64frombits(s.pace.Load()), "steps": w.slots, "strips": w.strips})
		case "out":
			if s.busy.Load() || len(part) != 5 {
				return nil, errors.New("The engine is busy.")
			}
			b, from, size := floats(s.out[part[2]]), number(3), number(4)
			if from < 0 || size < 1 || from+size > len(b) {
				return nil, errors.New("There is no such result.")
			}
			return b[from : from+size], nil
		}
		return nil, errors.New("Unknown request")
	}
	switch part[0] {
	case "free":
		return nil, nil
	case "stop":
		atomic.StoreInt32((*int32)(unsafe.Pointer(&s.e.stop)), 1)
		return nil, nil
	}
	if s.busy.Load() {
		return nil, errors.New("The engine is busy.")
	}
	switch part[0] {
	case "model":
		m, ok := models[strings.Join(part[2:3], "")]
		from, size := number(3), s.plan.Nx*s.plan.Ny*s.plan.Nz*4
		if !ok || s.ready || s.e.model[m] == nil || from < 0 || from%4 != 0 || from+len(body) > size {
			return nil, errors.New("This part of the model does not fit.")
		}
		copy(unsafe.Slice((*byte)(unsafe.Pointer(s.e.model[m])), size)[from:], body)
		return nil, nil
	case "data":
		from, size := number(2), number(3)
		if size < 4 || size%4 != 0 || size > 4e9 || from < 0 || from+len(body) > size {
			return nil, errors.New("The records do not fit.")
		}
		if len(s.data)*4 != size {
			a, err := buffer(size / 4)
			if err != nil {
				return nil, err
			}
			s.data = a
		}
		copy(floats(s.data)[from:], body)
		return nil, nil
	case "ready":
		if s.ready {
			return nil, errors.New("The model is there already.")
		}
		s.ready = true
		return nil, s.start(func() error {
			if err := s.fill(-4, s.plan.X+4, nil); err != nil {
				return err
			}
			if s.plan.Elastic {
				if err := s.knit(); err != nil {
					return err
				}
			} else if C.engine_edges(s.e) == 0 {
				return errors.New("Windows did not give enough memory.")
			}
			C.engine_spare(s.e)
			return nil
		})
	case "run":
		j := Job{}
		if err := json.Unmarshal(body, &j); err != nil {
			return nil, err
		}
		if !s.ready || s.failed.Load() != "" && s.near == nil && s.e.edge[0].p == nil && s.e.past[0][0] == nil {
			return nil, errors.New("The model is not ready.")
		}
		s.out = map[string][]float32{}
		return nil, s.start(func() error { return s.run(j) })
	}
	return nil, errors.New("Unknown request")
}
