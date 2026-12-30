// Inner loops of src/wave-recover.js. Rebuild with: node scripts/build-wave-kernel.mjs
// Grid of nx by nz cells, nz next to each other. The two outer cells on each side stay zero.
#define F float *restrict
#define R const float *restrict
// Rounds values below about 1e-25 to zero. Denormal numbers slow the loop by a factor of 60.
#define CLEAN(v) (((v)+1e-18f)-1e-18f)
#define LAP(p) (C*p[j]+A*(p[j-1]+p[j+1]+p[j-nz]+p[j+nz])+B*(p[j-2]+p[j+2]+p[j-2*nz]+p[j+2*nz]))
// o = two·u − was·o + move·Δu
__attribute__((export_name("ahead")))
void ahead(int nx,int nz,F o0,R u0,R two0,R was0,R move0,float A,float B,float C){
 for(int i=2;i<nx-2;i++){const long s=(long)i*nz;F o=o0+s;R u=u0+s;R two=two0+s;R was=was0+s;R move=move0+s;
  #pragma clang loop vectorize(assume_safety)
  for(int j=2;j<nz-2;j++){const float l=LAP(u);o[j]=CLEAN(two[j]*u[j]-was[j]*o[j]+move[j]*l);}}
}
// Δu inside the earth, with its square added to light.
__attribute__((export_name("save")))
void save(int nx,int nz,int pad,R u0,F l0,F light0,float A,float B,float C){
 const int mx=nx-2*pad,mz=nz-2*pad;
 for(int i=0;i<mx;i++){R p=u0+(long)(i+pad)*nz+pad;F l=l0+(long)i*mz;F light=light0+(long)i*mz;
  #pragma clang loop vectorize(assume_safety)
  for(int j=0;j<mz;j++){const float v=LAP(p);l[j]=v;light[j]+=v*v;}}
}
// The same step run backwards: y = two·w − was·y + Δ(move·w), with t for move·w.
__attribute__((export_name("back")))
void back(int nx,int nz,F y0,R w0,F t0,R two0,R was0,R move0,float A,float B,float C){
 const long n=(long)nx*nz;
 #pragma clang loop vectorize(assume_safety)
 for(long q=2*nz;q<n-2*nz;q++)t0[q]=move0[q]*w0[q];
 for(int i=2;i<nx-2;i++){const long s=(long)i*nz;F y=y0+s;R w=w0+s;R t=t0+s;R two=two0+s;R was=was0+s;
  #pragma clang loop vectorize(assume_safety)
  for(int j=2;j<nz-2;j++)y[j]=CLEAN(two[j]*w[j]-was[j]*y[j]+LAP(t));}
}
// grad += many·a·w·l inside the earth.
__attribute__((export_name("gather")))
void gather(int nx,int nz,int pad,R a0,R w0,R l0,F grad0,float many){
 const int mx=nx-2*pad,mz=nz-2*pad;
 for(int i=0;i<mx;i++){const long s=(long)(i+pad)*nz+pad;R a=a0+s;R w=w0+s;R l=l0+(long)i*mz;F g=grad0+(long)i*mz;
  #pragma clang loop vectorize(assume_safety)
  for(int j=0;j<mz;j++)g[j]+=many*a[j]*w[j]*l[j];}
}
