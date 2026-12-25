// Inner loops of the one-way engine in src/forward-core.js. Rebuild with: node scripts/build-wave-kernel.mjs
#define F float *restrict
#define R const float *restrict
#define VEC _Pragma("clang loop vectorize(assume_safety)")
// In-place complex FFT on split arrays. c and s hold the twiddles of each stage at offset h.
__attribute__((export_name("fft")))
void fft(int n,F re,F im,const unsigned *restrict flip,R c,R s){
 for(int i=0;i<n;i++){const int j=flip[i];if(i<j){const float a=re[i],b=im[i];re[i]=re[j];im[i]=im[j];re[j]=a;im[j]=b;}}
 if(n<4){if(n==2){const float a=re[1],b=im[1];re[1]=re[0]-a;im[1]=im[0]-b;re[0]+=a;im[0]+=b;}return;}
 // First two stages together.
 VEC for(int i=0;i<n;i+=4){
  const float a=re[i]+re[i+1],b=im[i]+im[i+1],d=re[i]-re[i+1],e=im[i]-im[i+1],g=re[i+2]+re[i+3],h=im[i+2]+im[i+3],p=re[i+2]-re[i+3],q=im[i+2]-im[i+3];
  re[i]=a+g;im[i]=b+h;re[i+2]=a-g;im[i+2]=b-h;re[i+1]=d+q;im[i+1]=e-p;re[i+3]=d-q;im[i+3]=e+p;
 }
 for(int h=4;h<n;h*=2)for(int i=0;i<n;i+=2*h){
  F a=re+i;F b=im+i;F d=re+i+h;F e=im+i+h;R u=c+h;R v=s+h;
  VEC for(int k=0;k<h;k++){const float x=d[k]*u[k]-e[k]*v[k],y=d[k]*v[k]+e[k]*u[k];d[k]=a[k]-x;e[k]=b[k]-y;a[k]+=x;b[k]+=y;}
 }
}
__attribute__((export_name("transpose")))
void transpose(int rows,int cols,R a,F b){for(int i=0;i<rows;i+=8)for(int j=0;j<cols;j+=8)for(int p=i;p<i+8&&p<rows;p++)for(int q=j;q<j+8&&q<cols;q++)b[q*rows+p]=a[p*cols+q];}
// out = in·(A + i·sign·B)·scale, added to out when add = 1.
__attribute__((export_name("multiply")))
void multiply(int n,float sign,float scale,float add,R pr,R pi,R A,R B,F qr,F qi){
 VEC for(int i=0;i<n;i++){const float b=sign*B[i],x=pr[i]*A[i]-pi[i]*b,y=pr[i]*b+pi[i]*A[i];qr[i]=add*qr[i]+scale*x;qi[i]=add*qi[i]+scale*y;}
}
// Weight of reference r in each column times the split-step phase exp(−i·sign·phase·(slow − ref)).
__attribute__((export_name("blend")))
void blend(int n,float sign,float phase,float ref,float r,float add,R slow,R lo,R w,R damp,R pr,R pi,F qr,F qi){
 VEC for(int i=0;i<n;i++){
  const float g=(lo[i]==r?w[i]:lo[i]+1==r?1-w[i]:0)*damp[i],p=-phase*(slow[i]-ref),t=p*p,x=g*(1-t*(.5f-t*(1.f/24-t*(1.f/720-t*(1.f/40320))))),y=sign*g*p*(1-t*(1.f/6-t*(1.f/120-t*(1.f/5040-t*(1.f/362880)))));
  qr[i]=add*qr[i]+pr[i]*x-pi[i]*y;qi[i]=add*qi[i]+pr[i]*y+pi[i]*x;
 }
}
// FFT over rows and columns. Tables: bit reversal, cosines, sines. tr and ti are scratch planes.
__attribute__((export_name("fftn")))
void fftn(int rows,int cols,F re,F im,F tr,F ti,const unsigned *restrict fx,R cx,R sx,const unsigned *restrict fy,R cy,R sy){
 for(int i=0;i<rows;i++)fft(cols,re+i*cols,im+i*cols,fx,cx,sx);
 if(rows>1){transpose(rows,cols,re,tr);transpose(rows,cols,im,ti);for(int i=0;i<cols;i++)fft(rows,tr+i*rows,ti+i*rows,fy,cy,sy);transpose(cols,rows,tr,re);transpose(cols,rows,ti,im);}
}
// Uniform layer: p times a combination of two tables with complex weights (e, f) and (g, h).
__attribute__((export_name("uniform")))
void uniform(int n,float sign,float e,float f,float g,float h,R A,R B,R C,R D,F pr,F pi){
 VEC for(int i=0;i<n;i++){const float x=A[i]*e-B[i]*f+C[i]*g-D[i]*h,y=sign*(A[i]*f+B[i]*e+C[i]*h+D[i]*g),a=pr[i],b=pi[i];pr[i]=a*x-b*y;pi[i]=a*y+b*x;}
}
