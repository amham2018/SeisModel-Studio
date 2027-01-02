#pragma GCC target("avx2,fma")
#define SWEEP sweep_avx2
#include "sweep.h"
#define SOLID solid_avx2
#include "solid.h"
