// 3D acoustic waves on the processor, the same scheme as src/wave-volume.js. All threads share one grid.
#ifndef ENGINE_H
#define ENGINE_H
#include <stdint.h>
#include <stdatomic.h>
#include <stddef.h>

enum { HALO = 4, LAYER = 10, TURN = 8, CALM = 4, MOSTTHREADS = 256 };
enum { VP, RHO, LOSS, EPS, DELTA, AX, AY, MODELS };
// Fields of the grid. Not every kind of rock needs all of them.
enum { FP, FQ, FVX, FVY, FVZ, FR, FK, FKE, FKG, FNA, FNB, FNC, FA, FW, FU, FV, FT, FLT, FM0, FM1, FM2, FM3, FM4, FM5, FPEAK, FWHEN, FG, FIELDS };

typedef struct {
  int edge, nx, ny, nz, X, Y, Z, every, lead, ns, nt, free, aniso, tilt, lossy, zero, calm;
  double hx, hy, hz, dt, freq, vmax, decay[3], gain[3], real[3], imag[3];
} plan;

typedef struct {
  int range[6];           // in X, Y and Z without halo
  int64_t step;           // distance of two samples along the axis of the layer
  const float *a[2], *b[2]; // at the nodes and half way between them
  double h;
  float *p, *q, *s, *w;
} layer;

typedef struct { _Alignas(128) _Atomic int64_t done; _Atomic int64_t curl; char pad[112]; } counter;

typedef struct {
  plan p;
  int top, low;
  int64_t row, S, N;
  float *f[FIELDS], *model[MODELS];
  void *held[FIELDS + MODELS + 64];
  size_t size[FIELDS + MODELS + 64];
  int holds, layers;
  layer edge[6];
  // One run: 0 a shot with records, 1 a shot that keeps the strongest pressure, 2 records that run backwards
  int mode, reach, last, limit;
  int64_t shot[3];        // in X, Y and Z, or shot[0] < 0
  float strength;
  int points;             // receivers, in the order of their planes
  const int64_t *at; const int *number, *planes; const float *gain, *data;
  float *traces;
  int gap, thin[3], wide[3], cut[3]; float *film;
  const int *starts, *nodes; float *num, *den; // the nodes of each plane in the order of their time
  counter count[MOSTTHREADS];
  _Atomic int stop, step;
  _Atomic int64_t cells;
} engine;

typedef void (*sweep)(engine *, int slot, int strip, int slots, int strips, int from, int to, float *room);

engine *engine_new(const plan *);
void engine_free(engine *);
double engine_bytes(const plan *);
int engine_hold(engine *, int field);   // 1 when the memory is there
int engine_fill(engine *, int i0, int i1, int nearx, int neary, int nearz, double *vmax); // 1 when a value is invalid
int engine_edges(engine *);
void engine_spare(engine *);            // gives back the model when it is not needed again
void engine_rest(engine *, int part, int parts);
void engine_begin(engine *);
int engine_kind(void);                  // 0 baseline, 1 AVX2, 2 AVX-512
void engine_sweep(engine *, int kind, int slot, int strip, int slots, int strips, int from, int to);
void engine_box(const engine *, int t, int *box);
void engine_sort(engine *, int i, int *starts, int *nodes, int count); // count first, then fill
void sweep_base(engine *, int, int, int, int, int, int, float *);
void sweep_avx2(engine *, int, int, int, int, int, int, float *);
void sweep_avx512(engine *, int, int, int, int, int, int, float *);
void *engine_take(size_t);
void engine_give(void *, size_t);
void engine_yield(void);
#endif
