// Inner loops of src/wave-model.js. Rebuild with: node scripts/build-wave-kernel.mjs
// S: row stride. Rows i0..i1, samples j0..j1, halo H. Same arithmetic as the JavaScript fallback.
#define H 4
#define C1 (1225.f/1024.f)
#define C2 (-245.f/3072.f)
#define C3 (49.f/5120.f)
#define C4 (-5.f/7168.f)
// Rounds values below about 1e-25 to zero. Denormal numbers slow the loop by a factor of 60.
#define CLEAN(v) (((v)+1e-18f)-1e-18f)
#define F float *restrict
#define R const float *restrict
__attribute__((export_name("velocity")))
void velocity(int S,int i0,int i1,int j0,int j1,R P,F vx,F vz,R bx,R bz,R ax,R cx,R az,R cz){
 for(int i=i0;i<i1;i++){
  const long o=(long)(i+H)*S+H;const float a=ax[i],b=cx[i];
  R p=P+o;F x=vx+o;F z=vz+o;R dx=bx+o;R dz=bz+o;
  #pragma clang loop vectorize(assume_safety)
  for(int j=j0;j<j1;j++){
   const float u=a*x[j]-b*dx[j]*(C1*(p[j+S]-p[j])+C2*(p[j+2*S]-p[j-S])+C3*(p[j+3*S]-p[j-2*S])+C4*(p[j+4*S]-p[j-3*S]));
   const float w=az[j]*z[j]-cz[j]*dz[j]*(C1*(p[j+1]-p[j])+C2*(p[j+2]-p[j-1])+C3*(p[j+3]-p[j-2])+C4*(p[j+4]-p[j-3]));
   x[j]=CLEAN(u);z[j]=CLEAN(w);
  }
 }
}
__attribute__((export_name("pressure")))
void pressure(int S,int i0,int i1,int j0,int j1,F P,F px,F pz,R vx,R vz,R K,R ax,R cx,R az,R cz){
 for(int i=i0;i<i1;i++){
  const long o=(long)(i+H)*S+H;const float a=ax[i],b=cx[i];
  F p=P+o;F qx=px+o;F qz=pz+o;R x=vx+o;R z=vz+o;R k=K+o;
  #pragma clang loop vectorize(assume_safety)
  for(int j=j0;j<j1;j++){
   const float m=a*qx[j]-b*k[j]*(C1*(x[j]-x[j-S])+C2*(x[j+S]-x[j-2*S])+C3*(x[j+2*S]-x[j-3*S])+C4*(x[j+3*S]-x[j-4*S]));
   const float n=az[j]*qz[j]-cz[j]*k[j]*(C1*(z[j]-z[j-1])+C2*(z[j+1]-z[j-2])+C3*(z[j+2]-z[j-3])+C4*(z[j+3]-z[j-4]));
   qx[j]=CLEAN(m);qz[j]=CLEAN(n);p[j]=qx[j]+qz[j];
  }
 }
}
// The same in a medium that fades the pressure by e per step.
__attribute__((export_name("fading")))
void fading(int S,int i0,int i1,int j0,int j1,F P,F px,F pz,R vx,R vz,R K,R ax,R cx,R az,R cz,R E){
 for(int i=i0;i<i1;i++){
  const long o=(long)(i+H)*S+H;const float a=ax[i],b=cx[i];
  F p=P+o;F qx=px+o;F qz=pz+o;R x=vx+o;R z=vz+o;R k=K+o;R e=E+o;
  #pragma clang loop vectorize(assume_safety)
  for(int j=j0;j<j1;j++){
   const float m=a*e[j]*qx[j]-b*k[j]*(C1*(x[j]-x[j-S])+C2*(x[j+S]-x[j-2*S])+C3*(x[j+2*S]-x[j-3*S])+C4*(x[j+3*S]-x[j-4*S]));
   const float n=az[j]*e[j]*qz[j]-cz[j]*k[j]*(C1*(z[j]-z[j-1])+C2*(z[j+1]-z[j-2])+C3*(z[j+2]-z[j-3])+C4*(z[j+3]-z[j-4]));
   qx[j]=CLEAN(m);qz[j]=CLEAN(n);p[j]=qx[j]+qz[j];
  }
 }
}

// Anisotropic loops. Collocated grid with centred eighth-order differences, so tilted derivatives
// need no interpolation. p and q are the stresses across and along the symmetry axis, u and w the
// velocities. c and s are the cosine and sine of the bedding dip. t = 0 skips the tilt terms.
#define D1 (4.f/5.f)
#define D2 (-1.f/5.f)
#define D3 (4.f/105.f)
#define D4 (-1.f/280.f)
#define DX(f) (D1*(f[j+S]-f[j-S])+D2*(f[j+2*S]-f[j-2*S])+D3*(f[j+3*S]-f[j-3*S])+D4*(f[j+4*S]-f[j-4*S]))
#define DZ(f) (D1*(f[j+1]-f[j-1])+D2*(f[j+2]-f[j-2])+D3*(f[j+3]-f[j-3])+D4*(f[j+4]-f[j-4]))
#define PX(g,f) (D1*(g[j+S]*f[j+S]-g[j-S]*f[j-S])+D2*(g[j+2*S]*f[j+2*S]-g[j-2*S]*f[j-2*S])+D3*(g[j+3*S]*f[j+3*S]-g[j-3*S]*f[j-3*S])+D4*(g[j+4*S]*f[j+4*S]-g[j-4*S]*f[j-4*S]))
#define PZ(g,f) (D1*(g[j+1]*f[j+1]-g[j-1]*f[j-1])+D2*(g[j+2]*f[j+2]-g[j-2]*f[j-2])+D3*(g[j+3]*f[j+3]-g[j-3]*f[j-3])+D4*(g[j+4]*f[j+4]-g[j-4]*f[j-4]))
__attribute__((export_name("anisoVelocity")))
void anisoVelocity(int S,int i0,int i1,int j0,int j1,int t,R P,R Q,F U,F W,R B,R Co,R Si){
 for(int i=i0;i<i1;i++){
  const long o=(long)(i+H)*S+H;
  R p=P+o;R q=Q+o;F u=U+o;F w=W+o;R d=B+o;R c=Co+o;R s=Si+o;
  if(t){
   #pragma clang loop vectorize(assume_safety)
   for(int j=j0;j<j1;j++){
    const float g=d[j];
    const float m=u[j]-g*(c[j]*DX(p)+s[j]*DZ(p)),n=w[j]-g*(c[j]*DZ(q)-s[j]*DX(q));
    u[j]=CLEAN(m);w[j]=CLEAN(n);
   }
  }else{
   #pragma clang loop vectorize(assume_safety)
   for(int j=j0;j<j1;j++){
    const float g=d[j];
    const float m=u[j]-g*DX(p),n=w[j]-g*DZ(q);
    u[j]=CLEAN(m);w[j]=CLEAN(n);
   }
  }
 }
}
__attribute__((export_name("anisoPressure")))
void anisoPressure(int S,int i0,int i1,int j0,int j1,int t,F P,F Q,R U,R W,R K,R E,R G,R Co,R Si){
 for(int i=i0;i<i1;i++){
  const long o=(long)(i+H)*S+H;
  F p=P+o;F q=Q+o;R u=U+o;R w=W+o;R k=K+o;R e=E+o;R g=G+o;R c=Co+o;R s=Si+o;
  if(t){
   #pragma clang loop vectorize(assume_safety)
   for(int j=j0;j<j1;j++){
    const float m=k[j],x=PX(c,u)+PZ(s,u),y=PZ(c,w)-PX(s,w);
    const float v=p[j]-m*(e[j]*x+g[j]*y),z=q[j]-m*(g[j]*x+y);
    p[j]=CLEAN(v);q[j]=CLEAN(z);
   }
  }else{
   #pragma clang loop vectorize(assume_safety)
   for(int j=j0;j<j1;j++){
    const float m=k[j],x=DX(u),y=DZ(w);
    const float v=p[j]-m*(e[j]*x+g[j]*y),z=q[j]-m*(g[j]*x+y);
    p[j]=CLEAN(v);q[j]=CLEAN(z);
   }
  }
 }
}
// Convolutional absorbing layer on one strip. D is the stride of the derivative, 1 for depth.
// Y keeps the memory of the strip, a and b are its coefficients per row or column.
__attribute__((export_name("absorb")))
void absorb(int S,int i0,int i1,int j0,int j1,int D,R F0,F T0,F V0,R M0,R E0,R G0,F Y0,R a,R b){
 for(int i=i0;i<i1;i++){
  const long o=(long)(i+H)*S+H;
  R f=F0+o;F t=T0+o;F v=V0+o;R m=M0+o;R g=E0+o;R h=G0+o;F y=Y0+(long)(i-i0)*(j1-j0)-j0;
  #pragma clang loop vectorize(assume_safety)
  for(int j=j0;j<j1;j++){
   const int e=D==1?j:i;
   const float d=D1*(f[j+D]-f[j-D])+D2*(f[j+2*D]-f[j-2*D])+D3*(f[j+3*D]-f[j-3*D])+D4*(f[j+4*D]-f[j-4*D]);
   const float q=b[e]*y[j]+a[e]*d,r=CLEAN(q);
   y[j]=r;t[j]-=m[j]*g[j]*r;
  }
  if(V0!=T0)for(int j=j0;j<j1;j++)v[j]-=m[j]*h[j]*y[j];
 }
}

// Elastic P-SV loops on the standard staggered grid. A and B are the normal stresses at nodes, T the
// shear stress at half nodes in both directions. FW and BW are derivatives at half nodes and nodes.
#define FW(f,D) (C1*(f[j+D]-f[j])+C2*(f[j+2*D]-f[j-D])+C3*(f[j+3*D]-f[j-2*D])+C4*(f[j+4*D]-f[j-3*D]))
#define BW(f,D) (C1*(f[j]-f[j-D])+C2*(f[j+D]-f[j-2*D])+C3*(f[j+2*D]-f[j-3*D])+C4*(f[j+3*D]-f[j-4*D]))
__attribute__((export_name("elasticVelocity")))
void elasticVelocity(int S,int i0,int i1,int j0,int j1,R A,R B,R T,F U,F W,R bx,R bz){
 for(int i=i0;i<i1;i++){
  const long o=(long)(i+H)*S+H;
  R a=A+o;R b=B+o;R t=T+o;F u=U+o;F w=W+o;R dx=bx+o;R dz=bz+o;
  #pragma clang loop vectorize(assume_safety)
  for(int j=j0;j<j1;j++){
   const float m=u[j]+dx[j]*(FW(a,S)+BW(t,1)),n=w[j]+dz[j]*(BW(t,S)+FW(b,1));
   u[j]=CLEAN(m);w[j]=CLEAN(n);
  }
 }
}
__attribute__((export_name("elasticStress")))
void elasticStress(int S,int i0,int i1,int j0,int j1,F A,F B,F T,R U,R W,R c11,R c13,R c33,R c55){
 for(int i=i0;i<i1;i++){
  const long o=(long)(i+H)*S+H;
  F a=A+o;F b=B+o;F t=T+o;R u=U+o;R w=W+o;R e=c11+o;R f=c13+o;R g=c33+o;R m=c55+o;
  #pragma clang loop vectorize(assume_safety)
  for(int j=j0;j<j1;j++){
   const float x=BW(u,S),z=BW(w,1);
   const float p=a[j]+e[j]*x+f[j]*z,q=b[j]+f[j]*x+g[j]*z,s=t[j]+m[j]*(FW(u,1)+FW(w,S));
   a[j]=CLEAN(p);b[j]=CLEAN(q);t[j]=CLEAN(s);
  }
 }
}
// Convolutional absorbing layer for one derivative on one strip, with plain damping c of its targets. half = 1 for a derivative at half nodes.
__attribute__((export_name("elasticAbsorb")))
void elasticAbsorb(int S,int i0,int i1,int j0,int j1,int D,int half,R F0,F T0,F V0,R M0,R L0,F Y0,R a,R b,R c){
 for(int i=i0;i<i1;i++){
  const long o=(long)(i+H)*S+H;
  R f=F0+o;F t=T0+o;F v=V0+o;R m=M0+o;R l=L0+o;F y=Y0+(long)(i-i0)*(j1-j0)-j0;
  #pragma clang loop vectorize(assume_safety)
  for(int j=j0;j<j1;j++){
   const int e=D==1?j:i;
   const float d=half?FW(f,D):BW(f,D),q=b[e]*y[j]+a[e]*d,r=CLEAN(q);
   y[j]=r;t[j]=c[e]*(t[j]+m[j]*r);
  }
  if(V0!=T0)for(int j=j0;j<j1;j++)v[j]=c[D==1?j:i]*(v[j]+l[j]*y[j]);
 }
}
// Strains for tilted or lossy media, kept so that several stress terms can use them.
__attribute__((export_name("elasticStrain")))
void elasticStrain(int S,int i0,int i1,int j0,int j1,R U,R W,F X0,F Z0,F G0){
 for(int i=i0;i<i1;i++){
  const long o=(long)(i+H)*S+H;
  R u=U+o;R w=W+o;F x=X0+o;F z=Z0+o;F g=G0+o;
  #pragma clang loop vectorize(assume_safety)
  for(int j=j0;j<j1;j++){
   const float a=BW(u,S),b=BW(w,1),c=FW(u,1)+FW(w,S);
   x[j]=a;z[j]=b;g[j]=c;
  }
 }
}
__attribute__((export_name("elasticHooke")))
void elasticHooke(int S,int i0,int i1,int j0,int j1,F A,F B,F T,R X0,R Z0,R G0,R c11,R c13,R c33,R c55,int add){
 const float s=add?1:0;
 for(int i=i0;i<i1;i++){
  const long o=(long)(i+H)*S+H;
  F a=A+o;F b=B+o;F t=T+o;R x=X0+o;R z=Z0+o;R g=G0+o;R e=c11+o;R f=c13+o;R h=c33+o;R m=c55+o;
  #pragma clang loop vectorize(assume_safety)
  for(int j=j0;j<j1;j++){
   const float p=s*a[j]+e[j]*x[j]+f[j]*z[j],q=s*b[j]+f[j]*x[j]+h[j]*z[j],r=s*t[j]+m[j]*g[j];
   a[j]=CLEAN(p);b[j]=CLEAN(q);t[j]=CLEAN(r);
  }
 }
}
// O = a b, or O += a b.
__attribute__((export_name("elasticTimes")))
void elasticTimes(int S,int i0,int i1,int j0,int j1,F O,R A,R B,int add){
 const float s=add?1:0;
 for(int i=i0;i<i1;i++){
  const long o=(long)(i+H)*S+H;
  F t=O+o;R a=A+o;R b=B+o;
  #pragma clang loop vectorize(assume_safety)
  for(int j=j0;j<j1;j++)t[j]=s*t[j]+a[j]*b[j];
 }
}
// Eighth-order interpolation by half a cell along D. shift is 0 toward nodes and D toward half nodes.
__attribute__((export_name("elasticBetween")))
void elasticBetween(int S,int i0,int i1,int j0,int j1,R F0,F O,int D,int shift){
 const float a=1225.f/2048,b=-245.f/2048,c=49.f/2048,d=-5.f/2048;
 for(int i=i0;i<i1;i++){
  const long o=(long)(i+H)*S+H;
  R f=F0+o+shift;F t=O+o;
  #pragma clang loop vectorize(assume_safety)
  for(int j=j0;j<j1;j++)t[j]=a*(f[j]+f[j-D])+b*(f[j+D]+f[j-2*D])+c*(f[j+2*D]+f[j-3*D])+d*(f[j+3*D]+f[j-4*D]);
 }
}
// Three relaxation mechanisms for one stress component. R0 is the loss per step.
__attribute__((export_name("elasticMemory")))
void elasticMemory(int S,int i0,int i1,int j0,int j1,F T,R R0,F M1,F M2,F M3,float a1,float a2,float a3,float b1,float b2,float b3){
 for(int i=i0;i<i1;i++){
  const long o=(long)(i+H)*S+H;
  F t=T+o;R r=R0+o;F x=M1+o;F y=M2+o;F z=M3+o;
  #pragma clang loop vectorize(assume_safety)
  for(int j=j0;j<j1;j++){
   const float p=a1*x[j]+b1*r[j],q=a2*y[j]+b2*r[j],s=a3*z[j]+b3*r[j];
   t[j]-=.5f*(x[j]+p+y[j]+q+z[j]+s);x[j]=CLEAN(p);y[j]=CLEAN(q);z[j]=CLEAN(s);
  }
 }
}
