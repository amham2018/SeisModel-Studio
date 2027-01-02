// The time steps of the 3D engine, compiled once for each kind of processor. SWEEP is the name of this version.
//
// Several steps run through the grid together, each some planes behind the one before, so that most data is read from the
// cache. A step is shared by threads that take strips of rows. Each thread says how many planes it has finished, and waits
// until the planes that it needs are there. No lock and no common stop after a step.
#include "engine.h"
#include <math.h>
#include <string.h>
#include <immintrin.h>

#define long ptrdiff_t
#define CLEAN(v) (v) // the threads round denormal numbers to zero
#define static_kernel static
#include "kernel.inc"

typedef struct { engine *e; int i0, i1, j0, j1, k0, k1, t; float *old[2]; } work;

static inline void until(engine *e, _Atomic int64_t *c, int64_t value) {
  for (int n = 0; atomic_load_explicit(c, memory_order_acquire) < value; n++) {
    if (n < 4000) _mm_pause();
    else { if (atomic_load_explicit(&e->stop, memory_order_relaxed)) return; engine_yield(); }
  }
}

#define AT(i, j, k) ((int64_t)(i) * e->S + (int64_t)(j) * e->row + (k))

static void edges(work *w, int pressure, int i) {
  engine *e = w->e; const plan *p = &e->p; float **f = e->f;
  const int S = (int)e->S, Y = (int)e->row, tilt = p->tilt, aniso = p->aniso;
  for (int n = 0; n < e->layers; n++) {
    const layer *l = &e->edge[n]; const int *b = l->range, g = i - HALO;
    if (g < b[0] || g >= b[1]) continue;
    const int j0 = w->j0 > b[2] + HALO ? w->j0 : b[2] + HALO, j1 = w->j1 < b[3] + HALO ? w->j1 : b[3] + HALO, k0 = b[4] + HALO, k1 = b[5] + HALO;
    if (j0 >= j1 || k0 >= w->k1 || k1 <= w->k0) continue;
    const int64_t o = ((int64_t)(g - b[0]) * (b[3] - b[2]) + (j0 - HALO - b[2])) * (b[5] - b[4]);
    const int D = (int)l->step, upright = D == 1; float *v = f[upright ? FVZ : D == S ? FVX : FVY];
    if (pressure) {
      if (aniso) edgeUp3(S, Y, i, i + 1, j0, j1, k0, k1, D, !upright ? 0 : tilt ? 2 : 1, v, f[FP], f[FQ], f[FK], f[FKE], f[FKG], l->p + o, l->a[0], l->b[0], (float)(1 / l->h));
      else edgePressure3(S, Y, i, i + 1, j0, j1, k0, k1, D, v, f[FP], f[FK], l->p + o, l->a[0], l->b[0], (float)(1 / l->h));
      if (tilt && upright) edgeUp3(S, Y, i, i + 1, j0, j1, k0, k1, 1, 3, f[FW], f[FP], f[FQ], f[FK], f[FKE], f[FKG], l->w + o, l->a[0], l->b[0], (float)(1 / l->h));
    } else
      edgeVelocity3(S, Y, i, i + 1, j0, j1, k0, k1, D, f[upright && aniso && !tilt ? FQ : FP], v, f[FR], l->q + o, l->a[1], l->b[1], (float)(2 * p->dt / l->h));
  }
}

static void axis_edges(work *w, int i) {
  engine *e = w->e; const int g = i - HALO;
  for (int n = 0; n < e->layers; n++) {
    const layer *l = &e->edge[n]; const int *b = l->range;
    if (l->step != 1 || g < b[0] || g >= b[1] || b[4] + HALO >= w->k1 || b[5] + HALO <= w->k0) continue;
    const int64_t o = ((int64_t)(g - b[0]) * (b[3] - b[2]) + (w->j0 - HALO - b[2])) * (b[5] - b[4]);
    edgeAxis3((int)e->S, (int)e->row, i, i + 1, w->j0, w->j1, b[4] + HALO, b[5] + HALO, e->f[FP], e->f[FQ], e->f[FA], l->s + o, l->a[0], l->b[0], (float)(1 / l->h));
  }
}

// A source is a strain, so that it relaxes as well. It drives both stresses of anisotropic rock.
static inline void push(engine *e, int second, int64_t k, float v) {
  float **f = e->f; const plan *p = &e->p; float *a = f[second ? FQ : FP];
  if (!p->lossy) { a[k] += v; return; }
  const double half = (p->gain[0] + p->gain[1] + p->gain[2]) / 2, t = (double)f[FLT][k] * v;
  a[k] += (float)(v - half * t);
  for (int l = 0; l < 3; l++) f[FM0 + (second ? 3 : 0) + l][k] += (float)(p->gain[l] * t);
}
static inline void add(engine *e, int64_t k, float v) {
  float **f = e->f;
  if (e->p.aniso) { push(e, 1, k, v); push(e, 0, k, v * (f[FKE][k] + f[FKG][k]) / (f[FK][k] + f[FKG][k])); }
  else push(e, 0, k, v);
}

// One finished plane of a step: sources, free surface, and everything that reads the pressure.
static void finish(work *w, int i) {
  engine *e = w->e; const plan *p = &e->p; float **f = e->f, *P = f[p->aniso ? FQ : FP];
  const int t = w->t, g = i - HALO, E = p->edge, top = e->top, rows = w->j1 - w->j0;
  if (e->mode < 2) {
    const double time = (t + .5 - p->lead) * p->dt, y = pow(M_PI * p->freq * time, 2);
    if (y < 60) {
      if (e->shot[0] == g && e->shot[1] + HALO >= w->j0 && e->shot[1] + HALO < w->j1)
        add(e, AT(i, e->shot[1] + HALO, e->shot[2] + HALO), (float)(e->strength * time * exp(-y)));
      else if (p->zero) {
        const float a = (float)((1 - 2 * y) * exp(-y)); const float *G = f[FG];
        for (int j = w->j0; j < w->j1; j++) for (int64_t k = AT(i, j, w->k0), q = AT(i, j, w->k1); k < q; k++) if (G[k] != 0) add(e, k, a * G[k]);
      }
    }
  } else {
    const double s = p->ns - 1 - (t + .5) / p->every; const int j = (int)floor(s); const float u = (float)(s - j);
    if (j >= 1 && j + 2 < p->ns) for (int r = e->planes[g]; r < e->planes[g + 1]; r++) {
      const int64_t k = e->at[r], line = (k - AT(i, 0, 0)) / e->row; if (line < w->j0 || line >= w->j1) continue;
      const float *q = e->data + (int64_t)r * p->ns + j, a = q[-1], b = q[0], c = q[1], d = q[2];
      add(e, k, e->gain[r] * (b + .5f * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))));
    }
  }
  if (p->free) for (int n = 0; n <= p->aniso; n++) freePressure3((int)e->S, (int)e->row, i, i + 1, w->j0, w->j1, HALO, f[n ? FQ : FP]);
  if (e->mode == 0) {
    const int s = t + 1 - p->lead; if (s < 0 || s % p->every || s / p->every >= p->ns) return; const int j = s / p->every;
    for (int r = e->planes[g]; r < e->planes[g + 1]; r++) { const int64_t k = e->at[r], line = (k - AT(i, 0, 0)) / e->row; if (line >= w->j0 && line < w->j1) e->traces[(int64_t)e->number[r] * p->ns + j] = P[k]; }
    const int x = g - E; if (!e->gap || j % e->gap || x < 0 || x >= p->nx) return;
    const int *a = e->thin, wy = e->wide[1], wz = e->wide[2], wx = e->wide[0]; float *m = e->film + (int64_t)(j / e->gap) * ((int64_t)wx * wz + (int64_t)wx * wy + (int64_t)wy * wz);
    if (x % a[0] == 0) {
      const int line = e->cut[1] + E + HALO; if (line >= w->j0 && line < w->j1) for (int k = 0; k < wz; k++) m[(int64_t)x / a[0] * wz + k] = P[AT(i, line, k * a[2] + top + HALO)];
      for (int q = 0; q < wy; q++) { const int l = q * a[1] + E + HALO; if (l >= w->j0 && l < w->j1) m[(int64_t)wx * wz + (int64_t)x / a[0] * wy + q] = P[AT(i, l, e->cut[2] + top + HALO)]; }
    }
    if (x == e->cut[0]) for (int q = 0; q < wy; q++) { const int l = q * a[1] + E + HALO; if (l >= w->j0 && l < w->j1) for (int k = 0; k < wz; k++) m[(int64_t)wx * wz + (int64_t)wx * wy + (int64_t)q * wz + k] = P[AT(i, l, k * a[2] + top + HALO)]; }
  } else if (e->mode == 1 && rows > 0)
    strongest3((int)e->S, (int)e->row, i, i + 1, w->j0, w->j1, w->k0, w->k1, P, f[FPEAK], f[FWHEN], (float)(t + 1));
  else if (e->mode == 2) {
    const int now = e->last - t - 1, x = g - E; if (now < 1 || now > e->limit || x < 0 || x >= p->nx) return;
    const int *s = e->starts + (int64_t)x * (e->limit + 2); const int64_t model = (int64_t)x * p->ny * p->nz; const int *nodes = e->nodes + model;
    for (int n = s[now]; n < s[now + 1]; n++) {
      const int q = nodes[n], j = q / p->nz + E + HALO; if (j < w->j0 || j >= w->j1) continue;
      const int64_t k = AT(i, j, q % p->nz + top + HALO); const float a = f[FPEAK][k]; e->num[model + q] = P[k] * a; e->den[model + q] = a * a;
    }
  }
}

static void keep_old(work *w, int i) {
  engine *e = w->e; if (!e->p.lossy) return;
  for (int n = 0; n <= e->p.aniso; n++) memcpy(w->old[n] + (int64_t)w->j0 * e->row, e->f[n ? FQ : FP] + AT(i, w->j0, 0), (size_t)(w->j1 - w->j0) * e->row * sizeof(float));
}
static void fade(work *w, int i) {
  engine *e = w->e; const plan *p = &e->p; if (!p->lossy) return; const int64_t o = AT(i, 0, 0);
  for (int n = 0; n <= p->aniso; n++) { float **m = e->f + FM0 + 3 * n;
    fade3((int)e->row, w->j0, w->j1, w->k0, w->k1, e->f[n ? FQ : FP] + o, w->old[n], e->f[FLT] + o, m[0] + o, m[1] + o, m[2] + o,
      (float)p->decay[0], (float)p->decay[1], (float)p->decay[2], (float)p->gain[0], (float)p->gain[1], (float)p->gain[2]); }
}

void SWEEP(engine *e, int slot, int strip, int slots, int strips, int from, int to, float *room) {
  _mm_setcsr(_mm_getcsr() | 0x8040);
  const plan *p = &e->p; float **f = e->f; const int S = (int)e->S, Y = (int)e->row, H = HALO;
  const double least = fmin(p->hx, fmin(p->hy, p->hz)), soft = sqrt(.02) * least;
  const float cx = (float)(1 / p->hx), cy = (float)(1 / p->hy), cz = (float)(1 / p->hz), dx = (float)(2 * p->dt / p->hx), dy = (float)(2 * p->dt / p->hy), dz = (float)(2 * p->dt / p->hz), two = (float)(2 * p->dt);
  const float sx = (float)(soft / p->hx), sy = (float)(soft / p->hy), sz = (float)(soft / p->hz);
  // How far a step stays behind itself: velocity, stress along the axis, pressure. ahead: planes that the step before must be in front.
  const int lagV = p->tilt ? 4 : 0, lagP = p->tilt ? 11 : 3, ahead = lagP + 5;
  const int64_t STRIDE = p->X + 64;
  counter *mine = &e->count[slot * strips + strip];
  work w = { .e = e, .old = { room, room + e->S } };
  for (int t = from + slot; t < to; t += slots) {
    int box[6]; engine_box(e, t, box); const int i0 = box[0], i1 = box[1], wide = box[3] - box[2]; w.t = t; w.i0 = i0; w.i1 = i1; w.k0 = box[4]; w.k1 = box[5];
    w.j0 = box[2] + (int)((int64_t)wide * strip / strips); w.j1 = box[2] + (int)((int64_t)wide * (strip + 1) / strips);
    const int64_t base = (int64_t)(t + 1) * STRIDE; const int settle = p->calm && t % CALM == 0, ck = p->free && w.k0 < H + 2 ? H + 2 : w.k0;
    counter *before = &e->count[((t - 1 - from) % slots) * strips], *same = &e->count[slot * strips];
    atomic_store_explicit(&mine->curl, base + i0 - 1, memory_order_release); atomic_store_explicit(&mine->done, base + i0, memory_order_release);
    for (int i = i0; i < i1 + lagP; i++) {
      if (t > from) for (int s = 0; s < strips; s++) until(e, &before[s].done, base - STRIDE + i + ahead);
      if (strip > 0) until(e, &same[strip - 1].done, base + i - 2);
      if (strip < strips - 1) until(e, &same[strip + 1].done, base + i - 2);
      if (atomic_load_explicit(&e->stop, memory_order_relaxed)) return;
      if (p->tilt && i < i1) {
        axis3(S, Y, i, i + 1, w.j0, w.j1, w.k0, w.k1, f[FP], f[FQ], f[FA], f[FNA], f[FNB], f[FNC], cx, cy, cz); axis_edges(&w, i);
        if (p->free) freeEven3(S, Y, i, i + 1, w.j0, w.j1, H, f[FA]);
      }
      const int v = i - lagV;
      if (v >= i0 && v < i1) {
        if (settle) {
          // The rotation of a plane is taken before any strip changes the velocity of this plane.
          const int a = w.j0 - (strip == 0), first = v == i0 && i0 > 1 ? v - 1 : v;
          curl3(S, Y, first, v + 1, a, w.j1, ck - 1, w.k1, f[FVX], f[FVY], f[FVZ], f[FR], f[FU], f[FV], f[FT], sx, sy, sz);
          atomic_store_explicit(&mine->curl, base + v, memory_order_release);
          if (strip > 0) until(e, &same[strip - 1].curl, base + v);
          if (strip < strips - 1) until(e, &same[strip + 1].curl, base + v);
          calm3(S, Y, v, v + 1, w.j0, w.j1, ck, w.k1, f[FVX], f[FVY], f[FVZ], f[FR], f[FU], f[FV], f[FT], sx, sy, sz);
        }
        if (p->tilt) velocityLean3(S, Y, v, v + 1, w.j0, w.j1, w.k0, w.k1, f[FP], f[FA], f[FVX], f[FVY], f[FVZ], f[FR], f[FNA], f[FNB], f[FNC], dx, dy, dz, two);
        else if (p->aniso) velocityUp3(S, Y, v, v + 1, w.j0, w.j1, w.k0, w.k1, f[FP], f[FQ], f[FVX], f[FVY], f[FVZ], f[FR], dx, dy, dz);
        else velocity3(S, Y, v, v + 1, w.j0, w.j1, w.k0, w.k1, f[FP], f[FVX], f[FVY], f[FVZ], f[FR], dx, dy, dz);
        edges(&w, 0, v);
        if (p->free) freeVelocity3(S, Y, v, v + 1, w.j0, w.j1, H, f[FVZ]);
      }
      if (p->tilt && i - 7 >= i0 && i - 7 < i1) {
        along3(S, Y, i - 7, i - 6, w.j0, w.j1, w.k0, w.k1, f[FVX], f[FVY], f[FVZ], f[FW], f[FNA], f[FNB], f[FNC]);
        if (p->free) freeEven3(S, Y, i - 7, i - 6, w.j0, w.j1, H, f[FW]);
      }
      const int q = i - lagP;
      if (q >= i0) {
        keep_old(&w, q);
        if (p->tilt) pressureLean3(S, Y, q, q + 1, w.j0, w.j1, w.k0, w.k1, f[FP], f[FQ], f[FVX], f[FVY], f[FVZ], f[FW], f[FK], f[FKE], f[FKG], f[FNA], f[FNB], f[FNC], cx, cy, cz);
        else if (p->aniso) pressureUp3(S, Y, q, q + 1, w.j0, w.j1, w.k0, w.k1, f[FP], f[FQ], f[FVX], f[FVY], f[FVZ], f[FK], f[FKE], f[FKG], cx, cy, cz);
        else pressure3(S, Y, q, q + 1, w.j0, w.j1, w.k0, w.k1, f[FP], f[FVX], f[FVY], f[FVZ], f[FK], cx, cy, cz);
        edges(&w, 1, q); fade(&w, q); finish(&w, q);
      }
      atomic_store_explicit(&mine->done, base + i + 1, memory_order_release);
    }
    atomic_store_explicit(&mine->done, base + STRIDE - 1, memory_order_release);
    atomic_fetch_add_explicit(&e->cells, (int64_t)(i1 - i0) * (w.j1 - w.j0) * (w.k1 - w.k0), memory_order_relaxed);
    if (strip == 0) { int old = atomic_load(&e->step); while (old < t + 1 && !atomic_compare_exchange_weak(&e->step, &old, t + 1)); }
  }
}
