'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const D=window.MAP_DATA, EX=window.EUROPE_EXAMPLE;
const W=D.w,H=D.h,N=D.n, FONT='MapSaira, "Segoe UI", system-ui, sans-serif';
const PALETTE=['#a8405a','#4a6fb5','#4f8a5b','#8a7a4a','#5a5752','#b9814f','#2f8c85','#8b4a7d','#a33b32','#c2a33c','#6b8e3a','#3f5f7f','#9a6a9f','#c86f7a','#d0cfc8','#2e6b45'];
const UNOWNED='#55575b';

const arcs=D.arcs.map(a=>{
  const n=(a.length-2)/2,p=new Float32Array(n*2);p[0]=a[2];p[1]=a[3];
  for(let i=1;i<n;i++){p[i*2]=p[i*2-2]+a[2+i*2];p[i*2+1]=p[i*2-1]+a[3+i*2];}
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(let i=0;i<n;i++){x0=Math.min(x0,p[i*2]);x1=Math.max(x1,p[i*2]);y0=Math.min(y0,p[i*2+1]);y1=Math.max(y1,p[i*2+1]);}
  return{l:a[0],r:a[1],p,x0,y0,x1,y1};
});
const provArcs=Array.from({length:N+1},()=>[]), nb=Array.from({length:N+1},()=>new Set());
arcs.forEach((a,i)=>{
  if(a.l){provArcs[a.l].push(i);} if(a.r){provArcs[a.r].push(~i);}
  if(a.l&&a.r){nb[a.l].add(a.r);nb[a.r].add(a.l);}
});
function trace(path,arc,rev,join){
  const p=arc.p,n=p.length/2,at=i=>rev?n-1-i:i;
  let k=at(0);join?path.lineTo(p[k*2],p[k*2+1]):path.moveTo(p[k*2],p[k*2+1]);
  for(let i=1;i<n-1;i++){
    const a=at(i-1)*2,b=at(i)*2,c=at(i+1)*2;
    const l1=Math.hypot(p[b]-p[a],p[b+1]-p[a+1])||1,l2=Math.hypot(p[c]-p[b],p[c+1]-p[b+1])||1;
    const r1=Math.min(2.5,l1/2)/l1,r2=Math.min(2.5,l2/2)/l2;
    path.lineTo(p[b]+(p[a]-p[b])*r1,p[b+1]+(p[a+1]-p[b+1])*r1);
    path.quadraticCurveTo(p[b],p[b+1],p[b]+(p[c]-p[b])*r2,p[b+1]+(p[c+1]-p[b+1])*r2);
  }
  k=at(n-1);path.lineTo(p[k*2],p[k*2+1]);
}
function loops(refs){
  const path=new Path2D(),from=new Map(),used=new Set();
  const end=(ref,first)=>{const rev=ref<0,a=arcs[rev?~ref:ref],n=a.p.length/2,i=(first!==rev)?0:n-1;return a.p[i*2]*8192+a.p[i*2+1];};
  for(const r of refs){const k=end(r,true);(from.get(k)||from.set(k,[]).get(k)).push(r);}
  for(const r0 of refs){
    if(used.has(r0))continue;
    let r=r0,join=false;
    while(r!==undefined&&!used.has(r)){
      used.add(r);trace(path,arcs[r<0?~r:r],r<0,join);join=true;
      const nx=from.get(end(r,false));r=nx&&nx.find(x=>!used.has(x));
    }
    path.closePath();
  }
  return path;
}
function regionPath(provs,test){
  const refs=[];
  for(const p of provs)for(const ref of provArcs[p]){
    const a=arcs[ref<0?~ref:ref],other=ref<0?a.l:a.r;
    if(!other||!test(other))refs.push(ref);
  }
  return loops(refs);
}
const allProv=Array.from({length:N},(_,i)=>i+1);
const landPath=regionPath(allProv,()=>true);
const stateProvs=D.states.map(()=>[]);
allProv.forEach(p=>stateProvs[D.ps[p]-1].push(p));
const provLines=new Path2D(),stateLines=new Path2D();
arcs.forEach(a=>{if(a.l&&a.r)trace(D.ps[a.l]===D.ps[a.r]?provLines:stateLines,a,false,false);});

const bbox=Array.from({length:N+1},()=>[1e9,1e9,-1e9,-1e9]);
arcs.forEach(a=>{for(const p of[a.l,a.r])if(p){const b=bbox[p];b[0]=Math.min(b[0],a.x0);b[1]=Math.min(b[1],a.y0);b[2]=Math.max(b[2],a.x1);b[3]=Math.max(b[3],a.y1);}});
const CELL=64,COLS=Math.ceil(W/CELL)+1,cells=new Map();
for(let p=1;p<=N;p++){const b=bbox[p];for(let y=b[1]/CELL|0;y<=(b[3]/CELL|0);y++)for(let x=b[0]/CELL|0;x<=(b[2]/CELL|0);x++){const k=y*COLS+x;(cells.get(k)||cells.set(k,[]).get(k)).push(p);}}
const pathCache=[];
const provPath=p=>pathCache[p]||(pathCache[p]=loops(provArcs[p]));
const hitCtx=document.createElement('canvas').getContext('2d');
function hit(x,y){
  for(const p of cells.get((y/CELL|0)*COLS+(x/CELL|0))||[]){const b=bbox[p];if(x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3]&&hitCtx.isPointInPath(provPath(p),x,y,'evenodd'))return p;}
  return 0;
}

