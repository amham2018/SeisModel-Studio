// 3D acoustic waves on the processor, the same scheme as src/wave-volume.js. All threads share one grid.
#ifndef ENGINE_H
#define ENGINE_H
#include <stdint.h>
#include <stdatomic.h>
#include <stddef.h>

enum { HALO = 4, LAYER = 10, TURN = 8, SIDE = 14, ROWS = 24, CALM = 4, MOSTTHREADS = 256 };
enum { VP, RHO, LOSS, EPS, DELTA, AX, AY, E11, E13, E33, E66, E55, ERHO, ERHOZ, ENODE, ETP, ETS, MODELS };
// Fields of the grid. Not every kind of rock needs all of them.
enum { FP, FQ, FVX, FVY, FVZ, FR, FK, FKE, FKG, FNA, FNB, FNC, FA, FW, FU, FV, FT, FLT, FM0, FM1, FM2, FM3, FM4, FM5, FPEAK, FWHEN, FG,
  // Elastic waves: velocities, stresses, stiffnesses, time step over density, shear stiffness between nodes, attenuation, and for tilted rock
  // the axis, the shares of its coupling, and strains.
  SVX, SVY, SVZ, SXX, SYY, SZZ, SXY, SXZ, SYZ, C11, C13, C33, C66, SBX, SBY, SBZ, MXY, MXZ, MYZ, N55, STP, STS, SM0, SAX = SM0 + 18, SAY, SAZ, SH0, SH1, SH2, G0,
  // Images of elastic shots: horizontal motion of the source wave at its strongest pressure, and the rotation of the waves that run back.
  SGOX = G0 + 12, SGOY, STURNX, STURNY, FIELDS };

typedef struct {
  int edge, nx, ny, nz, X, Y, Z, every, lead, ns, nt, free, aniso, tilt, lossy, zero, calm, elastic;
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
  const float *gains; int64_t each; int motion; float *turned, *strong; // elastic images: gain of shear, samples of one component, records of motion
  int gap, thin[3], wide[3], cut[3]; float *film;
  const int *starts, *nodes; float *num, *den; // the nodes of each plane in the order of their time
  // Elastic waves. past: memory of the absorbing edges for each axis. taper: two pairs for it, and the damping at and between the nodes.
  float *past[3][6], *taper[3][6]; int64_t push; int force, depth[4], taps[4], watch, tests; double pull[4], *sums; float tap[4];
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
int solid_fill(engine *, int i0, int i1, double *vmax);
void solid_knit(engine *, int pass, int i0, int i1); // shear stiffness between nodes, then what the coupling of tilted rock may take
int solid_edges(engine *);
void solid_level(engine *, int level);  // how firm the absorbing edges are
void engine_spare(engine *);            // gives back the model when it is not needed again
void engine_rest(engine *, int part, int parts);
void engine_begin(engine *);
int engine_kind(void);                  // 0 baseline, 1 AVX2, 2 AVX-512
void engine_sweep(engine *, int kind, int slot, int strip, int slots, int strips, int from, int to);
void engine_box(const engine *, int t, int *box);
void engine_sort(engine *, int i, int *starts, int *nodes, int count); // count first, then fill
void solid_base(engine *, int, int, int, int, int, int, float *);
void solid_avx2(engine *, int, int, int, int, int, int, float *);
void solid_avx512(engine *, int, int, int, int, int, int, float *);
void sweep_base(engine *, int, int, int, int, int, int, float *);
void sweep_avx2(engine *, int, int, int, int, int, int, float *);
void sweep_avx512(engine *, int, int, int, int, int, int, float *);
void *engine_take(size_t);
void engine_give(void *, size_t);
void engine_yield(void);
#endif
