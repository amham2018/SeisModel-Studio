import torch,numpy as np,torch.nn as nn,torch.nn.functional as F,json,time,sys,math
torch.manual_seed(1);torch.set_num_threads(4)
V=json.load(open('vocab.json'));D=160;H=4;FF=384;B=8192;NV=len(V)
def load(n):
    x=np.fromfile(n+'.x',np.uint32).reshape(-1,48);y=np.fromfile(n+'.y',np.uint16).reshape(-1,32);p=np.fromfile(n+'.p',np.uint16).reshape(-1,16)
    p=np.where(p==65535,B,p).astype(np.int64);return torch.from_numpy(x.astype(np.int64)),torch.from_numpy(y.astype(np.int64)),torch.from_numpy(p)
class Att(nn.Module):
    def __init__(s):super().__init__();s.q=nn.Linear(D,D);s.k=nn.Linear(D,D);s.v=nn.Linear(D,D);s.o=nn.Linear(D,D)
    def forward(s,x,m,mask):
        f=lambda t:t.view(t.shape[0],t.shape[1],H,D//H).transpose(1,2)
        a=F.scaled_dot_product_attention(f(s.q(x)),f(s.k(m)),f(s.v(m)),attn_mask=mask);return s.o(a.transpose(1,2).reshape(x.shape))
class Lay(nn.Module):
    def __init__(s,cross):
        super().__init__();s.n1=nn.LayerNorm(D);s.a=Att();s.cross=cross
        if cross:s.n2=nn.LayerNorm(D);s.c=Att()
        s.n3=nn.LayerNorm(D);s.f1=nn.Linear(D,FF);s.f2=nn.Linear(FF,D);s.d=nn.Dropout(.08)
    def forward(s,x,mask,m=None,mm=None):
        h=s.n1(x);x=x+s.d(s.a(h,h,mask))
        if s.cross:x=x+s.d(s.c(s.n2(x),m,mm))
        return x+s.d(s.f2(F.relu(s.f1(s.n3(x)))))
class Net(nn.Module):
    def __init__(s):
        super().__init__();s.e=nn.Embedding(B+1,D,padding_idx=B);s.pe=nn.Parameter(torch.randn(64,D)*.02);s.pd=nn.Parameter(torch.randn(40,D)*.02);s.t=nn.Embedding(NV+1,D)
        nn.init.normal_(s.e.weight,0,.1);nn.init.normal_(s.t.weight,0,.06)
        s.enc=nn.ModuleList(Lay(False) for _ in range(3));s.ne=nn.LayerNorm(D);s.dec=nn.ModuleList(Lay(True) for _ in range(2));s.nd=nn.LayerNorm(D)
    def read(s,x,P):
        u,inv=torch.unique(x,return_inverse=True);p=P[u];g=(p!=B)
        if s.training:
            g=g&(torch.rand(p.shape)>.08);w=torch.rand(u.shape)<.25;w=w&(g[...,1:].any(-1));g[...,0]&=~w   # the whole word is hidden now and then
        h=((s.e(p)*g[...,None]).sum(1)/g.sum(1,keepdim=True).clamp(min=1)**.5)[inv]+s.pe[:x.shape[1]];m=(x>0)[:,None,None,:]
        for l in s.enc:h=l(h,m)
        return s.ne(h),m
    def write(s,y,h,m):
        n=y.shape[1];z=s.t(y)+s.pd[:n];c=torch.ones(n,n,dtype=torch.bool).tril()
        for l in s.dec:z=l(z,c,h,m)
        return s.nd(z)@s.t.weight[:NV].T
if __name__=='__main__':
    X,Y,P=load('train');vx,vy,vp=load('val');net=Net();(net.load_state_dict(torch.load(sys.argv[2])) if len(sys.argv)>2 else None);LR=6e-4 if len(sys.argv)>2 else 1.2e-3;print('numbers',sum(p.numel() for p in net.parameters()));mins=float(sys.argv[1]);opt=torch.optim.AdamW(net.parameters(),lr=1e-3,weight_decay=.01,betas=(.9,.98));len_=(X>0).sum(1)+2*(Y!=65535).sum(1);order=torch.argsort(len_+torch.rand(len(X))*2);NB=len(X)//256;t0=time.time();it=0;BS=256
    def batch(X,Y,P,i):
        x=X[i];y=Y[i];x=x[:,:int((x>0).sum(1).max())];L=int((y!=65535).sum(1).max());y=y[:,:L];inp=torch.cat([torch.full((len(y),1),NV),torch.where(y[:,:-1]==65535,0,y[:,:-1])],1);h,m=net.read(x,P);return net.write(inp,h,m),y
    while True:
        f=(time.time()-t0)/60/mins
        if f>=1:break
        for g in opt.param_groups:g['lr']=LR*min(1,(it+1)/500)*(.5+.5*math.cos(math.pi*f))+1e-5
        net.train();o,y=batch(X,Y,P,order[(lambda k:slice(k*256,k*256+256))(int(torch.randint(NB,(1,))))]);loss=F.cross_entropy(o.reshape(-1,NV),torch.where(y==65535,-100,y).reshape(-1),label_smoothing=.03);opt.zero_grad();loss.backward();nn.utils.clip_grad_norm_(net.parameters(),1);opt.step();it+=1
        if it%500==0:
            net.eval()
            with torch.no_grad():o,y=batch(vx,vy,vp,torch.arange(1000));ok=((o.argmax(-1)==y)|(y==65535)).all(1).float().mean()
            print(it,round(loss.item(),3),'whole',round(ok.item(),4),round(time.time()-t0),'s',flush=True);torch.save(net.state_dict(),'net.pt')
    torch.save(net.state_dict(),'net.pt');print('done',it)
