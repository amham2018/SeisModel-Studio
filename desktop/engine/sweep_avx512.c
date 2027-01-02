#pragma GCC target("avx512f,avx512vl,avx512dq,avx512bw,avx2,fma,prefer-vector-width=512")
#define SWEEP sweep_avx512
#include "sweep.inc"
#define SOLID solid_avx512
#include "solid.inc"
