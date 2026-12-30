// What a window shows before its first run: the present earth with the plan of the run on it.
const studioFirst=(()=>{
const K=studioKit,kept=new Map();let of=null;
const panel=(key,make)=>{if(of!==D){of=D;kept.clear()}if(!kept.has(key))kept.set(key,make());return kept.get(key)};
const usable=()=>D&&!busy&&!liveDirty;
// A line of help on a plate, at the foot of a plot.
function plate(f,text){if(!text)return;const c=f.c;c.save();c.font='12px '+K.css('--font');const w=Math.min(f.W-12,c.measureText(text).width+22),x=f.L+(f.W-w)/2,y=f.T+f.H-34;c.fillStyle='rgba(18,24,21,.82)';c.beginPath();c.roundRect(x,y,w,24,5);c.fill();c.fillStyle='#fff';c.textAlign='center';c.fillText(text,f.L+f.W/2,y+16,w-12);c.restore()}
const kinds=['velocity','shear','density','impedance'];
// over(f, c) draws on the earth. Distances are in metres: f.at(x, z).
function put(cv,p,{title=p.title,note='',over=null}={}){if(!cv)return null;return studioMovies.show(cv,p,title,{over:f=>{f.at=(x,z)=>[f.X(x*f.kx),f.Y(z*f.ky)];f.inside(c=>over?.(f,c));plate(f,note)}})}
function earth(cv,{kind='velocity',line=null,...opt}={}){if(!usable())return null;const k=kinds.indexOf(kind),row=line===null?null:Math.max(0,Math.min(D.c.ny-1,Math.round(line)));return put(cv,panel(kind+row,()=>studioFigure.earth(k,row)),opt)}
function seismic(cv,{line=null,...opt}={}){if(!usable()||!D.arr)return null;const row=line===null?null:Math.max(0,Math.min(D.c.ny-1,Math.round(line)));return put(cv,panel('seismic'+row,()=>studioFigure.seismic(row)),opt)}
const star=(f,c,x,z,r=6,fill='#ffd23f')=>{const [X,Y]=f.at(x,z),y=Math.max(f.T+r+1,Y);c.beginPath();for(let i=0;i<10;i++){const q=i%2?r*.45:r,a=-Math.PI/2+i*Math.PI/5;c[i?'lineTo':'moveTo'](X+q*Math.cos(a),y+q*Math.sin(a))}c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle='#17211b';c.lineWidth=1;c.stroke()};
const spike=(f,c,x,z,r=3.5,fill='#6fd3ff')=>{const [X,Y]=f.at(x,z),y=Math.max(f.T+2*r+1,Y);c.beginPath();c.moveTo(X-r,y-2*r);c.lineTo(X+r,y-2*r);c.lineTo(X,y);c.closePath();c.fillStyle=fill;c.fill()};
const path=(f,c,list,tone,w=2,dash=[])=>{c.strokeStyle=tone;c.lineWidth=w;c.setLineDash(dash);c.beginPath();list.forEach((q,i)=>c[i?'lineTo':'moveTo'](...f.at(q.x,q.z)));c.stroke();c.setLineDash([])};
// A panel that waits for a result says what will come, on the ground of the window.
function wait(cv,title,text){if(!cv)return null;const f=K.plot(cv,title,{x:[0,1],y:[1,0]}),c=f.c;c.save();c.strokeStyle=K.css('--line');c.lineWidth=1;const n=9,g=f.W/(n+1),h=f.H*.34;for(let i=0;i<n;i++){const x=f.L+(i+1)*g;c.beginPath();for(let k=0;k<=60;k++){const t=k/60,u=(t-.36-.012*(i-4)**2)*11,v=(1-2*u*u)*Math.exp(-u*u),y=f.T+f.H*.12+t*h*2;c[k?'lineTo':'moveTo'](x+v*g*.42,y)}c.stroke()}c.restore();c.fillStyle=K.css('--muted');c.font='12.5px '+K.css('--font');c.textAlign='center';c.fillText(text,f.L+f.W/2,f.T+f.H*.9,f.W-12);c.textAlign='left';return f}
// The present earth beside its ideal seismic, for windows that wait for a run.
const pair=id=>{earth($(id+'Earth'),{title:'Your earth'});seismic($(id+'Seismic'),{title:'Its ideal seismic'})};
return {pair,earth,seismic,star,spike,path,wait,plate,put,panel};
})();
window.studioFirst=studioFirst;
