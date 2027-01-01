// Time steps of Born modeling: constant-density acoustic, VTI and TTI pseudo-acoustic waves, second order in time
// and eighth in space. Lines of H points lie along depth, S = H apart. All space operators are symmetric, so the
// same step carries the adjoint field, see born.js.
typedef float *restrict F;typedef const float *restrict R;
#define VEC _Pragma("clang loop vectorize(assume_safety) interleave(enable)")
#define OUT(n) __attribute__((export_name(#n))) void n
// Fields too small to matter become zero. Denormal numbers would slow the processor tenfold.
#define Q(x) ({const float y_=x;(y_>1e-24f||y_<-1e-24f)?y_:0.f;})
#define A0 (-205.f/72)
#define A1 (8.f/5)
#define A2 (-1.f/5)
#define A3 (8.f/315)
#define A4 (-1.f/560)
#define XX(f,k) (A0*f[k]+A1*(f[k+H]+f[k-H])+A2*(f[k+2*H]+f[k-2*H])+A3*(f[k+3*H]+f[k-3*H])+A4*(f[k+4*H]+f[k-4*H]))
#define ZZ(f,k) (A0*f[k]+A1*(f[k+1]+f[k-1])+A2*(f[k+2]+f[k-2])+A3*(f[k+3]+f[k-3])+A4*(f[k+4]+f[k-4]))
// u becomes the next field: 2d·p − d²·u + e·∇²p.
OUT(iso)(int W,int H,R p,F u,R d,R e){
 for(int i=8;i<W-8;i++){VEC for(int k=i*H+8;k<i*H+H-8;k++)u[k]=Q(d[k]*(2*p[k]-d[k]*u[k])+e[k]*(XX(p,k)+ZZ(p,k)));}
}
// Horizontal and vertical stress. E = 1+2ε, G = √(1+2δ).
OUT(vti)(int W,int H,R p,R q,F u,F r,R d,R e,R E,R G){
 for(int i=8;i<W-8;i++){VEC for(int k=i*H+8;k<i*H+H-8;k++){const float a=XX(p,k),b=ZZ(q,k);
  u[k]=Q(d[k]*(2*p[k]-d[k]*u[k])+e[k]*(E[k]*a+G[k]*b));r[k]=Q(d[k]*(2*q[k]-d[k]*r[k])+e[k]*(G[k]*a+b));}}
}
#define B1 (1225.f/1024)
#define B2 (-245.f/3072)
#define B3 (49.f/5120)
#define B4 (-5.f/7168)
#define C1 .8f
#define C2 (-.2f)
#define C3 (4.f/105)
#define C4 (-1.f/280)
#define UP(f,k,s) (B1*(f[k+s]-f[k])+B2*(f[k+2*s]-f[k-s])+B3*(f[k+3*s]-f[k-2*s])+B4*(f[k+4*s]-f[k-3*s]))
#define MID(f,k,s) (C1*(f[k+s]-f[k-s])+C2*(f[k+2*s]-f[k-2*s])+C3*(f[k+3*s]-f[k-3*s])+C4*(f[k+4*s]-f[k-4*s]))
// Along the beds (1) and across them (2): ∂x(a∂x)+∂z(b∂z) ± (∂x(m∂z)+∂z(m∂x)). a = cos² and m = sin·cos of the dip.
// ax, az: a half a point further along x and z. f: room for eight lists of 16 lines.
OUT(tti)(int W,int H,R p,R q,F u,F r,R d,R e,R E,R G,R ax,R az,R m,F f){
 const int n=16*H;F x1=f,z1=f+n,s1=f+2*n,t1=f+3*n,x2=f+4*n,z2=f+5*n,s2=f+6*n,t2=f+7*n;
 for(int i=4;i<W-4;i++){
  {const int o=i*H,w=(i&15)*H;VEC for(int j=4;j<H-4;j++){const int k=o+j,l=w+j;
   x1[l]=ax[k]*UP(p,k,H);z1[l]=(1-az[k])*UP(p,k,1);s1[l]=m[k]*MID(p,k,1);t1[l]=m[k]*MID(p,k,H);
   x2[l]=(1-ax[k])*UP(q,k,H);z2[l]=az[k]*UP(q,k,1);s2[l]=m[k]*MID(q,k,1);t2[l]=m[k]*MID(q,k,H);}}
  const int c=i-4;if(c<8)continue;
#define AT(a) const int l##a=((c+a-4)&15)*H;
  AT(0)AT(1)AT(2)AT(3)AT(4)AT(5)AT(6)AT(7)AT(8)
#define DX(g) (B1*(g[l4+j]-g[l3+j])+B2*(g[l5+j]-g[l2+j])+B3*(g[l6+j]-g[l1+j])+B4*(g[l7+j]-g[l0+j]))
#define CX(g) (C1*(g[l5+j]-g[l3+j])+C2*(g[l6+j]-g[l2+j])+C3*(g[l7+j]-g[l1+j])+C4*(g[l8+j]-g[l0+j]))
#define DZ(g) (B1*(g[y]-g[y-1])+B2*(g[y+1]-g[y-2])+B3*(g[y+2]-g[y-3])+B4*(g[y+3]-g[y-4]))
  const int o=c*H;
  VEC for(int j=8;j<H-8;j++){const int k=o+j,y=l4+j;
   const float a=DX(x1)+DZ(z1)+CX(s1)+MID(t1,y,1),b=DX(x2)+DZ(z2)-CX(s2)-MID(t2,y,1);
   u[k]=Q(d[k]*(2*p[k]-d[k]*u[k])+e[k]*(E[k]*a+G[k]*b));r[k]=Q(d[k]*(2*q[k]-d[k]*r[k])+e[k]*(G[k]*a+b));}
 }
}
// The part of a field inside the image, and the mean of two stresses.
OUT(keep)(int nx,int nz,int H,int at,R p,R q,F s){for(int i=0;i<nx;i++){VEC for(int j=0;j<nz;j++)s[i*nz+j]=.5f*(p[at+i*H+j]+q[at+i*H+j]);}}
OUT(scatter)(int nx,int nz,int H,int at,R s,R m,F u){for(int i=0;i<nx;i++){VEC for(int j=0;j<nz;j++)u[at+i*H+j]+=m[i*nz+j]*s[i*nz+j];}}
OUT(image)(int nx,int nz,int H,int at,R s,R p,R q,F m,F light){for(int i=0;i<nx;i++){VEC for(int j=0;j<nz;j++){const int o=i*nz+j;m[o]+=s[o]*.5f*(p[at+i*H+j]+q[at+i*H+j]);light[o]+=s[o]*s[o];}}}
