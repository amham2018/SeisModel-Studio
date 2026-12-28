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

// Anisotropic loops. P is the stress across the symmetry axis and Q the one along it. K is density times squared axis velocity
// times the time step, E is K(1+2ε) and G is K√(1+2δ).
__attribute__((export_name("velocityUp3")))
void velocityUp3(int S,int Y,int i0,int i1,int j0,int j1,int k0,int k1,R P,R Q,F vx,F vy,F vz,R r,float cx,float cy,float cz){
 for(int jb=j0;jb<j1;jb+=BLOCK)for(int i=i0;i<i1;i++)for(int j=jb;j<j1&&j<jb+BLOCK;j++){
  const long o=(long)i*S+(long)j*Y;
  R p=P+o;R q=Q+o;F x=vx+o;F y=vy+o;F z=vz+o;R d=r+o;
  #pragma clang loop vectorize(assume_safety)
  for(int k=k0;k<k1;k++){
   const float u=x[k]-cx/(d[k]+d[k+S])*AHEAD(p,S);
   const float v=y[k]-cy/(d[k]+d[k+Y])*AHEAD(p,Y);
   const float w=z[k]-cz/(d[k]+d[k+1])*AHEAD(q,1);
   x[k]=CLEAN(u);y[k]=CLEAN(v);z[k]=CLEAN(w);
  }
 }
}
__attribute__((export_name("pressureUp3")))
void pressureUp3(int S,int Y,int i0,int i1,int j0,int j1,int k0,int k1,F P,F Q,R vx,R vy,R vz,R K,R E,R G,float cx,float cy,float cz){
 for(int jb=j0;jb<j1;jb+=BLOCK)for(int i=i0;i<i1;i++)for(int j=jb;j<j1&&j<jb+BLOCK;j++){
  const long o=(long)i*S+(long)j*Y;
  F p=P+o;F q=Q+o;R x=vx+o;R y=vy+o;R z=vz+o;R m=K+o;R e=E+o;R g=G+o;
  #pragma clang loop vectorize(assume_safety)
  for(int k=k0;k<k1;k++){
   const float a=cx*BEHIND(x,S)+cy*BEHIND(y,Y),b=cz*BEHIND(z,1),u=p[k]-(e[k]*a+g[k]*b),v=q[k]-(g[k]*a+m[k]*b);
   p[k]=CLEAN(u);q[k]=CLEAN(v);
  }
 }
}
// A tilted axis (nx, ny, nz) adds, for the difference s = Q − P, the derivative A along the axis in divergence form, and for the
// velocity along the axis W its derivative. Both use centred differences at the nodes, and values move between nodes and half
// nodes by eighth-order averages. Each operator is minus the transpose of the other, so the energy cannot grow.
#define SPAN(f,D) (.8f*(f(k+D)-f(k-D))-.2f*(f(k+2*D)-f(k-2*D))+(4.f/105.f)*(f(k+3*D)-f(k-3*D))-(1.f/280.f)*(f(k+4*D)-f(k-4*D)))
#define MIX(f,D) ((1225.f/2048.f)*(f(k)+f(k+D))-(245.f/2048.f)*(f(k-D)+f(k+2*D))+(49.f/2048.f)*(f(k-2*D)+f(k+3*D))-(5.f/2048.f)*(f(k-3*D)+f(k+4*D)))
#define MEAN(f,D) ((1225.f/2048.f)*(f[k]+f[k-D])-(245.f/2048.f)*(f[k+D]+f[k-2*D])+(49.f/2048.f)*(f[k+2*D]+f[k-3*D])-(5.f/2048.f)*(f[k+3*D]+f[k-4*D]))
__attribute__((export_name("axis3")))
void axis3(int S,int Y,int i0,int i1,int j0,int j1,int k0,int k1,R P,R Q,F A,R nx,R ny,R nz,float cx,float cy,float cz){
 for(int i=i0;i<i1;i++)for(int j=j0;j<j1;j++){
  const long o=(long)i*S+(long)j*Y;R p=P+o;R q=Q+o;F t=A+o;R a=nx+o;R b=ny+o;R c=nz+o;
  #define FX(k) (a[k]*(q[k]-p[k]))
  #define FY(k) (b[k]*(q[k]-p[k]))
  #define FZ(k) (c[k]*(q[k]-p[k]))
  #pragma clang loop vectorize(assume_safety)
  for(int k=k0;k<k1;k++)t[k]=cx*SPAN(FX,S)+cy*SPAN(FY,Y)+cz*SPAN(FZ,1);
 }
}
__attribute__((export_name("velocityLean3")))
void velocityLean3(int S,int Y,int i0,int i1,int j0,int j1,int k0,int k1,R P,R A,F vx,F vy,F vz,R r,R nx,R ny,R nz,float cx,float cy,float cz,float c){
 for(int i=i0;i<i1;i++)for(int j=j0;j<j1;j++){
  const long o=(long)i*S+(long)j*Y;R p=P+o;R t=A+o;F x=vx+o;F y=vy+o;F z=vz+o;R d=r+o;R a=nx+o;R b=ny+o;R e=nz+o;
  #define GX(k) (a[k]*t[k])
  #define GY(k) (b[k]*t[k])
  #define GZ(k) (e[k]*t[k])
  #pragma clang loop vectorize(assume_safety)
  for(int k=k0;k<k1;k++){
   const float u=x[k]-(cx*AHEAD(p,S)+c*MIX(GX,S))/(d[k]+d[k+S]);
   const float v=y[k]-(cy*AHEAD(p,Y)+c*MIX(GY,Y))/(d[k]+d[k+Y]);
   const float w=z[k]-(cz*AHEAD(p,1)+c*MIX(GZ,1))/(d[k]+d[k+1]);
   x[k]=CLEAN(u);y[k]=CLEAN(v);z[k]=CLEAN(w);
  }
 }
}
__attribute__((export_name("along3")))
void along3(int S,int Y,int i0,int i1,int j0,int j1,int k0,int k1,R vx,R vy,R vz,F W,R nx,R ny,R nz){
 for(int i=i0;i<i1;i++)for(int j=j0;j<j1;j++){
  const long o=(long)i*S+(long)j*Y;R x=vx+o;R y=vy+o;R z=vz+o;F w=W+o;R a=nx+o;R b=ny+o;R c=nz+o;
  #pragma clang loop vectorize(assume_safety)
  for(int k=k0;k<k1;k++)w[k]=a[k]*MEAN(x,S)+b[k]*MEAN(y,Y)+c[k]*MEAN(z,1);
 }
}
__attribute__((export_name("pressureLean3")))
void pressureLean3(int S,int Y,int i0,int i1,int j0,int j1,int k0,int k1,F P,F Q,R vx,R vy,R vz,R W,R K,R E,R G,R nx,R ny,R nz,float cx,float cy,float cz){
 for(int i=i0;i<i1;i++)for(int j=j0;j<j1;j++){
  const long o=(long)i*S+(long)j*Y;F p=P+o;F q=Q+o;R x=vx+o;R y=vy+o;R z=vz+o;R w=W+o;R m=K+o;R e=E+o;R g=G+o;R a=nx+o;R b=ny+o;R c=nz+o;
  #define WW(k) w[k]
  #pragma clang loop vectorize(assume_safety)
  for(int k=k0;k<k1;k++){
   const float n=a[k]*cx*SPAN(WW,S)+b[k]*cy*SPAN(WW,Y)+c[k]*cz*SPAN(WW,1),t=cx*BEHIND(x,S)+cy*BEHIND(y,Y)+cz*BEHIND(z,1)-n;
   const float u=p[k]-(e[k]*t+g[k]*n),v=q[k]-(g[k]*t+m[k]*n);
   p[k]=CLEAN(u);q[k]=CLEAN(v);
  }
 }
}
// Absorbing layers for both stresses. mode 0: strain across an upright axis or along a side. 1: along the axis. 2: a vertical strain that
// counts across the axis, for the tilted scheme. 3: the strain along the axis in that scheme, from centred differences of W.
__attribute__((export_name("edgeUp3")))
void edgeUp3(int S,int Y,int i0,int i1,int j0,int j1,int k0,int k1,int D,int mode,R field,F P,F Q,R K,R E,R G,F memory,R a,R b,float c){
 for(int i=i0;i<i1;i++)for(int j=j0;j<j1;j++){
  const long o=(long)i*S+(long)j*Y;R f=field+o;F p=P+o;F q=Q+o;R m=K+o;R e=E+o;R g=G+o;F y=memory-k0;const float A=a[D==S?i:j],B=b[D==S?i:j];
  #define FF(k) f[k]
  if(D!=1){
   #pragma clang loop vectorize(assume_safety)
   for(int k=k0;k<k1;k++){const float w=B*y[k]+A*BEHIND(f,D);y[k]=CLEAN(w);p[k]-=c*e[k]*y[k];q[k]-=c*g[k]*y[k];}
  }else if(mode==1){
   #pragma clang loop vectorize(assume_safety)
   for(int k=k0;k<k1;k++){const float w=b[k]*y[k]+a[k]*BEHIND(f,1);y[k]=CLEAN(w);p[k]-=c*g[k]*y[k];q[k]-=c*m[k]*y[k];}
  }else if(mode==2){
   #pragma clang loop vectorize(assume_safety)
   for(int k=k0;k<k1;k++){const float w=b[k]*y[k]+a[k]*BEHIND(f,1);y[k]=CLEAN(w);p[k]-=c*e[k]*y[k];q[k]-=c*g[k]*y[k];}
  }else{
   #pragma clang loop vectorize(assume_safety)
   for(int k=k0;k<k1;k++){const float w=b[k]*y[k]+a[k]*SPAN(FF,1);y[k]=CLEAN(w);p[k]-=c*(g[k]-e[k])*y[k];q[k]-=c*(m[k]-g[k])*y[k];}
  }
  memory+=k1-k0;
 }
}
// The same for A, where the axis is upright.
__attribute__((export_name("edgeAxis3")))
void edgeAxis3(int S,int Y,int i0,int i1,int j0,int j1,int k0,int k1,R P,R Q,F T,F memory,R a,R b,float c){
 for(int i=i0;i<i1;i++)for(int j=j0;j<j1;j++){
  const long o=(long)i*S+(long)j*Y;R p=P+o;R q=Q+o;F t=T+o;F y=memory-k0;
  #define DD(k) (q[k]-p[k])
  #pragma clang loop vectorize(assume_safety)
  for(int k=k0;k<k1;k++){const float w=b[k]*y[k]+a[k]*SPAN(DD,1);y[k]=CLEAN(w);t[k]+=c*y[k];}
  memory+=k1-k0;
 }
}
// A and W are even about a free surface.
__attribute__((export_name("freeEven3")))
void freeEven3(int S,int Y,int i0,int i1,int j0,int j1,int k,F V){for(int i=i0;i<i1;i++)for(int j=j0;j<j1;j++){F v=V+(long)i*S+(long)j*Y+k;for(int e=1;e<5;e++)v[-e]=v[e];}}
// The equations allow a false shear wave that is slow and rotates, unlike P waves. These two loops damp the rotation of momentum.
// U, V and T are its parts along x, y and z. cx, cy and cz weigh the axes by spacing.
__attribute__((export_name("curl3")))
void curl3(int S,int Y,int i0,int i1,int j0,int j1,int k0,int k1,R vx,R vy,R vz,R r,F U,F V,F T,float cx,float cy,float cz){
 for(int i=i0;i<i1;i++)for(int j=j0;j<j1;j++){
  const long o=(long)i*S+(long)j*Y;R x=vx+o;R y=vy+o;R z=vz+o;R d=r+o;F a=U+o;F b=V+o;F c=T+o;
  #define MX(k) (x[k]*(d[k]+d[k+S]))
  #define MY(k) (y[k]*(d[k]+d[k+Y]))
  #define MZ(k) (z[k]*(d[k]+d[k+1]))
  #pragma clang loop vectorize(assume_safety)
  for(int k=k0;k<k1;k++){a[k]=cy*(MZ(k+Y)-MZ(k))-cz*(MY(k+1)-MY(k));b[k]=cz*(MX(k+1)-MX(k))-cx*(MZ(k+S)-MZ(k));c[k]=cx*(MY(k+S)-MY(k))-cy*(MX(k+Y)-MX(k));}
 }
}
__attribute__((export_name("calm3")))
void calm3(int S,int Y,int i0,int i1,int j0,int j1,int k0,int k1,F vx,F vy,F vz,R r,R U,R V,R T,float cx,float cy,float cz){
 for(int i=i0;i<i1;i++)for(int j=j0;j<j1;j++){
  const long o=(long)i*S+(long)j*Y;F x=vx+o;F y=vy+o;F z=vz+o;R d=r+o;R a=U+o;R b=V+o;R c=T+o;
  #pragma clang loop vectorize(assume_safety)
  for(int k=k0;k<k1;k++){
   const float u=x[k]-(cy*(c[k]-c[k-Y])-cz*(b[k]-b[k-1]))/(d[k]+d[k+S]),v=y[k]-(cz*(a[k]-a[k-1])-cx*(c[k]-c[k-S]))/(d[k]+d[k+Y]),w=z[k]-(cx*(b[k]-b[k-S])-cy*(a[k]-a[k-Y]))/(d[k]+d[k+1]);
   x[k]=CLEAN(u);y[k]=CLEAN(v);z[k]=CLEAN(w);
  }
 }
}
// Attenuation of one plane. old holds the stress before this step and loss the share of the stiffness that relaxes. a, b and c remember
// the past of three mechanisms. The stress loses the mean of their old and new values.
__attribute__((export_name("fade3")))
void fade3(int Y,int j0,int j1,int k0,int k1,F P,R old,R loss,F a,F b,F c,float da,float db,float dc,float ga,float gb,float gc){
 for(int j=j0;j<j1;j++){
  const long o=(long)j*Y;F p=P+o;R q=old+o;R t=loss+o;F x=a+o;F y=b+o;F z=c+o;
  #pragma clang loop vectorize(assume_safety)
  for(int k=k0;k<k1;k++){
   const float r=t[k]*(p[k]-q[k]),u=da*x[k]+ga*r,v=db*y[k]+gb*r,w=dc*z[k]+gc*r,s=p[k]-.5f*(x[k]+y[k]+z[k]+u+v+w);
   x[k]=CLEAN(u);y[k]=CLEAN(v);z[k]=CLEAN(w);p[k]=CLEAN(s);
  }
 }
}
