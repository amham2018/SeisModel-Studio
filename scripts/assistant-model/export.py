import torch,numpy as np,json,sys
s=torch.load(sys.argv[1] if len(sys.argv)>1 else 'net.pt');meta=[];blob=b''
s['e.weight']=s['e.weight'][:-1]
for k,t in s.items():
    a=t.numpy().astype(np.float32)
    if a.ndim==2:
        c=np.abs(a).max(1,keepdims=True)/127+1e-12;q=np.round(a/c).astype(np.int8);meta.append([k,list(a.shape),1]);blob+=c.astype('<f4').tobytes()+q.tobytes()
    else:meta.append([k,list(a.shape),0]);blob+=a.astype('<f4').tobytes()
    blob+=b'\0'*(-len(blob)%4)
h=json.dumps({'words':json.load(open('vocab.json')),'parts':meta},ensure_ascii=False,separators=(',',':')).encode();h+=b' '*(-len(h)%4)
open('own.bin','wb').write(b'SMO1'+np.uint32(len(h)).tobytes()+h+blob);print(len(h)+len(blob)+8)
