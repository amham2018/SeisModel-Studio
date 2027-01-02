// The time steps of 3D elastic waves, compiled once for each kind of processor. SOLID is the name of this version.
// The scheme is the one of src/wave-volume-elastic.js. Steps and threads share the grid as in sweep.h: every step follows the
// one before at a distance, and its own stages follow each other a few planes behind.
typedef struct { engine *e; int t, id, j0, j1, k0, k1; float *room, push; } solid;
typedef struct { float n0, n1, n2, s0, s1, s2; } six;
typedef struct { float c11, c13, c33, c55, c66, x, y, z; } rock;

#define ROW(n) (w->room + (n) * e->row)
#define FAR(f, o, s) (W1 * (f[(o) + (s)] - f[o]) + W2 * (f[(o) + 2 * (s)] - f[(o) - (s)]) + W3 * (f[(o) + 3 * (s)] - f[(o) - 2 * (s)]) + W4 * (f[(o) + 4 * (s)] - f[(o) - 3 * (s)]))
#define NEAR(f, o, s) (W1 * (f[o] - f[(o) - (s)]) + W2 * (f[(o) + (s)] - f[(o) - 2 * (s)]) + W3 * (f[(o) + 2 * (s)] - f[(o) - 3 * (s)]) + W4 * (f[(o) + 3 * (s)] - f[(o) - 4 * (s)]))
static const float W1 = 1225.f / 1024, W2 = -245.f / 3072, W3 = 49.f / 5120, W4 = -5.f / 7168;
#define LOOP(a, b) _Pragma("GCC ivdep") for (int k = (a); k < (b); k++)

// Vertical differences for the four rows below a free surface, from the first sample on.
static const float SHEAR[4][8] = { { 35.f / 8, -35.f / 24, 21.f / 40, -5.f / 56 }, { -31.f / 24, 29.f / 24, -3.f / 40, 1.f / 168 }, { 1.f / 24, -9.f / 8, 9.f / 8, -1.f / 24 }, { -3.f / 640, 25.f / 384, -75.f / 64, 75.f / 64, -25.f / 384, 3.f / 640 } };
static const float UP[4][8] = { { 0 }, { -577.f / 528, 201.f / 176, -9.f / 176, 1.f / 528 }, { 1.f / 24, -9.f / 8, 9.f / 8, -1.f / 24 }, { -3.f / 640, 25.f / 384, -75.f / 64, 75.f / 64, -25.f / 384, 3.f / 640 } };
static const float NODE[4][8] = { { -11.f / 12, 17.f / 24, 3.f / 8, -5.f / 24, 1.f / 24 }, { 1.f / 24, -9.f / 8, 9.f / 8, -1.f / 24 }, { -3.f / 640, 25.f / 384, -75.f / 64, 75.f / 64, -25.f / 384, 3.f / 640 }, { 5.f / 7168, -49.f / 5120, 245.f / 3072, -1225.f / 1024, 1225.f / 1024, -245.f / 3072, 49.f / 5120, -5.f / 7168 } };
static inline float top8(const float *c, const float *f) { float s = 0; for (int q = 0; q < 8; q++) s += c[q] * f[q]; return s; }

static inline int slot(int q, int n, int Q) { return q < Q ? q : q + Q + 1 >= n ? 2 * Q + 1 + q - n : -1; }
// The absorbing edges add their memory to a difference. half: it lives half a node on.
static void side(engine *e, int axis, int q, int at, int j, int half, int n, float *restrict v, int k0, int k1) {
  const float a = e->taper[axis][2 * half][at], b = e->taper[axis][2 * half + 1][at];
  const int W = 2 * SIDE + 1, Z = e->p.Z;
  float *restrict m = e->past[axis][n] + (axis ? ((int64_t)j * W + q) * Z : ((int64_t)q * e->p.Y + j) * Z) - HALO;
  LOOP(k0, k1) { m[k] = b * m[k] + a * v[k]; v[k] += m[k]; }
}
static void floors(engine *e, int i, int j, int half, int n, float *restrict v, int k0, int k1) {
  const int W = 2 * SIDE + 1, Z = e->p.Z; const float *a = e->taper[2][2 * half], *b = e->taper[2][2 * half + 1]; float *m = e->past[2][n] + ((int64_t)i * e->p.Y + j) * W;
  for (int s = e->p.free; s < 2; s++) { const int c0 = s ? Z - 1 - SIDE : 0, c1 = s ? Z : SIDE, a0 = k0 - HALO > c0 ? k0 - HALO : c0, a1 = k1 - HALO < c1 ? k1 - HALO : c1, d = s ? SIDE - c0 : 0;
    for (int k = a0; k < a1; k++) { const float y = b[k] * m[k + d] + a[k] * v[k + HALO]; m[k + d] = y; v[k + HALO] += y; } }
}

// Fourth-order mean: from both sides to the place between them.
#define MID(f, o, s) (.5625f * (f[(o) - (s)] + f[o]) - .0625f * (f[(o) - 2 * (s)] + f[(o) + (s)]))
// Sample of a record that runs backwards, t steps after its end.
static inline float back_in_time(const engine *e, const float *d, double t) {
  const plan *p = &e->p; const double s = p->ns - 1 - t / p->every; const int j = (int)floor(s); if (j < 1 || j + 2 >= p->ns) return 0;
  const float u = (float)(s - j), a = d[j - 1], b = d[j], c = d[j + 1], q = d[j + 2]; return b + .5f * u * (c - a + u * (2 * a - 5 * b + 4 * c - q + u * (3 * (b - c) + q - a)));
}
// Recorded motion moves the receivers again, on the nodes that the records were read from. Running backwards turns its sign.
static void drive(solid *w, int i) {
  engine *e = w->e; const plan *p = &e->p; float *const *f = e->f; const int g = i - HALO, t = w->t; static const float mid[4] = { -.0625f, .5625f, .5625f, -.0625f };
  for (int r = e->planes[g]; r < e->planes[g + 1]; r++) {
    const int64_t o = e->at[r]; const int line = (int)((o - AT(i, 0, 0)) / e->row); const float *d = e->data + (int64_t)r * p->ns;
    if (line >= w->j0 && line < w->j1) { const float v = e->gain[r] * back_in_time(e, d, t); for (int n = 0; n < 4; n++) f[SVZ][o + e->taps[n]] -= e->tap[n] * v; }
    const float y = e->gains[r] * back_in_time(e, d + 2 * e->each, t); for (int n = 0; n < 4; n++) if (line + n - 2 >= w->j0 && line + n - 2 < w->j1) f[SVY][o + (n - 2) * e->row] -= mid[n] * y;
  }
  for (int n = 0; n < 4; n++) { const int x = g + 2 - n; if (x < 0 || x >= p->X) continue;
    for (int r = e->planes[x]; r < e->planes[x + 1]; r++) { const int64_t o = e->at[r] + (n - 2) * e->S; const int line = (int)((o - AT(i, 0, 0)) / e->row); if (line >= w->j0 && line < w->j1) f[SVX][o] -= mid[n] * e->gains[r] * back_in_time(e, e->data + e->each + (int64_t)r * p->ns, t); } }
}
// Slope at a node of values on both sides of it, fourth order.
#define SLOPE(f, o, s) ((8 * (f[(o) + (s)] - f[(o) - (s)]) - f[(o) + 2 * (s)] + f[(o) - 2 * (s)]) * (1.f / 12))
// Images of elastic shots. The source wave leaves its strongest pressure, the time of it, and its motion there.
static void solid_source(solid *w, int i) {
  engine *e = w->e; const plan *p = &e->p; float *const *f = e->f; const int x = i - HALO - p->edge, a = HALO + e->top, k0 = w->k0 > a ? w->k0 : a, k1 = w->k1 < a + p->nz ? w->k1 : a + p->nz; if (x < 0 || x >= p->nx) return;
  const int64_t S = e->S, Y = e->row; const float now = (float)(w->t + 1);
  for (int j = w->j0; j < w->j1; j++) { if (j < HALO + p->edge || j >= HALO + p->edge + p->ny) continue;
    const int64_t o = AT(i, j, 0); const float *restrict xx = f[SXX] + o, *restrict yy = f[SYY] + o, *restrict zz = f[SZZ] + o, *restrict vx = f[SVX] + o, *restrict vy = f[SVY] + o; float *restrict peak = f[FPEAK] + o, *restrict when = f[FWHEN] + o, *restrict gx = f[SGOX] + o, *restrict gy = f[SGOY] + o;
    LOOP(k0, k1) { const float v = (xx[k] + yy[k] + zz[k]) * (-1.f / 3), old = peak[k], mx = MID(vx, k, S), my = MID(vy, k, Y); const int more = v * v > old * old; peak[k] = more ? v : old; when[k] = more ? now : when[k]; gx[k] = more ? mx : gx[k]; gy[k] = more ? my : gy[k]; }
  }
}
// The waves that run back. Their rotation belongs to S waves alone. Each node is read once, when the source wave was there.
// Times the direction of the source wave, the S image keeps its sign on all sides of a shot.
static void solid_image(solid *w, int i) {
  engine *e = w->e; const plan *p = &e->p; float *const *f = e->f; const int x = i - HALO - p->edge, a = HALO + e->top; if (x < 0 || x >= p->nx) return;
  const int64_t S = e->S, Y = e->row, model = (int64_t)x * p->ny * p->nz; const float dt = (float)p->dt, cx = (float)(p->dt / (2 * p->hx)), cy = (float)(p->dt / (2 * p->hy)), cz = (float)(p->dt / (2 * p->hz));
  for (int j = w->j0; j < w->j1; j++) { if (j < HALO + p->edge || j >= HALO + p->edge + p->ny) continue;
    const int64_t o = AT(i, j, 0); const float *restrict vx = f[SVX] + o, *restrict vy = f[SVY] + o, *restrict vz = f[SVZ] + o; float *restrict r = f[STURNX] + o, *restrict q = f[STURNY] + o;
    LOOP(a, a + p->nz) {
      r[k] += cy * (SLOPE(vz, k, Y) + SLOPE(vz, k - 1, Y)) - cz * (SLOPE(vy, k, 1) + SLOPE(vy, k - Y, 1));
      q[k] += cz * (SLOPE(vx, k, 1) + SLOPE(vx, k - S, 1)) - cx * (SLOPE(vz, k, S) + SLOPE(vz, k - 1, S));
    }
  }
  const int now = e->last - w->t - 1; if (now < 1 || now > e->limit) return; const int *s = e->starts + (int64_t)x * (e->limit + 2), *nodes = e->nodes + model;
  for (int n = s[now]; n < s[now + 1]; n++) {
    const int m = nodes[n], j = m / p->nz + p->edge + HALO; if (j < w->j0 || j >= w->j1) continue;
    const int64_t k = AT(i, j, m % p->nz + a); const float peak = f[FPEAK][k], v = (f[SXX][k] + f[SYY][k] + f[SZZ][k]) * (-1.f / 3), light = f[SBZ][k] / dt, c33 = f[C33][k], c66 = f[C66][k], u = peak * sqrtf(c33 * light) / (c33 - 4.f / 3 * c66);
    e->num[model + m] = v * peak; e->den[model + m] = peak * peak; e->turned[model + m] = sqrtf(c66 * light) * (f[STURNX][k] * f[SGOY][k] - f[STURNY][k] * f[SGOX][k]); e->strong[model + m] = u * u;
  }
}

static void solid_velocity(solid *w, int i) {
  engine *e = w->e; const plan *p = &e->p; float *const *f = e->f; const int64_t S = e->S, Y = e->row; const int k0 = w->k0, k1 = w->k1, g = i - HALO;
  const float gx = (float)(1 / p->hx), gy = (float)(1 / p->hy), gz = (float)(1 / p->hz); const int qx = slot(g, p->X, SIDE);
  for (int j = w->j0; j < w->j1; j++) {
    const int64_t o = AT(i, j, 0); const int h = j - HALO, qy = slot(h, p->Y, SIDE); float *restrict r[9]; for (int n = 0; n < 9; n++) r[n] = ROW(n);
    const float *restrict xx = f[SXX] + o, *restrict yy = f[SYY] + o, *restrict zz = f[SZZ] + o, *restrict xy = f[SXY] + o, *restrict xz = f[SXZ] + o, *restrict yz = f[SYZ] + o;
    LOOP(k0, k1) { r[0][k] = FAR(xx, k, S); r[3][k] = NEAR(xy, k, S); r[6][k] = NEAR(xz, k, S); }
    LOOP(k0, k1) { r[1][k] = NEAR(xy, k, Y); r[4][k] = FAR(yy, k, Y); r[7][k] = NEAR(yz, k, Y); }
    LOOP(k0, k1) { r[2][k] = NEAR(xz, k, 1); r[5][k] = NEAR(yz, k, 1); r[8][k] = FAR(zz, k, 1); }
    if (p->free) for (int k = k0; k < HALO + 4; k++) { const float *a = SHEAR[k - HALO]; r[2][k] = top8(a, xz + HALO); r[5][k] = top8(a, yz + HALO); r[8][k] = top8(NODE[k - HALO], zz + HALO); }
    if (qx >= 0) { side(e, 0, qx, g, h, 1, 0, r[0], k0, k1); side(e, 0, qx, g, h, 0, 1, r[3], k0, k1); side(e, 0, qx, g, h, 0, 2, r[6], k0, k1); }
    if (qy >= 0) for (int n = 0; n < 3; n++) side(e, 1, qy, h, g, n == 1, n, r[1 + 3 * n], k0, k1);
    floors(e, g, h, 0, 0, r[2], k0, k1); floors(e, g, h, 0, 1, r[5], k0, k1); floors(e, g, h, 1, 2, r[8], k0, k1);
    float *restrict x = f[SVX] + o, *restrict y = f[SVY] + o, *restrict z = f[SVZ] + o; const float *restrict bx = f[SBX] + o, *restrict by = f[SBY] + o, *restrict bz = f[SBZ] + o;
    LOOP(k0, k1) { x[k] += bx[k] * (r[0][k] * gx + r[1][k] * gy + r[2][k] * gz); y[k] += by[k] * (r[3][k] * gx + r[4][k] * gy + r[5][k] * gz); z[k] += bz[k] * (r[6][k] * gx + r[7][k] * gy + r[8][k] * gz); }
  }
  if (e->mode == 2) { if (e->motion) drive(w, i); }
  else if (e->force && e->shot[0] == g && e->shot[1] + HALO >= w->j0 && e->shot[1] + HALO < w->j1) {
    const double x = (w->t - p->lead) * p->dt, y = pow(M_PI * p->freq * x, 2); const int64_t o = AT(i, e->shot[1] + HALO, HALO);
    if (y < 60) for (int n = 0; n < 4; n++) if (e->pull[n] != 0) f[SVZ][o + e->depth[n]] += (float)(f[SBZ][o + e->depth[n]] * e->pull[n] * (1 - 2 * y) * exp(-y));
  }
}

// The nine strains of a row: 0 xx, 1 yy, 2 zz, 3 and 4 the parts of xy, 5 and 6 of xz, 7 and 8 of yz.
static void stretch(solid *w, int i, int j, int lean) {
  engine *e = w->e; const plan *p = &e->p; float *const *f = e->f; const int64_t S = e->S, Y = e->row, o = AT(i, j, 0); const int k0 = w->k0, k1 = w->k1, g = i - HALO, h = j - HALO, qx = slot(g, p->X, SIDE), qy = slot(h, p->Y, SIDE);
  const float gx = (float)(1 / p->hx), gy = (float)(1 / p->hy), gz = (float)(1 / p->hz); float *restrict r[9]; for (int n = 0; n < 9; n++) r[n] = ROW(n);
  const float *restrict x = f[SVX] + o, *restrict y = f[SVY] + o, *restrict z = f[SVZ] + o;
  LOOP(k0, k1) { r[0][k] = NEAR(x, k, S); r[3][k] = FAR(y, k, S); r[5][k] = FAR(z, k, S); }
  LOOP(k0, k1) { r[1][k] = NEAR(y, k, Y); r[4][k] = FAR(x, k, Y); r[7][k] = FAR(z, k, Y); }
  LOOP(k0, k1) { r[2][k] = NEAR(z, k, 1); r[6][k] = FAR(x, k, 1); r[8][k] = FAR(y, k, 1); }
  if (p->free) {
    for (int k = k0; k < HALO + 4; k++) { const int n = k - HALO; r[6][k] = top8(NODE[n], x + HALO); r[8][k] = top8(NODE[n], y + HALO); r[2][k] = n ? top8(UP[n], z + HALO) : 0; }
    if (!lean && k0 <= HALO + 1) { const int k = HALO; float top = -f[C13][o + k] * (NEAR(x, k, S) * gx + NEAR(y, k, Y) * gy); if (e->push == o + k) top += w->push / (float)p->dt; r[2][k + 1] -= top / f[C33][o + k] / (22 * gz); }
  }
  if (qx >= 0) { side(e, 0, qx, g, h, 0, 3, r[0], k0, k1); side(e, 0, qx, g, h, 1, 4, r[3], k0, k1); side(e, 0, qx, g, h, 1, 5, r[5], k0, k1); }
  if (qy >= 0) { side(e, 1, qy, h, g, 0, 3, r[1], k0, k1); side(e, 1, qy, h, g, 1, 4, r[4], k0, k1); side(e, 1, qy, h, g, 1, 5, r[7], k0, k1); }
  floors(e, g, h, 0, 3, r[2], k0, k1); floors(e, g, h, 1, 4, r[6], k0, k1); floors(e, g, h, 1, 5, r[8], k0, k1);
}

static inline __attribute__((always_inline)) float relax(float *const m[3], int64_t k, const float *d, const float *g, float s, float r) {
  for (int l = 0; l < 3; l++) { const float a = m[l][k], v = d[l] * a + g[l] * r; m[l][k] = v; s -= .5f * (a + v); } return s;
}

// Stresses of isotropic and VTI rock. top: the nodes of the free surface, where the vertical stress is zero.
static inline __attribute__((always_inline)) void stiff(solid *w, int i, int j, int k0, int k1, const int top, const int lossy) {
  engine *e = w->e; const plan *p = &e->p; float *const *f = e->f; const int64_t S = e->S, Y = e->row, o = AT(i, j, 0); const int g = i - HALO, h = j - HALO;
  const float gx = (float)(1 / p->hx), gy = (float)(1 / p->hy), gz = (float)(1 / p->hz), dt = (float)p->dt, nx = e->taper[0][4][g], hx = e->taper[0][5][g], ny = e->taper[1][4][h], hy = e->taper[1][5][h], load = top && e->push == o + k0 ? w->push : 0;
  const float *restrict dz = e->taper[2][4] - HALO, *restrict hz = e->taper[2][5] - HALO; const float *restrict r0 = ROW(0), *restrict r1 = ROW(1), *restrict r2 = ROW(2), *restrict r3 = ROW(3), *restrict r4 = ROW(4), *restrict r5 = ROW(5), *restrict r6 = ROW(6), *restrict r7 = ROW(7), *restrict r8 = ROW(8);
  const float *restrict c11 = f[C11] + o, *restrict c13 = f[C13] + o, *restrict c33 = f[C33] + o, *restrict c66 = f[C66] + o, *restrict mxy = f[MXY] + o, *restrict mxz = f[MXZ] + o, *restrict myz = f[MYZ] + o;
  float *restrict xx = f[SXX] + o, *restrict yy = f[SYY] + o, *restrict zz = f[SZZ] + o, *restrict xy = f[SXY] + o, *restrict xz = f[SXZ] + o, *restrict yz = f[SYZ] + o;
  if (!lossy) {
    LOOP(k0, k1) {
      const float a = r0[k] * gx, b = r1[k] * gy, c = top ? 0 : r2[k] * gz, n = nx * ny * dz[k], share = top ? c13[k] / c33[k] : 0, a11 = c11[k] - share * c13[k], a12 = a11 - 2 * c66[k], a13 = top ? 0 : c13[k];
      xx[k] = n * (xx[k] + share * load + dt * (a11 * a + a12 * b + a13 * c)); yy[k] = n * (yy[k] + share * load + dt * (a12 * a + a11 * b + a13 * c)); zz[k] = n * (zz[k] + load + (top ? 0 : dt * (a13 * (a + b) + c33[k] * c)));
    }
    LOOP(k0, k1) { xy[k] = hx * hy * dz[k] * (xy[k] + dt * mxy[k] * (r3[k] * gx + r4[k] * gy)); xz[k] = hx * ny * hz[k] * (xz[k] + dt * mxz[k] * (r5[k] * gx + r6[k] * gz)); yz[k] = nx * hy * hz[k] * (yz[k] + dt * myz[k] * (r7[k] * gy + r8[k] * gz)); }
    return;
  }
  float *m[6][3]; for (int n = 0; n < 6; n++) for (int l = 0; l < 3; l++) m[n][l] = f[SM0 + 3 * n + l] + o;
  float d[3], q[3]; for (int l = 0; l < 3; l++) { d[l] = (float)p->decay[l]; q[l] = (float)p->gain[l]; }
  const float *restrict tp = f[STP] + o, *restrict ts = f[STS] + o, *restrict c55 = f[N55] + o;
  LOOP(k0, k1) {
    const float a = r0[k] * gx, b = r1[k] * gy, c = top ? 0 : r2[k] * gz, n = nx * ny * dz[k], share = top ? c13[k] / c33[k] : 0, a11 = c11[k] - share * c13[k], a12 = a11 - 2 * c66[k], a13 = top ? 0 : c13[k];
    const float d0 = dt * (a11 * a + a12 * b + a13 * c), d1 = dt * (a12 * a + a11 * b + a13 * c), d2 = top ? 0 : dt * (a13 * (a + b) + c33[k] * c), zs = top ? -share * (a + b) : c, mixed = 2 * (tp[k] - ts[k]) * dt;
    float s0 = tp[k] * d0 + mixed * (c66[k] * b + c55[k] * zs), s1 = tp[k] * d1 + mixed * (c66[k] * a + c55[k] * zs), s2 = tp[k] * d2 + mixed * c55[k] * (a + b); if (top) { s0 -= share * s2; s1 -= share * s2; s2 = 0; }
    xx[k] = n * relax(m[0], k, d, q, xx[k] + share * load + d0, s0); yy[k] = n * relax(m[1], k, d, q, yy[k] + share * load + d1, s1); zz[k] = n * relax(m[2], k, d, q, zz[k] + load + d2, s2);
  }
  LOOP(k0, k1) {
    const float d3 = dt * mxy[k] * (r3[k] * gx + r4[k] * gy), d4 = dt * mxz[k] * (r5[k] * gx + r6[k] * gz), d5 = dt * myz[k] * (r7[k] * gy + r8[k] * gz);
    xy[k] = hx * hy * dz[k] * relax(m[3], k, d, q, xy[k] + d3, .25f * (ts[k] + ts[k + S] + ts[k + Y] + ts[k + S + Y]) * d3);
    xz[k] = hx * ny * hz[k] * relax(m[4], k, d, q, xz[k] + d4, .25f * (ts[k] + ts[k + S] + ts[k + 1] + ts[k + S + 1]) * d4);
    yz[k] = nx * hy * hz[k] * relax(m[5], k, d, q, yz[k] + d5, .25f * (ts[k] + ts[k + Y] + ts[k + 1] + ts[k + Y + 1]) * d5);
  }
}
static void solid_stress(solid *w, int i) {
  const int k = w->k0, top = w->e->p.free && k == HALO;
  for (int j = w->j0; j < w->j1; j++) { stretch(w, i, j, 0);
    if (w->e->p.lossy) { if (top) stiff(w, i, j, k, k + 1, 1, 1); stiff(w, i, j, k + top, w->k1, 0, 1); }
    else { if (top) stiff(w, i, j, k, k + 1, 1, 0); stiff(w, i, j, k + top, w->k1, 0, 0); } }
}

// Tilted rock. Strains, then normal stresses at the nodes, then shear stresses between them.
static void solid_strain(solid *w, int i) {
  engine *e = w->e; const plan *p = &e->p; float *const *f = e->f; const float gx = (float)(1 / p->hx), gy = (float)(1 / p->hy), gz = (float)(1 / p->hz);
  for (int j = w->j0; j < w->j1; j++) { stretch(w, i, j, 1); const int64_t o = AT(i, j, 0); float *restrict r[9], *restrict g[6]; for (int n = 0; n < 9; n++) r[n] = ROW(n); for (int n = 0; n < 6; n++) g[n] = f[G0 + n] + o;
    const float *restrict a = f[MXY] + o, *restrict b = f[MXZ] + o, *restrict c = f[MYZ] + o;
    LOOP(w->k0, w->k1) { g[0][k] = r[0][k] * gx; g[1][k] = r[1][k] * gy; g[2][k] = r[2][k] * gz; }
    // Water bears no shear, so its shear strain must not reach the rock beside it.
    LOOP(w->k0, w->k1) { g[3][k] = a[k] > 0 ? r[3][k] * gx + r[4][k] * gy : 0; g[4][k] = b[k] > 0 ? r[5][k] * gx + r[6][k] * gz : 0; g[5][k] = c[k] > 0 ? r[7][k] * gy + r[8][k] * gz : 0; }
  }
}
static inline __attribute__((always_inline)) six bend(rock c, six e) {
  const float h0 = .5f * e.s0, h1 = .5f * e.s1, h2 = .5f * e.s2, wx = e.n0 * c.x + h0 * c.y + h1 * c.z, wy = h0 * c.x + e.n1 * c.y + h2 * c.z, wz = h1 * c.x + h2 * c.y + e.n2 * c.z, q = c.x * wx + c.y * wy + c.z * wz, r = e.n0 + e.n1 + e.n2;
  const float a = c.c13 - c.c11 + 2 * c.c66, g = 2 * (c.c55 - c.c66), b = c.c11 + c.c33 - 2 * c.c13 - 4 * c.c55, k = a * r + b * q, all = (c.c11 - 2 * c.c66) * r + a * q;
  return (six){ all + 2 * c.c66 * e.n0 + (k * c.x + 2 * g * wx) * c.x, all + 2 * c.c66 * e.n1 + (k * c.y + 2 * g * wy) * c.y, all + 2 * c.c66 * e.n2 + (k * c.z + 2 * g * wz) * c.z,
    c.c66 * e.s0 + k * c.x * c.y + g * (c.x * wy + c.y * wx), c.c66 * e.s1 + k * c.x * c.z + g * (c.x * wz + c.z * wx), c.c66 * e.s2 + k * c.y * c.z + g * (c.y * wz + c.z * wy) };
}
static inline __attribute__((always_inline)) void firmness(rock c, float *a, float *b, float *d) {
  const float x = c.x * c.x, y = c.y * c.y, z = c.z * c.z, u = c.c55 - c.c66, v = c.c11 + c.c33 - 2 * c.c13 - 4 * c.c55; *a = c.c66 + u * (x + y) + v * x * y; *b = c.c66 + u * (x + z) + v * x * z; *d = c.c66 + u * (y + z) + v * y * z;
}
// Fourth-order means. Along X and another axis: to the node (up 0) or back to the place between nodes (up 1).
static void across(solid *w, const float *f, int i, int j, int up, float *restrict to, float *ring) { // X and Y
  engine *e = w->e; const int64_t S = e->S; const int first = j == w->j0;
  for (int q = first ? -2 : 1; q < 2; q++) { const int line = j + q + up; const float *restrict a = f + AT(i + up, line, 0); float *restrict b = ring + (line & 3) * e->row; LOOP(w->k0, w->k1) b[k] = MID(a, k, S); }
  const float *restrict a = ring + ((j - 2 + up) & 3) * e->row, *restrict b = ring + ((j - 1 + up) & 3) * e->row, *restrict c = ring + ((j + up) & 3) * e->row, *restrict d = ring + ((j + 1 + up) & 3) * e->row;
  LOOP(w->k0, w->k1) to[k] = .5625f * (b[k] + c[k]) - .0625f * (a[k] + d[k]);
}
static void upright(solid *w, const float *f, int i, int j, int64_t s, int up, float *restrict to, float *restrict b) { // X or Y, and Z
  engine *e = w->e; const float *restrict a = f + AT(i, j, 0) + (up ? s : 0); const int k0 = w->k0, k1 = w->k1, from = up ? k0 - 1 : k0 - 2, until = up ? k1 + 2 : k1 + 1;
  LOOP(from, until) b[k] = MID(a, k, s);
  LOOP(k0, k1) to[k] = .5625f * (b[k - 1 + up] + b[k + up]) - .0625f * (b[k - 2 + up] + b[k + 1 + up]);
  if (e->p.free && k0 <= HALO + 1) { const int k = HALO; if (up) { if (k0 == k) to[k] = .5f * (b[k] + b[k + 1]); } else { if (k0 == k) to[k] = b[k]; to[k + 1] = .5f * (b[k] + b[k + 1]); } }
}
static inline __attribute__((always_inline)) void nodes(solid *w, int i, int j, int k0, int k1, const int top, const int lossy) {
  engine *e = w->e; const plan *p = &e->p; float *const *f = e->f; const int64_t o = AT(i, j, 0); const int g = i - HALO, h = j - HALO; const float dt = (float)p->dt, n0 = e->taper[0][4][g] * e->taper[1][4][h], load0 = top && e->push == o + k0 ? w->push : 0;
  const float *restrict dz = e->taper[2][4] - HALO, *restrict x = f[G0] + o, *restrict y = f[G0 + 1] + o, *restrict z = ROW(2), *restrict a = ROW(3), *restrict b = ROW(4), *restrict c = ROW(5), *restrict sa = f[SH0] + o, *restrict sb = f[SH1] + o, *restrict sc = f[SH2] + o;
  const float *restrict c11 = f[C11] + o, *restrict c13 = f[C13] + o, *restrict c33 = f[C33] + o, *restrict c55 = f[N55] + o, *restrict c66 = f[C66] + o, *restrict ax = f[SAX] + o, *restrict ay = f[SAY] + o, *restrict az = f[SAZ] + o;
  float *restrict xx = f[SXX] + o, *restrict yy = f[SYY] + o, *restrict zz = f[SZZ] + o, *restrict g6 = f[G0 + 6] + o, *restrict g7 = f[G0 + 7] + o, *restrict g8 = f[G0 + 8] + o;
#define STONE { c11[k], c13[k], c33[k], c55[k], c66[k], ax[k], ay[k], az[k] }
  if (!lossy) {
    LOOP(k0, k1) {
      const rock c_ = STONE; six s = { x[k], y[k], z[k], a[k], b[k], c[k] }, one = { 0 }; float q0, q1, q2, load = 0; if (top) { one = bend(c_, (six){ 0, 0, 1, 0, 0, 0 }); load = load0 / one.n2; }
      const six r = bend(c_, s); firmness(c_, &q0, &q1, &q2); const float n = n0 * dz[k];
      g6[k] = sa[k] * (r.s0 - q0 * s.s0 + one.s0 * load / dt); g7[k] = sb[k] * (r.s1 - q1 * s.s1 + one.s1 * load / dt); g8[k] = sc[k] * (r.s2 - q2 * s.s2 + one.s2 * load / dt);
      xx[k] = n * (xx[k] + dt * r.n0 + load * one.n0); yy[k] = n * (yy[k] + dt * r.n1 + load * one.n1); zz[k] = n * (zz[k] + dt * r.n2 + load * one.n2);
    }
    return;
  }
  float *m[3][3]; for (int n = 0; n < 3; n++) for (int l = 0; l < 3; l++) m[n][l] = f[SM0 + 3 * n + l] + o;
  float d[3], q[3]; for (int l = 0; l < 3; l++) { d[l] = (float)p->decay[l]; q[l] = (float)p->gain[l]; }
  const float *restrict tp = f[STP] + o, *restrict ts = f[STS] + o; float *restrict g9 = f[G0 + 9] + o, *restrict g10 = f[G0 + 10] + o, *restrict g11 = f[G0 + 11] + o;
  LOOP(k0, k1) {
    const rock c_ = STONE, soft = { 0, -2 * c_.c55, 0, c_.c55, c_.c66, c_.x, c_.y, c_.z }; six s = { x[k], y[k], z[k], a[k], b[k], c[k] }, one = { 0 }; float q0, q1, q2, u0, u1, u2, load = 0; if (top) { one = bend(c_, (six){ 0, 0, 1, 0, 0, 0 }); load = load0 / one.n2; }
    const six r = bend(c_, s), v = bend(soft, s); firmness(c_, &q0, &q1, &q2); firmness(soft, &u0, &u1, &u2); const float n = n0 * dz[k], P = tp[k], D = ts[k] - tp[k];
    g6[k] = sa[k] * (r.s0 - q0 * s.s0 + one.s0 * load / dt); g7[k] = sb[k] * (r.s1 - q1 * s.s1 + one.s1 * load / dt); g8[k] = sc[k] * (r.s2 - q2 * s.s2 + one.s2 * load / dt);
    six l = { P * r.n0 + D * v.n0, P * r.n1 + D * v.n1, P * r.n2 + D * v.n2, P * (r.s0 - q0 * s.s0) + D * (v.s0 - u0 * s.s0), P * (r.s1 - q1 * s.s1) + D * (v.s1 - u1 * s.s1), P * (r.s2 - q2 * s.s2) + D * (v.s2 - u2 * s.s2) };
    if (top) { const float y_ = l.n2 / one.n2; l.n0 -= y_ * one.n0; l.n1 -= y_ * one.n1; l.n2 -= y_ * one.n2; l.s0 -= y_ * one.s0; l.s1 -= y_ * one.s1; l.s2 -= y_ * one.s2; }
    g9[k] = sa[k] * l.s0; g10[k] = sb[k] * l.s1; g11[k] = sc[k] * l.s2;
    xx[k] = n * (relax(m[0], k, d, q, xx[k] + dt * r.n0, dt * l.n0) + load * one.n0); yy[k] = n * (relax(m[1], k, d, q, yy[k] + dt * r.n1, dt * l.n1) + load * one.n1); zz[k] = n * (relax(m[2], k, d, q, zz[k] + dt * r.n2, dt * l.n2) + load * one.n2);
  }
}
static rock stone(const engine *e, int64_t o) { float *const *f = e->f; return (rock){ f[C11][o], f[C13][o], f[C33][o], f[N55][o], f[C66][o], f[SAX][o], f[SAY][o], f[SAZ][o] }; }
static void solid_node(solid *w, int i) {
  engine *e = w->e; const plan *p = &e->p; float *const *f = e->f; const int k0 = w->k0, k1 = w->k1, top = p->free && k0 == HALO;
  for (int j = w->j0; j < w->j1; j++) {
    const int64_t o = AT(i, j, 0); float *restrict z = ROW(2), *restrict a = ROW(3), *restrict b = ROW(4), *restrict c = ROW(5); const float *restrict sa = f[SH0] + o, *restrict sb = f[SH1] + o, *restrict sc = f[SH2] + o; memcpy(z + k0, f[G0 + 2] + o + k0, (size_t)(k1 - k0) * sizeof(float));
    across(w, f[G0 + 3], i, j, 0, a, ROW(12)); upright(w, f[G0 + 4], i, j, e->S, 0, b, ROW(9)); upright(w, f[G0 + 5], i, j, e->row, 0, c, ROW(9));
    LOOP(k0, k1) { a[k] *= sa[k]; b[k] *= sb[k]; c[k] *= sc[k]; }
    if (top) {
      // Zero vertical stress on the surface fixes the vertical strain there, which the first strain below it uses too.
      const int k = HALO; const rock d = stone(e, o + k); const six one = bend(d, (six){ 0, 0, 1, 0, 0, 0 }), s = { f[G0][o + k], f[G0 + 1][o + k], 0, a[k], b[k], c[k] }; const float lid = bend(d, s).n2;
      z[k] = -lid / one.n2; z[k + 1] -= (-lid + (e->push == o + k ? w->push / (float)p->dt : 0)) / one.n2 / 22;
      if (p->lossy) nodes(w, i, j, k, k + 1, 1, 1); else nodes(w, i, j, k, k + 1, 1, 0);
    }
    if (p->lossy) nodes(w, i, j, k0 + top, k1, 0, 1); else nodes(w, i, j, k0 + top, k1, 0, 0);
  }
}
static void solid_shear(solid *w, int i) {
  engine *e = w->e; const plan *p = &e->p; float *const *f = e->f; const int64_t S = e->S, Y = e->row; const int k0 = w->k0, k1 = w->k1, g = i - HALO; const float dt = (float)p->dt, nx = e->taper[0][4][g], hx = e->taper[0][5][g]; const float *restrict dz = e->taper[2][4] - HALO, *restrict hz = e->taper[2][5] - HALO;
  float d[3], q[3]; for (int l = 0; l < 3; l++) { d[l] = (float)p->decay[l]; q[l] = (float)p->gain[l]; }
  for (int j = w->j0; j < w->j1; j++) {
    const int64_t o = AT(i, j, 0); const float ny = e->taper[1][4][j - HALO], hy = e->taper[1][5][j - HALO];
    across(w, f[G0 + 6], i, j, 1, ROW(0), ROW(12)); upright(w, f[G0 + 7], i, j, S, 1, ROW(1), ROW(9)); upright(w, f[G0 + 8], i, j, Y, 1, ROW(2), ROW(9));
    if (p->lossy) { across(w, f[G0 + 9], i, j, 1, ROW(3), ROW(16)); upright(w, f[G0 + 10], i, j, S, 1, ROW(4), ROW(9)); upright(w, f[G0 + 11], i, j, Y, 1, ROW(5), ROW(9)); }
    const float side[3] = { hx * hy, hx * ny, nx * hy }; const int64_t s1[3] = { S, S, Y }, s2[3] = { Y, 1, 1 };
    for (int n = 0; n < 3; n++) {
      float *restrict h = f[SXY + n] + o; const float *restrict edge = f[MXY + n] + o, *restrict own = f[G0 + 3 + n] + o, *restrict r = ROW(n), *restrict l = ROW(3 + n), *restrict t = n ? hz : dz; const float u = side[n];
      if (!p->lossy) LOOP(k0, k1) h[k] = u * t[k] * (h[k] + dt * (edge[k] * own[k] + (edge[k] > 0 ? r[k] : 0)));
      else { const float *restrict ts = f[STS] + o; float *m[3]; for (int a = 0; a < 3; a++) m[a] = f[SM0 + 9 + 3 * n + a] + o; const int64_t a1 = s1[n], a2 = s2[n];
        LOOP(k0, k1) h[k] = u * t[k] * relax(m, k, d, q, h[k] + dt * (edge[k] * own[k] + (edge[k] > 0 ? r[k] : 0)), dt * (.25f * (ts[k] + ts[k + a1] + ts[k + a2] + ts[k + a1 + a2]) * edge[k] * own[k] + (edge[k] > 0 ? l[k] : 0))); }
    }
  }
}

// One finished plane of a step: the explosion, and everything that reads the fields. Velocities are half a step apart from
// stresses, so a sample takes the mean of two: half from this step and half from the next.
static void solid_finish(solid *w, int i) {
  engine *e = w->e; const plan *p = &e->p; float *const *f = e->f; const int t = w->t, g = i - HALO, E = p->edge, top = e->top; const int64_t S = e->S, Y = e->row;
  if (e->mode == 2) {
    if (!e->motion) for (int r = e->planes[g]; r < e->planes[g + 1]; r++) { const int64_t o = e->at[r], line = (o - AT(i, 0, 0)) / Y; if (line < w->j0 || line >= w->j1) continue; const float v = e->gain[r] * back_in_time(e, e->data + (int64_t)r * p->ns, t + .5); f[SXX][o] -= v; f[SYY][o] -= v; f[SZZ][o] -= v; }
    solid_image(w, i); return;
  }
  if (!e->force && e->push < 0 && e->shot[0] == g && e->shot[1] + HALO >= w->j0 && e->shot[1] + HALO < w->j1) {
    const double x = (t + .5 - p->lead) * p->dt, y = pow(M_PI * p->freq * x, 2); const int64_t k = AT(i, e->shot[1] + HALO, e->shot[2] + HALO);
    if (y < 60) { const float v = (float)(e->strength * x * exp(-y)); f[SXX][k] += v; f[SYY][k] += v; f[SZZ][k] += v; }
  }
  const float *vx = f[SVX], *vy = f[SVY], *vz = f[SVZ];
  if (e->mode == 1) solid_source(w, i);
  else for (int half = 0; half < 2; half++) {
    const int s = t + half - p->lead, j = s / p->every; if (s < 0 || s % p->every || j >= p->ns) continue;
    for (int r = e->planes[g]; r < e->planes[g + 1]; r++) {
      const int64_t o = e->at[r], line = (o - AT(i, 0, 0)) / Y; if (line < w->j0 || line >= w->j1) continue;
      const int64_t all = (int64_t)e->points * p->ns; float *a = e->traces + (int64_t)e->number[r] * p->ns + j, z = 0; for (int n = 0; n < 4; n++) z += e->tap[n] * vz[o + e->taps[n]];
      if (half) a[0] = -(f[SXX][o] + f[SYY][o] + f[SZZ][o]) / 3;
      a[all] += .5f * z; a[2 * all] += .5f * MID(vx, o, S); a[3 * all] += .5f * MID(vy, o, Y);
    }
  }
  if (t > 2 * p->lead && t % e->watch == 0 && g % 3 == 0) {
    double sum = 0; for (int j = w->j0; j < w->j1; j++) { const int h = j - HALO; if (h % 3) continue; const int64_t o = AT(i, j, 0); for (int k = (g / 3 + h / 3) % 3 + HALO; k < p->Z + HALO; k += 3) { const float x = vx[o + k], y = vy[o + k], z = vz[o + k]; sum += (x * x + y * y + z * z) / f[SBZ][o + k]; } }
    e->sums[(int64_t)w->id * e->tests + t / e->watch] += sum;
  }
  const int s = t + 1 - p->lead; if (!e->gap || s < 0 || s % p->every) return; const int j = s / p->every, x = g - E; if (j >= p->ns || j % e->gap || x < 0 || x >= p->nx) return;
  const int *a = e->thin, wy = e->wide[1], wz = e->wide[2], wx = e->wide[0]; float *m = e->film + (int64_t)(j / e->gap) * ((int64_t)wx * wz + (int64_t)wx * wy + (int64_t)wy * wz);
#define RISE(line, k) ({ const int64_t o_ = AT(i, line, (k) + HALO); p->free && !(k) ? vz[o_] : .5f * (vz[o_] + vz[o_ - 1]); })
  if (x % a[0] == 0) {
    const int line = e->cut[1] + E + HALO; if (line >= w->j0 && line < w->j1) for (int k = 0; k < wz; k++) m[(int64_t)x / a[0] * wz + k] = RISE(line, k * a[2] + top);
    for (int q = 0; q < wy; q++) { const int l = q * a[1] + E + HALO; if (l >= w->j0 && l < w->j1) m[(int64_t)wx * wz + (int64_t)x / a[0] * wy + q] = RISE(l, e->cut[2] + top); }
  }
  if (x == e->cut[0]) for (int q = 0; q < wy; q++) { const int l = q * a[1] + E + HALO; if (l >= w->j0 && l < w->j1) for (int k = 0; k < wz; k++) m[(int64_t)wx * wz + (int64_t)wx * wy + (int64_t)q * wz + k] = RISE(l, k * a[2] + top); }
}

void SOLID(engine *e, int slot_, int strip, int slots, int strips, int from, int to, float *room) {
  _mm_setcsr(_mm_getcsr() | 0x8040);
  const plan *p = &e->p; const int lean = p->tilt, lag = lean ? 13 : 4, ahead = lag + 5; const int64_t STRIDE = p->X + 64; counter *mine = &e->count[slot_ * strips + strip];
  solid W = { .e = e, .room = room, .id = slot_ * strips + strip }, *w = &W;
  for (int t = from + slot_; t < to; t += slots) {
    int box[6]; engine_box(e, t, box); const int i0 = box[0], i1 = box[1], wide = box[3] - box[2]; w->t = t; w->k0 = box[4]; w->k1 = box[5];
    w->j0 = box[2] + (int)((int64_t)wide * strip / strips); w->j1 = box[2] + (int)((int64_t)wide * (strip + 1) / strips);
    if (e->push >= 0) { float v[2]; for (int n = 0; n < 2; n++) { const double y = pow(M_PI * p->freq * (t + n - p->lead) * p->dt, 2); v[n] = y > 60 ? 0 : (float)(-(1 - 2 * y) * exp(-y) / (p->hx * p->hy)); } w->push = v[1] - (t ? v[0] : 0); }
    const int64_t base = (int64_t)(t + 1) * STRIDE; counter *before = &e->count[((t - 1 - from) % slots) * strips], *same = &e->count[slot_ * strips];
    atomic_store_explicit(&mine->done, base + i0, memory_order_release);
    for (int i = i0; i < i1 + lag; i++) {
      if (t > from) for (int s = 0; s < strips; s++) until(e, &before[s].done, base - STRIDE + i + ahead);
      if (strip > 0) until(e, &same[strip - 1].done, base + i - 2);
      if (strip < strips - 1) until(e, &same[strip + 1].done, base + i - 2);
      if (atomic_load_explicit(&e->stop, memory_order_relaxed)) return;
      if (i < i1) solid_velocity(w, i);
      const int a = i - 4, b = i - 8, c = i - lag;
      if (!lean) { if (a >= i0) solid_stress(w, a); }
      else { if (a >= i0 && a < i1) solid_strain(w, a); if (b >= i0 && b < i1) solid_node(w, b); if (c >= i0) solid_shear(w, c); }
      if (c >= i0) solid_finish(w, c);
      atomic_store_explicit(&mine->done, base + i + 1, memory_order_release);
    }
    atomic_store_explicit(&mine->done, base + STRIDE - 1, memory_order_release);
    atomic_fetch_add_explicit(&e->cells, (int64_t)(i1 - i0) * (w->j1 - w->j0) * (w->k1 - w->k0), memory_order_relaxed);
    if (strip == 0) { int old = atomic_load(&e->step); while (old < t + 1 && !atomic_compare_exchange_weak(&e->step, &old, t + 1)); }
  }
}
