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
