// Inner loops of src/net.js. Rebuild with: node scripts/build-wave-kernel.mjs
// A plane is (n+2) rows of (m+2) samples with a border of zeros. Channels follow each other.
#define F float *restrict
#define R const float *restrict
#define AT(c,i) ((long)(c)*P+(long)((i)+1)*S+1)
__attribute__((export_name("fill")))
void fill(long k,float v,F x){for(long i=0;i<k;i++)x[i]=v;}
// Adds the convolution of ci planes to co planes. Weights: co, ci, 3 by 3.
__attribute__((export_name("conv")))
void conv(int ci,int co,int n,int m,R x,F y,R w){
 const long S=m+2,P=(long)(n+2)*S;
 for(int o=0;o<co;o++)for(int i=0;i<ci;i++){
  R k=w+((long)o*ci+i)*9;const float a=k[0],b=k[1],c=k[2],d=k[3],e=k[4],f=k[5],g=k[6],h=k[7],l=k[8];
  for(int r=0;r<n;r++){
   F q=y+AT(o,r);R u=x+AT(i,r-1);R v=x+AT(i,r);R z=x+AT(i,r+1);
   #pragma clang loop vectorize(assume_safety)
   for(int j=0;j<m;j++)q[j]+=a*u[j-1]+b*u[j]+c*u[j+1]+d*v[j-1]+e*v[j]+f*v[j+1]+g*z[j-1]+h*z[j]+l*z[j+1];
  }
 }
}
// One bias for each output plane.
__attribute__((export_name("bias")))
void bias(int co,int n,int m,F y,R b){
 const long S=m+2,P=(long)(n+2)*S;
 for(int o=0;o<co;o++)for(int r=0;r<n;r++){F q=y+AT(o,r);const float v=b[o];for(int j=0;j<m;j++)q[j]+=v;}
}
// Gradient of the weights.
__attribute__((export_name("weigh")))
void weigh(int ci,int co,int n,int m,R x,R y,F w){
 const long S=m+2,P=(long)(n+2)*S;
 for(int o=0;o<co;o++)for(int i=0;i<ci;i++){
  float a=0,b=0,c=0,d=0,e=0,f=0,g=0,h=0,l=0;
  for(int r=0;r<n;r++){
   R q=y+AT(o,r);R u=x+AT(i,r-1);R v=x+AT(i,r);R z=x+AT(i,r+1);
   #pragma clang loop vectorize(assume_safety)
   for(int j=0;j<m;j++){const float t=q[j];a+=t*u[j-1];b+=t*u[j];c+=t*u[j+1];d+=t*v[j-1];e+=t*v[j];f+=t*v[j+1];g+=t*z[j-1];h+=t*z[j];l+=t*z[j+1];}
  }
  F k=w+((long)o*ci+i)*9;k[0]+=a;k[1]+=b;k[2]+=c;k[3]+=d;k[4]+=e;k[5]+=f;k[6]+=g;k[7]+=h;k[8]+=l;
 }
}
__attribute__((export_name("lean")))
void lean(int co,int n,int m,R y,F b){
 const long S=m+2,P=(long)(n+2)*S;
 for(int o=0;o<co;o++){float s=0;for(int r=0;r<n;r++){R q=y+AT(o,r);for(int j=0;j<m;j++)s+=q[j];}b[o]+=s;}
}
// Gradient of the input: the same filters turned round.
__attribute__((export_name("back")))
void back(int ci,int co,int n,int m,R y,F x,R w){
 const long S=m+2,P=(long)(n+2)*S;
 for(int i=0;i<ci;i++)for(int o=0;o<co;o++){
  R k=w+((long)o*ci+i)*9;const float a=k[8],b=k[7],c=k[6],d=k[5],e=k[4],f=k[3],g=k[2],h=k[1],l=k[0];
  for(int r=0;r<n;r++){
   F q=x+AT(i,r);R u=y+AT(o,r-1);R v=y+AT(o,r);R z=y+AT(o,r+1);
   #pragma clang loop vectorize(assume_safety)
   for(int j=0;j<m;j++)q[j]+=a*u[j-1]+b*u[j]+c*u[j+1]+d*v[j-1]+e*v[j]+f*v[j+1]+g*z[j-1]+h*z[j]+l*z[j+1];
  }
 }
}
// Negative values keep a tenth of their size.
__attribute__((export_name("bend")))
void bend(long k,F x){for(long i=0;i<k;i++)x[i]=x[i]>0?x[i]:.1f*x[i];}
__attribute__((export_name("unbend")))
void unbend(long k,R x,F g){for(long i=0;i<k;i++)g[i]=x[i]>0?g[i]:.1f*g[i];}
// n and m belong to the fine plane.
__attribute__((export_name("halve")))
void halve(int c,int n,int m,R x,F y){
 const long S=m+2,P=(long)(n+2)*S,s=m/2+2,p=(long)(n/2+2)*s;
 for(int o=0;o<c;o++)for(int r=0;r<n/2;r++){R u=x+AT(o,2*r);R v=x+AT(o,2*r+1);F q=y+o*p+(r+1)*s+1;for(int j=0;j<m/2;j++)q[j]=.25f*(u[2*j]+u[2*j+1]+v[2*j]+v[2*j+1]);}
}
__attribute__((export_name("unhalve")))
void unhalve(int c,int n,int m,R y,F x){
 const long S=m+2,P=(long)(n+2)*S,s=m/2+2,p=(long)(n/2+2)*s;
 for(int o=0;o<c;o++)for(int r=0;r<n;r++){F u=x+AT(o,r);R q=y+o*p+(r/2+1)*s+1;for(int j=0;j<m/2;j++){const float t=.25f*q[j];u[2*j]+=t;u[2*j+1]+=t;}}
}
__attribute__((export_name("spread")))
void spread(int c,int n,int m,R y,F x){
 const long S=m+2,P=(long)(n+2)*S,s=m/2+2,p=(long)(n/2+2)*s;
 for(int o=0;o<c;o++)for(int r=0;r<n;r++){F u=x+AT(o,r);R q=y+o*p+(r/2+1)*s+1;for(int j=0;j<m/2;j++)u[2*j]=u[2*j+1]=q[j];}
}
__attribute__((export_name("gather")))
void gather(int c,int n,int m,R x,F y){
 const long S=m+2,P=(long)(n+2)*S,s=m/2+2,p=(long)(n/2+2)*s;
 for(int o=0;o<c;o++)for(int r=0;r<n;r++){R u=x+AT(o,r);F q=y+o*p+(r/2+1)*s+1;for(int j=0;j<m/2;j++)q[j]+=u[2*j]+u[2*j+1];}
}
// One step of Adam.
__attribute__((export_name("adam")))
void adam(long k,F w,R g,F a,F b,float rate,float c1,float c2){
 for(long i=0;i<k;i++){const float d=g[i];a[i]=.9f*a[i]+.1f*d;b[i]=.999f*b[i]+.001f*d*d;w[i]-=rate*(a[i]*c1)/(__builtin_sqrtf(b[i]*c2)+1e-8f);}
}
