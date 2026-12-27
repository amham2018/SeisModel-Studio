// Inner loops of src/wave-volume.js, 3D acoustic waves. Rebuild with: node scripts/build-wave-kernel.mjs
// Planes along x (stride S), rows along y (stride Y), samples along z. All indices include the halo.
// Staggered grid, eighth order. r is density, K is density times velocity squared times the time step.
#define C1 (1225.f/1024.f)
#define C2 (-245.f/3072.f)
#define C3 (49.f/5120.f)
#define C4 (-5.f/7168.f)
// Rounds values below about 1e-25 to zero, because denormal numbers are slow.
#define CLEAN(v) (((v)+1e-18f)-1e-18f)
#define F float *restrict
#define R const float *restrict
#define AHEAD(f,D) (C1*(f[k+D]-f[k])+C2*(f[k+2*D]-f[k-D])+C3*(f[k+3*D]-f[k-2*D])+C4*(f[k+4*D]-f[k-3*D]))
#define BEHIND(f,D) (C1*(f[k]-f[k-D])+C2*(f[k+D]-f[k-2*D])+C3*(f[k+2*D]-f[k-3*D])+C4*(f[k+3*D]-f[k-4*D]))
#define BLOCK 32
__attribute__((export_name("velocity3")))
void velocity3(int S,int Y,int i0,int i1,int j0,int j1,int k0,int k1,R P,F vx,F vy,F vz,R r,float cx,float cy,float cz){
 for(int jb=j0;jb<j1;jb+=BLOCK)for(int i=i0;i<i1;i++)for(int j=jb;j<j1&&j<jb+BLOCK;j++){
  const long o=(long)i*S+(long)j*Y;
  R p=P+o;F x=vx+o;F y=vy+o;F z=vz+o;R d=r+o;
  #pragma clang loop vectorize(assume_safety)
  for(int k=k0;k<k1;k++){
   const float u=x[k]-cx/(d[k]+d[k+S])*AHEAD(p,S);
   const float v=y[k]-cy/(d[k]+d[k+Y])*AHEAD(p,Y);
   const float w=z[k]-cz/(d[k]+d[k+1])*AHEAD(p,1);
   x[k]=CLEAN(u);y[k]=CLEAN(v);z[k]=CLEAN(w);
  }
 }
}
__attribute__((export_name("pressure3")))
void pressure3(int S,int Y,int i0,int i1,int j0,int j1,int k0,int k1,F P,R vx,R vy,R vz,R K,float cx,float cy,float cz){
 for(int jb=j0;jb<j1;jb+=BLOCK)for(int i=i0;i<i1;i++)for(int j=jb;j<j1&&j<jb+BLOCK;j++){
  const long o=(long)i*S+(long)j*Y;
  F p=P+o;R x=vx+o;R y=vy+o;R z=vz+o;R m=K+o;
  #pragma clang loop vectorize(assume_safety)
  for(int k=k0;k<k1;k++){
   const float u=p[k]-m[k]*(cx*BEHIND(x,S)+cy*BEHIND(y,Y)+cz*BEHIND(z,1));
   p[k]=CLEAN(u);
  }
 }
}
// Convolutional absorbing layer in one box. D is the stride of its axis. a and b belong to that axis, indexed like i, j or k.
#define EDGE(DIFF,GAIN) \
 for(int i=i0;i<i1;i++)for(int j=j0;j<j1;j++){ \
  const long o=(long)i*S+(long)j*Y;R f=field+o;F t=target+o;R m=medium+o;F q=memory-k0; \
  if(D==1){_Pragma("clang loop vectorize(assume_safety)") for(int k=k0;k<k1;k++){const float w=b[k]*q[k]+a[k]*DIFF(f,1);q[k]=CLEAN(w);t[k]-=GAIN*q[k];}} \
  else{const float A=a[D==S?i:j],B=b[D==S?i:j];_Pragma("clang loop vectorize(assume_safety)") for(int k=k0;k<k1;k++){const float w=B*q[k]+A*DIFF(f,D);q[k]=CLEAN(w);t[k]-=GAIN*q[k];}} \
  memory+=k1-k0; \
 }
__attribute__((export_name("edgeVelocity3")))
void edgeVelocity3(int S,int Y,int i0,int i1,int j0,int j1,int k0,int k1,int D,R field,F target,R medium,F memory,R a,R b,float c){EDGE(AHEAD,c/(m[k]+m[k+D]))}
__attribute__((export_name("edgePressure3")))
void edgePressure3(int S,int Y,int i0,int i1,int j0,int j1,int k0,int k1,int D,R field,F target,R medium,F memory,R a,R b,float c){EDGE(BEHIND,m[k]*c)}
// Free surface at sample k: pressure is odd about it, vertical velocity even.
__attribute__((export_name("freePressure3")))
void freePressure3(int S,int Y,int i0,int i1,int j0,int j1,int k,F P){for(int i=i0;i<i1;i++)for(int j=j0;j<j1;j++){F p=P+(long)i*S+(long)j*Y+k;p[0]=0;for(int e=1;e<5;e++)p[-e]=-p[e];}}
__attribute__((export_name("freeVelocity3")))
void freeVelocity3(int S,int Y,int i0,int i1,int j0,int j1,int k,F V){for(int i=i0;i<i1;i++)for(int j=j0;j<j1;j++){F v=V+(long)i*S+(long)j*Y+k;for(int e=1;e<5;e++)v[-e]=v[e-1];}}
// Keeps the strongest pressure of every sample and the step at which it came.
__attribute__((export_name("strongest3")))
void strongest3(int S,int Y,int i0,int i1,int j0,int j1,int k0,int k1,R P,F top,F when,float step){
 for(int i=i0;i<i1;i++)for(int j=j0;j<j1;j++){
  const long o=(long)i*S+(long)j*Y;R p=P+o;F a=top+o;F t=when+o;
  #pragma clang loop vectorize(assume_safety)
  for(int k=k0;k<k1;k++){const int more=p[k]*p[k]>a[k]*a[k];a[k]=more?p[k]:a[k];t[k]=more?step:t[k];}
 }
}
