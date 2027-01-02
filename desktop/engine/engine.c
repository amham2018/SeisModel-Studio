// Memory, model and borders of the 3D engine. The time steps are in sweep.h.
#include "engine.h"
#include <math.h>
#include <stdlib.h>
#include <string.h>
#ifdef _WIN32
#include <windows.h>
void *engine_take(size_t n) { return VirtualAlloc(NULL, n, MEM_RESERVE | MEM_COMMIT, PAGE_READWRITE); }
void engine_give(void *p, size_t n) { (void)n; if (p) VirtualFree(p, 0, MEM_RELEASE); }
void engine_yield(void) { SwitchToThread(); }
#else
#include <sys/mman.h>
#include <sched.h>
void *engine_take(size_t n) { void *p = mmap(NULL, n, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0); if (p == MAP_FAILED) return NULL; madvise(p, n, 14); return p; }
void engine_give(void *p, size_t n) { if (p) munmap(p, n); }
void engine_yield(void) { sched_yield(); }
#endif

static float *take(engine *e, size_t floats) {
  // The first sample of a row lies on a cache line. Every array starts at another place in its page.
  const size_t n = (floats + 4096) * sizeof(float); if (e->holds >= FIELDS + MODELS + 64) return NULL;
  char *p = engine_take(n); if (!p) return NULL;
  const int i = e->holds++; e->held[i] = p; e->size[i] = n;
  return (float *)p + 12 + 16 * (5 * i % 200);
}
static void sizes(const plan *p, int64_t *row, int64_t *S, int64_t *N) { *row = (p->Z + 2 * HALO + 15) / 16 * 16; *S = (p->Y + 2 * HALO) * *row; *N = (p->X + 2 * HALO) * *S; }
static int used(const plan *p, int f) {
  if (p->elastic) return f >= SVX && f <= MYZ ? 1 : f == N55 ? p->lossy || p->tilt : f >= STP && f < SAX ? p->lossy : f >= SAX && f < G0 + 9 ? p->tilt : f >= G0 + 9 && f < SGOX ? p->tilt && p->lossy : 0;
  if (f >= SVX) return 0;
  switch (f) {
    case FP: case FVX: case FVY: case FVZ: case FR: case FK: return 1;
    case FQ: case FKE: case FKG: return p->aniso;
    case FNA: case FNB: case FNC: case FA: case FW: return p->tilt;
    case FU: case FV: case FT: return p->calm;
    case FLT: case FM0: case FM1: case FM2: return p->lossy;
    case FM3: case FM4: case FM5: return p->lossy && p->aniso;
    case FG: return p->zero;
  }
  return 0;
}
static int models(const plan *p, int m) {
  if (p->elastic) return m >= E11 && m <= ERHOZ ? 1 : m == ENODE || m == AX || m == AY ? p->tilt : m == ETP || m == ETS ? p->lossy : 0;
  return m < E11 && (m == VP || m == RHO || (m == LOSS && p->lossy) || ((m == EPS || m == DELTA) && p->aniso) || ((m == AX || m == AY) && p->tilt));
}
double engine_bytes(const plan *p) {
  int64_t row, S, N; sizes(p, &row, &S, &N); double n = 0;
  for (int f = 0; f < FIELDS; f++) n += used(p, f) * (double)N;
  for (int m = 0; m < MODELS; m++) n += models(p, m) * (double)p->nx * p->ny * p->nz;
  return 4 * (n + 40. * ((double)p->Y * p->Z + (double)p->X * p->Z + (double)p->X * p->Y) * (p->elastic ? 4.4 : p->tilt ? 2 : 1));
}
engine *engine_new(const plan *p) {
  engine *e = calloc(1, sizeof(engine) + 128); if (!e) return NULL; // counters of neighbours stay on lines of their own
  e->p = *p; sizes(p, &e->row, &e->S, &e->N); e->top = p->free ? 0 : p->edge; e->low = p->free ? 1 : 0; e->shot[0] = -1;
  for (int m = 0; m < MODELS; m++) if (models(p, m) && !(e->model[m] = take(e, (size_t)p->nx * p->ny * p->nz))) { engine_free(e); return NULL; }
  for (int f = 0; f < FIELDS; f++) if (used(p, f) && !engine_hold(e, f)) { engine_free(e); return NULL; }
  return e;
}
int engine_hold(engine *e, int f) { return e->f[f] || (e->f[f] = take(e, e->N)); }
void engine_free(engine *e) { if (!e) return; for (int i = 0; i < e->holds; i++) engine_give(e->held[i], e->size[i]); free(e); }
void engine_spare(engine *e) {
  if (e->p.aniso) return; // the rock next to each shot is made again
  for (int m = 0; m < MODELS; m++) if (e->model[m]) for (int i = 0; i < e->holds; i++) if ((char *)e->model[m] >= (char *)e->held[i] && (char *)e->model[m] < (char *)e->held[i] + e->size[i]) { engine_give(e->held[i], e->size[i]); e->held[i] = NULL; e->model[m] = NULL; break; }
}

static double firm(const plan *p, double t) { if (!p->lossy || t == 0) return 1; const double a = 1 - t * (p->real[0] + p->real[1] + p->real[2]), b = t * (p->imag[0] + p->imag[1] + p->imag[2]), m = hypot(a, b); return (m + a) / (2 * m * m); }
static double upright(const engine *e, int64_t q) {
  if (!e->p.tilt) return 1; const double ax = e->model[AX][q], ay = e->model[AY][q], s = fmin(1, ax * ax + ay * ay), g = 1 + 2 * (double)e->model[EPS][q] * s;
  return sqrt(.5 * g + .5 * sqrt(fmax(0, g * g - 8 * ((double)e->model[EPS][q] - e->model[DELTA][q]) * s * (1 - s))));
}
static int clamp(int v, int n) { return v < 0 ? 0 : v >= n ? n - 1 : v; }

int engine_fill(engine *e, int i0, int i1, int nearx, int neary, int nearz, double *fastest) {
  const plan *p = &e->p; const int E = p->edge, H = HALO, top = e->top; float **f = e->f, *const *m = e->model; double vmax = 0;
  for (int i = i0; i < i1; i++) for (int j = -H; j < p->Y + H; j++) {
    const int64_t c0 = ((int64_t)clamp(i - E, p->nx) * p->ny + clamp(j - E, p->ny)) * p->nz; int64_t o = (int64_t)(i + H) * e->S + (int64_t)(j + H) * e->row;
    for (int k = -H; k < p->Z + H; k++, o++) {
      const int64_t c = c0 + clamp(k - top, p->nz); const double v = p->zero ? m[VP][c] / 2. : m[VP][c], d = p->zero ? 2000 / v / upright(e, c) : m[RHO][c] * 1000.;
      if (!(v > 0 && d > 0 && v * d < 1e9)) return 1;
      const double stiff = p->lossy ? firm(p, m[LOSS][c]) : 1, u = p->lossy ? v * sqrt(stiff) : v; if (u > vmax) vmax = u;
      f[FR][o] = (float)d; f[FK][o] = (float)(d * v * v * p->dt * stiff); if (p->lossy) f[FLT][o] = m[LOSS][c];
      if (p->aniso) {
        const int64_t q = p->free && k < 0 ? c0 + clamp(-k, p->nz) : c; double a = m[EPS][q], b = m[DELTA][q]; // the rock mirrors at a free surface
        if (!(b > -.5 && a >= b - 1e-6 && a < 2)) return 2;
        if (nearx >= 0) { const double r = sqrt((double)(i - E - nearx) * (i - E - nearx) + (double)(j - E - neary) * (j - E - neary) + (double)(k - top - nearz) * (k - top - nearz)) / 15; if (r < 1) a = b + (a - b) * r * r * (3 - 2 * r); }
        const double g0 = 1 + 2 * fmax(a, b), g1 = sqrt(1 + 2 * b); f[FKE][o] = (float)(f[FK][o] * g0); f[FKG][o] = (float)(f[FK][o] * g1); if (u * sqrt(g0) > vmax) vmax = u * sqrt(g0);
        if (p->tilt) {
          int past = E - i; const int depth[6] = { i - (p->X - 1 - E), E - j, j - (p->Y - 1 - E), p->free ? 0 : E - k, k - (p->Z - 1 - E), 0 }; for (int n = 0; n < 6; n++) if (depth[n] > past) past = depth[n];
          const double w = fmax(0, 1 - past / (double)TURN), s = k <= 0 && p->free ? (k < 0 ? -1 : 0) : w * w * (3 - 2 * w); double ax = m[AX][q] * s, ay = m[AY][q] * s; const double l = hypot(ax, ay); if (l > 1) { ax /= l; ay /= l; }
          f[FNA][o] = (float)ax; f[FNB][o] = (float)ay; f[FNC][o] = (float)sqrt(fmax(0, 1 - ax * ax - ay * ay));
        }
      }
    }
  }
  // Exploding reflectors. They go on through the absorbing sides, so that they do not end at the edge of the area.
  if (p->zero) for (int i = i0 < 0 ? 0 : i0; i < i1 && i < p->X; i++) for (int j = 0; j < p->Y; j++) {
    const int64_t q = ((int64_t)clamp(i - E, p->nx) * p->ny + clamp(j - E, p->ny)) * p->nz, o = (int64_t)(i + H) * e->S + (int64_t)(j + H) * e->row + top + H;
    for (int k = e->low > 1 ? e->low : 1; k < p->nz; k++) {
      const double a = (double)m[VP][q + k - 1] * m[RHO][q + k - 1] * upright(e, q + k - 1), b = (double)m[VP][q + k] * m[RHO][q + k] * upright(e, q + k);
      if (fabs(b - a) > 1e-6 * (a + b)) { const double g = (b - a) / (b + a) * p->dt / p->hz; for (int s = -2; s < 2; s++) { const int n = k + s; if (n >= e->low && n < p->nz) f[FG][o + n] += (float)(g * (p->lossy ? firm(p, m[LOSS][q + n]) : 1) * m[VP][q + n] * (s == -2 || s == 1 ? -1. / 16 : 9. / 16)); } }
    }
  }
  if (vmax > *fastest) *fastest = vmax;
  return 0;
}

int engine_edges(engine *e) {
  const plan *p = &e->p; const int L = LAYER, X = p->X, Y = p->Y, Z = p->Z; const int count[3] = { X, Y, Z }; const double h[3] = { p->hx, p->hy, p->hz }; float *t[3][4];
  for (int d = 0; d < 3; d++) { const int start = d < 2 || !p->free, n = count[d] + 2 * HALO; const double most = 3 * p->vmax * log(1e5) / (2 * L * h[d]);
    for (int half = 0; half < 2; half++) { float *a = take(e, n), *b = take(e, n); if (!a || !b) return 0; t[d][2 * half] = a; t[d][2 * half + 1] = b;
      for (int q = 0; q < n; q++) { const double x = q - HALO + half * .5, u = fmin(1, fmax(start ? (L - x) / L : 0, fmax((x - (count[d] - 1 - L)) / L, 0))), s = most * u * u, g = M_PI * p->freq * (1 - u), k = u ? exp(-(s + g) * p->dt) : 0; b[q] = (float)k; a[q] = (float)(u ? s / (s + g) * (k - 1) : 0); } } }
  const int all[6][7] = { { 0, L, 0, Y, 0, Z, 0 }, { X - L - 1, X, 0, Y, 0, Z, 0 }, { 0, X, 0, L, 0, Z, 1 }, { 0, X, Y - L - 1, Y, 0, Z, 1 }, { 0, X, 0, Y, Z - L - 1, Z, 2 }, { 0, X, 0, Y, 0, L, 2 } };
  const int64_t step[3] = { e->S, e->row, 1 }; e->layers = p->free ? 5 : 6;
  for (int n = 0; n < e->layers; n++) { layer *l = &e->edge[n]; const int d = all[n][6]; memcpy(l->range, all[n], sizeof l->range); l->step = step[d]; l->h = h[d];
    for (int half = 0; half < 2; half++) { l->a[half] = t[d][2 * half]; l->b[half] = t[d][2 * half + 1]; }
    const size_t size = (size_t)(all[n][1] - all[n][0]) * (all[n][3] - all[n][2]) * (all[n][5] - all[n][4]) + 16;
    if (!(l->p = take(e, size)) || !(l->q = take(e, size)) || (p->tilt && d == 2 && (!(l->s = take(e, size)) || !(l->w = take(e, size))))) return 0; }
  return 1;
}

// Elastic rock of the planes from i0 to i1, with halo.
int solid_fill(engine *e, int i0, int i1, double *fastest) {
  const plan *p = &e->p; const int E = p->edge, H = HALO, top = e->top; float **f = e->f, *const *m = e->model; double most = 0;
  static const int pair[][2] = { { C11, E11 }, { C13, E13 }, { C33, E33 }, { C66, E66 }, { MXZ, E55 }, { SBX, ERHO }, { SBZ, ERHOZ }, { STP, ETP }, { STS, ETS }, { N55, ENODE } };
  for (int i = i0; i < i1; i++) for (int j = -H; j < p->Y + H; j++) {
    const int64_t c0 = ((int64_t)clamp(i - E, p->nx) * p->ny + clamp(j - E, p->ny)) * p->nz, o = (int64_t)(i + H) * e->S + (int64_t)(j + H) * e->row + H;
    for (size_t n = 0; n < sizeof pair / sizeof *pair; n++) if (m[pair[n][1]]) { const float *a = m[pair[n][1]] + c0; float *b = f[pair[n][0]] + o; for (int k = -H; k < p->Z + H; k++) b[k] = a[clamp(k - top, p->nz)]; }
    for (int k = 0; k < p->nz; k++) { const double r = m[ERHO][c0 + k], v = m[E33][c0 + k] / r, u = m[E11][c0 + k] / r; if (!(v > 0 && u > 0 && v < 1e9 && u < 1e9 && m[E55][c0 + k] >= 0 && m[ERHOZ][c0 + k] > 0)) return 1; most = fmax(most, fmax(u, v)); }
    // The axis turns upright outside the model, because absorbing layers can be unstable in tilted rock.
    if (p->tilt) for (int k = -H; k < p->Z + H; k++) {
      const int64_t q = c0 + clamp(k - top, p->nz); const double a = m[AX][q], b = m[AY][q], r = hypot(a, b); const int past = (int)fmax(fmax(fmax(E - i, i - (p->X - 1 - E)), fmax(E - j, j - (p->Y - 1 - E))), fmax(p->free ? 0 : E - k, fmax(k - (p->Z - 1 - E), 0)));
      const double v = fmax(0, 1 - past / (E > SIDE ? E - SIDE : .25 * E)), g = r ? sin(asin(fmin(1, r)) * v * v * (3 - 2 * v)) / r : 0; f[SAX][o + k] = (float)(a * g); f[SAY][o + k] = (float)(b * g); f[SAZ][o + k] = (float)sqrt(fmax(0, 1 - (a * a + b * b) * g * g));
    }
  }
  if (sqrt(most) > *fastest) *fastest = sqrt(most);
  return 0;
}
static float two(float a, float b) { return a > 0 && b > 0 ? 2 / (1 / a + 1 / b) : 0; }
static void turned(const engine *e, int64_t o, float *q) { // shear stiffness of the tilted rock along the three pairs of axes
  float *const *f = e->f; const float x = f[SAX][o] * f[SAX][o], y = f[SAY][o] * f[SAY][o], z = fmaxf(0, 1 - x - y), c = f[C66][o], u = f[N55][o] - c, v = f[C11][o] + f[C33][o] - 2 * f[C13][o] - 4 * f[N55][o];
  q[0] = c + u * (x + y) + v * x * y; q[1] = c + u * (x + z) + v * x * z; q[2] = c + u * (y + z) + v * y * z;
}
static float ratio(const engine *e, int64_t o, int n) { float q[3]; if (!(e->f[N55][o] > 0 && e->f[C66][o] > 0)) return 1; turned(e, o, q); return q[n] / e->f[n ? N55 : C66][o]; }
// The fill leaves c55 and the two densities where the results go, so the passes run upward, each node after all that read it.
void solid_knit(engine *e, int pass, int i0, int i1) {
  const plan *p = &e->p; float *const *f = e->f; const int64_t S = e->S, Y = e->row; const float dt = (float)p->dt;
  for (int i = i0; i < i1; i++) for (int j = 0; j < p->Y; j++) { const int64_t c = (int64_t)(i + HALO) * S + (int64_t)(j + HALO) * Y + HALO;
    for (int k = 0; k < p->Z; k++) { const int64_t o = c + k;
      if (pass == 0) { // reads c55 and density of the next planes
        const float *B = f[MXZ], *C = f[C66], *d = f[SBX];
        f[MXY][o] = two(two(C[o], C[o + S]), two(C[o + Y], C[o + S + Y])); f[MYZ][o] = two(B[o], B[o + Y]); f[SBY][o] = 2 * dt / (d[o] + d[o + Y]);
        if (p->lossy && !p->tilt) f[N55][o] = two(B[o], B[o - (k > 0)]);
      } else if (pass == 1) { // overwrites them
        float *B = f[MXZ], *d = f[SBX]; B[o] = two(B[o], B[o + S]); d[o] = 2 * dt / (d[o] + d[o + S]); f[SBZ][o] = dt / f[SBZ][o];
      } else if (pass == 2) {
        f[MXY][o] *= .25f * (ratio(e, o, 0) + ratio(e, o + S, 0) + ratio(e, o + Y, 0) + ratio(e, o + S + Y, 0)); f[MXZ][o] *= .25f * (ratio(e, o, 1) + ratio(e, o + S, 1) + ratio(e, o + 1, 1) + ratio(e, o + S + 1, 1)); f[MYZ][o] *= .25f * (ratio(e, o, 2) + ratio(e, o + Y, 2) + ratio(e, o + 1, 2) + ratio(e, o + Y + 1, 2));
      } else {
        const int64_t s = i ? S : 0, y = j ? Y : 0, z = k ? 1 : 0, step[3][2] = { { s, y }, { s, z }, { y, z } }; float q[3]; turned(e, o, q);
        for (int n = 0; n < 3; n++) { const float *a = f[MXY + n] + o; const int64_t u = step[n][0], v = step[n][1]; const float low = fminf(fminf(a[0], a[-u]), fminf(a[-v], a[-u - v])); f[SH0 + n][o] = q[n] > 0 ? sqrtf(fmaxf(0, fminf(1, low / q[n]))) : 0; }
      } } }
}
int solid_edges(engine *e) {
  const plan *p = &e->p; const int n[3] = { p->X, p->Y, p->Z }; const size_t size[3] = { (size_t)p->Y * p->Z, (size_t)p->X * p->Z, (size_t)p->X * p->Y };
  for (int d = 0; d < 3; d++) for (int q = 0; q < 6; q++) if (!(e->past[d][q] = take(e, size[d] * (2 * SIDE + 1))) || !(e->taper[d][q] = take(e, n[d]))) return 0;
  return 1;
}
void solid_level(engine *e, int level) {
  const plan *p = &e->p; const int n[3] = { p->X, p->Y, p->Z }, Q = SIDE; const double h[3] = { p->hx, p->hy, p->hz }, side = level == 2 ? 1 : .03, base = level == 2, shift = level == 1 ? 1.5 : 0;
  for (int d = 0; d < 3; d++) { const int start = d < 2 || !p->free; const double most = 3 * p->vmax * log(1e5) / (2 * Q * h[d]), extra = d < 2 ? side : base;
    for (int s = 0; s < 2; s++) for (int q = 0; q < n[d]; q++) { const double x = q + s / 2., v = fmin(1, fmax(start ? (Q - x) / Q : 0, fmax((x - (n[d] - 1 - Q)) / Q, 0))), g = most * v * v, u = M_PI * p->freq * (shift ? shift : 1 - v), b = v ? exp(-(g + u) * p->dt) : 0;
      e->taper[d][2 * s + 1][q] = (float)b; e->taper[d][2 * s][q] = (float)(v && level < 2 ? g / (g + u) * (b - 1) : 0); e->taper[d][4 + s][q] = (float)exp(-extra * g * p->dt); } }
}

static void wipe(float *a, size_t n, int part, int parts) { if (a) { const size_t o = n * part / parts; memset(a + o, 0, (n * (part + 1) / parts - o) * sizeof(float)); } }
// Silence before a run. The threads share the work.
void engine_rest(engine *e, int part, int parts) {
  if (e->p.elastic) {
    for (int f = SVX; f <= SYZ; f++) wipe(e->f[f], e->N, part, parts);
    for (int f = SM0; f < SAX; f++) wipe(e->f[f], e->N, part, parts);
    for (int f = G0; f < SGOX; f++) wipe(e->f[f], e->N, part, parts);
    if (e->mode == 1) { wipe(e->f[FPEAK], e->N, part, parts); wipe(e->f[FWHEN], e->N, part, parts); }
    if (e->mode == 2) for (int f = STURNX; f <= STURNY; f++) wipe(e->f[f], e->N, part, parts);
    const plan *p = &e->p; const size_t size[3] = { (size_t)p->Y * p->Z, (size_t)p->X * p->Z, (size_t)p->X * p->Y };
    for (int d = 0; d < 3; d++) for (int n = 0; n < 6; n++) wipe(e->past[d][n], size[d] * (2 * SIDE + 1), part, parts);
    return;
  }
  static const int list[] = { FP, FQ, FVX, FVY, FVZ, FM0, FM1, FM2, FM3, FM4, FM5 };
  for (size_t n = 0; n < sizeof list / sizeof *list; n++) wipe(e->f[list[n]], e->N, part, parts);
  if (e->mode == 1) { wipe(e->f[FPEAK], e->N, part, parts); wipe(e->f[FWHEN], e->N, part, parts); }
  for (int n = 0; n < e->layers; n++) { layer *l = &e->edge[n]; const int *b = l->range; const size_t size = (size_t)(b[1] - b[0]) * (b[3] - b[2]) * (b[5] - b[4]); wipe(l->p, size, part, parts); wipe(l->q, size, part, parts); wipe(l->s, size, part, parts); wipe(l->w, size, part, parts); }
}
void engine_begin(engine *e) { for (int i = 0; i < MOSTTHREADS; i++) { atomic_store(&e->count[i].done, 0); atomic_store(&e->count[i].curl, 0); } }

// Nodes that the fastest wave has not reached yet stay at rest. The box includes the halo.
void engine_box(const engine *e, int t, int *box) {
  const plan *p = &e->p; const int n[3] = { p->X, p->Y, p->Z }; const double h[3] = { p->hx, p->hy, p->hz };
  for (int d = 0; d < 3; d++) {
    int a = 0, b = n[d]; if (e->shot[0] >= 0 && e->mode < 2) { const int64_t r = (int64_t)ceil(p->vmax * t * p->dt / h[d]) + 12; if (e->shot[d] - r > a) a = (int)(e->shot[d] - r); if (e->shot[d] + r + 1 < b) b = (int)(e->shot[d] + r + 1); }
    box[2 * d] = a + HALO; box[2 * d + 1] = b + HALO;
  }
}

// The nodes of one plane of the model, in the order of the step at which their strongest pressure came.
void engine_sort(engine *e, int x, int *starts, int *nodes, int limit) {
  const plan *p = &e->p; const int64_t o = (int64_t)(x + p->edge + HALO) * e->S + (int64_t)(p->edge + HALO) * e->row + e->top + HALO; const float *when = e->f[FWHEN] + o;
  memset(starts, 0, (size_t)(limit + 2) * sizeof(int));
  for (int j = 0; j < p->ny; j++) for (int k = 0; k < p->nz; k++) { const int t = (int)when[j * e->row + k] - p->lead; if (t >= 1 && t <= limit) starts[t + 1]++; }
  for (int t = 0; t < limit + 1; t++) starts[t + 1] += starts[t];
  for (int j = 0; j < p->ny; j++) for (int k = 0; k < p->nz; k++) { const int t = (int)when[j * e->row + k] - p->lead; if (t >= 1 && t <= limit) nodes[starts[t]++] = j * p->nz + k; }
  for (int t = limit + 1; t > 0; t--) starts[t] = starts[t - 1]; starts[0] = 0;
}

int engine_kind(void) {
  __builtin_cpu_init();
  return __builtin_cpu_supports("avx512f") && __builtin_cpu_supports("avx512vl") && __builtin_cpu_supports("avx512dq") && __builtin_cpu_supports("avx512bw") ? 2 : __builtin_cpu_supports("avx2") && __builtin_cpu_supports("fma") ? 1 : 0;
}
void engine_sweep(engine *e, int kind, int slot, int strip, int slots, int strips, int from, int to) {
  if (e->p.elastic) {
    float *room = calloc((size_t)ROWS * e->row + 16, sizeof(float)); if (!room) { atomic_store(&e->stop, 2); return; }
    (kind == 2 ? solid_avx512 : kind == 1 ? solid_avx2 : solid_base)(e, slot, strip, slots, strips, from, to, room); free(room); return;
  }
  float *room = NULL; if (e->p.lossy && !(room = malloc((size_t)e->S * 2 * sizeof(float)))) { atomic_store(&e->stop, 2); return; }
  (kind == 2 ? sweep_avx512 : kind == 1 ? sweep_avx2 : sweep_base)(e, slot, strip, slots, strips, from, to, room);
  free(room);
}
