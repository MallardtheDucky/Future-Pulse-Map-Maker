'use strict';
let nations=[],owner=new Uint16Array(N+1),sel=0,nextId=1;
let tool='paint',unit='province',undoS=[],redoS=[];
const opt={names:true,caps:true,slines:true,plines:true,legend:false,title:'',lx:.02,ly:.62,ls:1};
const byId=id=>nations.find(n=>n.id===id);
function addNation(name,color){
  const n={id:nextId++,name:name??'New Nation '+(nations.length+1),color:color||PALETTE[nations.length%PALETTE.length]};
  nations.push(n);sel=n.id;return n;
}
let geoCache=new Map();
function geo(){
  const m=new Map(nations.map(n=>[n.id,[]]));
  for(let p=1;p<=N;p++)if(owner[p])m.get(owner[p])?.push(p);
  const out=new Map();
  for(const[id,provs]of m){
    let h=provs.length;for(const p of provs)h=(Math.imul(h,31)+p)|0;
    let g=geoCache.get(id);
    if(!g||g.h!==h||g.len!==provs.length)g={h,len:provs.length,provs,path:regionPath(provs,q=>owner[q]===id),labels:null,key:''};
    out.set(id,g);
  }
  return geoCache=out;
}

const meas=document.createElement('canvas').getContext('2d'),widths=new Map();
function charW(c){if(!widths.has(c)){meas.font='600 100px '+FONT;widths.set(c,meas.measureText(c).width/100);}return widths.get(c);}
function components(provs,id){
  const seen=new Set(),out=[];
  for(const s of provs){
    if(seen.has(s))continue;
    const c=[s];seen.add(s);
    for(let i=0;i<c.length;i++)for(const q of nb[c[i]])if(owner[q]===id&&!seen.has(q)){seen.add(q);c.push(q);}
    let area=0;for(const p of c){const b=bbox[p];area+=(b[2]-b[0])*(b[3]-b[1]);}
    out.push({provs:c,area});
  }
  return out.sort((a,b)=>b.area-a.area);
}
const mc=document.createElement('canvas'),mx=mc.getContext('2d',{willReadFrequently:true});
function polyfit(zs,vs,ws,deg){
  const n=deg+1,A=Array.from({length:n},()=>new Float64Array(n+1));
  for(let k=0;k<zs.length;k++){
    const pw=[1];for(let i=1;i<=2*deg;i++)pw[i]=pw[i-1]*zs[k];
    for(let i=0;i<n;i++){for(let j=0;j<n;j++)A[i][j]+=ws[k]*pw[i+j];A[i][n]+=ws[k]*pw[i]*vs[k];}
  }
  for(let i=0;i<n;i++){
    let p=i;for(let r=i+1;r<n;r++)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;
    if(Math.abs(A[p][i])<1e-9)return null;
    [A[i],A[p]]=[A[p],A[i]];
    for(let r=i+1;r<n;r++){const f=A[r][i]/A[i][i];for(let c=i;c<=n;c++)A[r][c]-=f*A[i][c];}
  }
  const x=new Array(n).fill(0);
  for(let i=n-1;i>=0;i--){let s=A[i][n];for(let j=i+1;j<n;j++)s-=A[i][j]*x[j];x[i]=s/A[i][i];}
  return x;
}
const LP={P:.5,E:3,N:.5};
function fitLabel(provs,id,text){
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const p of provs){const b=bbox[p];x0=Math.min(x0,b[0]);y0=Math.min(y0,b[1]);x1=Math.max(x1,b[2]);y1=Math.max(y1,b[3]);}
  const k=Math.min(4,320/Math.max(x1-x0,y1-y0,1)),mw=Math.ceil((x1-x0)*k)+2,mh=Math.ceil((y1-y0)*k)+2;
  mc.width=mw;mc.height=mh;mx.setTransform(k,0,0,k,-x0*k+1,-y0*k+1);mx.fill(regionPath(provs,q=>owner[q]===id),'evenodd');
  const d=mx.getImageData(0,0,mw,mh).data,inside=(x,y)=>x>=0&&y>=0&&x<mw&&y<mh&&d[((y|0)*mw+(x|0))*4+3]>110;
  const pts=[];let cx=0,cy=0;
  for(let y=0;y<mh;y+=2)for(let x=0;x<mw;x+=2)if(d[(y*mw+x)*4+3]>110){pts.push(x,y);cx+=x;cy+=y;}
  const n=pts.length/2;if(!n)return null;cx/=n;cy/=n;
  let a=0,b=0,c=0;for(let i=0;i<pts.length;i+=2){const dx=pts[i]-cx,dy=pts[i+1]-cy;a+=dx*dx;b+=dx*dy;c+=dy*dy;}
  const main=.5*Math.atan2(2*b,a-c),t=Math.hypot(a-c,2*b),elong=(a+c+t)/Math.max(1,a+c-t);
  const angles=[main,main*.85,main*.7,main*.55,main*.4,main*.25,main*.1,0,-.15,.15];
    const chars=[...text],tw=chars.reduce((s,ch)=>s+charW(ch),0),NG=chars.length-1;
  const gw=[];let gsum=0;for(let i=0;i<NG;i++){const g=(chars[i]===' '||chars[i+1]===' ')?1.5:1;gw.push(g);gsum+=g;}
  const R=route(provs).map(([x,y,d])=>[(x-x0)*k+1,(y-y0)*k+1,d]);
  if(R.length>3){const A=R[0],B=R[R.length-1];angles.push(Math.atan2(B[1]-A[1],B[0]-A[0]));}
  const long=ribbon();if(long)return long;
  function ribbon(){
    if(R.length<4)return null;
    const A=R[0],B=R[R.length-1],chord=Math.hypot(B[0]-A[0],B[1]-A[1]),thick=n*4/chord;
    if(!(chord/thick>9))return null;
    let th=Math.atan2(B[1]-A[1],B[0]-A[0]);if(Math.cos(th)<-.05||(Math.abs(Math.cos(th))<=.05&&Math.sin(th)>0))th+=Math.PI;
    const co=Math.cos(th),si=Math.sin(th),q=R.map(([x,y])=>[(x-cx)*co+(y-cy)*si,(y-cy)*co-(x-cx)*si]);
    const u0=Math.min(...q.map(p=>p[0])),u1=Math.max(...q.map(p=>p[0])),mid=(u0+u1)/2,half=(u1-u0)/2;
    for(const deg of[3,2,1]){
      const f=polyfit(q.map(p=>(p[0]-mid)/half),q.map(p=>p[1]),R.map(()=>1),deg);if(!f)continue;
      const line=[];let len=0,pu,pv;
      for(let i=0;i<=300;i++){const z=i/150-1,u=mid+z*half,v=f.reduce((t,c,j)=>t+c*z**j,0);if(i)len+=Math.hypot(u-pu,v-pv);line.push([u,v,len]);pu=u;pv=v;}
      const room=len*.9,size=Math.min(room/(tw+gsum*.5),thick*1.3),track=Math.min(size*2.5,(room-tw*size)/gsum);
      let at=(len-tw*size-track*gsum)/2,j=1;const out=[];
      chars.forEach((ch,i)=>{
        const w=charW(ch)*size,m=at+w/2;while(j<300&&line[j][2]<m)j++;
        const P=line[j-1],Q=line[j],r=clamp((m-P[2])/(Q[2]-P[2]||1),0,1),u=P[0]+(Q[0]-P[0])*r,v=P[1]+(Q[1]-P[1])*r;
        out.push([ch,cx+u*co-v*si,cy+u*si+v*co,th+Math.atan2(Q[1]-P[1],Q[0]-P[0])]);
        at+=w+(i<NG?track*gw[i]:0);
      });
      if(!collides(out,size))return{size:size/k,chars:out.map(([ch,x,y,a])=>[ch,(x-1)/k+x0,(y-1)/k+y0,a])};
    }
    return null;
  }
  let best=null;
  for(let th of angles){
    if(th>Math.PI/2)th-=Math.PI; if(th<-Math.PI/2)th+=Math.PI;
    const co=Math.cos(th),si=Math.sin(th),X=(u,v)=>cx+u*co-v*si,Y=(u,v)=>cy+u*si+v*co;
    let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
    for(let i=0;i<pts.length;i+=2){const dx=pts[i]-cx,dy=pts[i+1]-cy,u=dx*co+dy*si,v=dy*co-dx*si;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v);}
    const L=u1-u0;if(L<2)continue;
    const U=[],Z=[],C=[],Th=[],Wt=[];
    for(let j=0;j<48;j++){
      const u=u0+L*(j+.5)/48;let run=0,bl=0,bc=0;
      for(let v=v0;v<=v1+2;v+=2){if(v<=v1&&inside(X(u,v),Y(u,v)))run+=2;else{if(run>bl){bl=run;bc=v-run/2;}run=0;}}
      if(!bl)continue;U.push(u);Z.push((u-(u0+u1)/2)/(L/2));C.push(bc);Th.push(bl);Wt.push(bl*bl);
    }
    if(U.length<4)continue;
    const thickAt=u=>{
      let i=0;while(i<U.length-1&&U[i+1]<u)i++;
      const A=U[i],B=U[Math.min(i+1,U.length-1)],r=B>A?clamp((u-A)/(B-A),0,1):0;
      return Th[i]+(Th[Math.min(i+1,U.length-1)]-Th[i])*r;
    };
    const lim=[0,L*.3,L*.2,L*.14];
    const mk=(deg,damp)=>{const f=polyfit(Z,C,Wt,deg);if(!f)return null;const o=[f[0],0,0,0];for(let i=1;i<=deg;i++)o[i]=clamp(f[i],-lim[i],lim[i])*damp;return o;};
    const mean=polyfit(Z,C,Wt,0)[0];
    const fits=[[mean,0,0,0],mk(2,1),mk(2,.6),mk(2,.3),mk(1,1)].filter(Boolean);
    let rf=null;
    if(R.length>3){
      const q=R.map(([x,y])=>[(x-cx)*co+(y-cy)*si,(y-cy)*co-(x-cx)*si]);
      rf=polyfit(q.map(p=>(p[0]-(u0+u1)/2)/(L/2)),q.map(p=>p[1]),R.map(p=>p[2]),2);
      if(rf){rf=[rf[0],clamp(rf[1],-lim[1],lim[1]),clamp(rf[2],-lim[2],lim[2]),0];fits.push(rf,[rf[0],rf[1],rf[2]*.6,0]);}
    }
    const T0=Th.reduce((a,b)=>a+b,0)/Th.length;
    for(const f0 of fits)for(const lift of[0,-.12,.12,-.24,.24]){
      const f=[f0[0]+lift*T0,f0[1],f0[2],f0[3]],curve=[];let len=0,pu,pv;
      const N2=240,ua=u0-L*.25,ub=u1+L*.25;
      for(let q=0;q<=N2;q++){
        const u=ua+(ub-ua)*q/N2,z0=(u-(u0+u1)/2)/(L/2),z=clamp(z0,-1,1),sl=clamp(f[1]+2*f[2]*z+3*f[3]*z*z,-L*.25,L*.25)/(L/2);
        const v=f[0]+f[1]*z+f[2]*z*z+f[3]*z*z*z+(z0-z)*(L/2)*sl;
        if(q)len+=Math.hypot(u-pu,v-pv);curve.push([u,v,len,inside(X(u,v),Y(u,v))]);pu=u;pv=v;
      }
      let ra=-1,rb=-1,bestA=-1,bestB=-1,gap=0;const gapMax=Math.max(2,N2*.012|0);
      for(let q=0;q<=N2;q++){
        if(curve[q][3]){if(ra<0)ra=q;rb=q;gap=0;}
        else if(ra>=0&&++gap>gapMax){if(rb-ra>bestB-bestA){bestA=ra;bestB=rb;}ra=-1;gap=0;}
      }
      if(ra>=0&&rb-ra>bestB-bestA){bestA=ra;bestB=rb;}
      if(bestA<0||bestB-bestA<4)continue;
      const s0=curve[bestA][2],s1=curve[bestB][2],run=s1-s0;
      let thick=0,tn=0;for(let q=bestA;q<=bestB;q++){thick+=thickAt(curve[q][0]);tn++;}thick/=tn;
      const room=run*.84;
      const natural=room/Math.max(.1,tw+gsum*.08),size=Math.min(natural,thick*.3,170*k);
      if(size<=0)continue;
      const track=Math.min(size*2.2,Math.max(size*.08,(room-tw*size)/gsum)),total=tw*size+track*gsum;
      const maxTrack=clamp(2.2-(NG-5)*.3,.3,2.2);
      let fit=null;
      for(const sf of[1,.85,.72,.6,.5,.4]){
        const sz=size*sf,tr=Math.min(sz*maxTrack,Math.max(sz*.08,(room-tw*sz)/gsum)),tot=tw*sz+tr*gsum;
        let s=s0+(run-tot)/2,j=1,ok=0,all=0;const out=[];
        for(let ci=0;ci<chars.length;ci++){
          const ch=chars[ci],w=charW(ch)*sz,m=s+w/2;
          while(j<N2&&curve[j][2]<m)j++;
          const A=curve[j-1],B=curve[j],r=clamp((m-A[2])/(B[2]-A[2]||1),0,1),u=A[0]+(B[0]-A[0])*r,v=A[1]+(B[1]-A[1])*r,an=Math.atan2(B[1]-A[1],B[0]-A[0]);
          if(ch!==' '){
            for(const du of[-.45,0,.45])for(const dv of[-.4,0,.4]){
              const uu=u+du*w*Math.cos(an)-dv*sz*Math.sin(an),vv=v+du*w*Math.sin(an)+dv*sz*Math.cos(an);
              all++;if(inside(X(uu,vv),Y(uu,vv)))ok++;
            }
          }
          out.push([ch,X(u,v),Y(u,v),th+an]);s+=w+(ci<NG?tr*gw[ci]:0);
        }
        const share=all?ok/all:0;
        if(collides(out,sz))continue;
        if(share>=.88){fit={size:sz,share,out};break;}
      }
      if(!fit)continue;
      let dev=0,dw=0;for(let i=0;i<U.length;i++){const z=Z[i];dev+=Math.abs(f[0]+f[1]*z+f[2]*z*z+f[3]*z*z*z-C[i])*Th[i];dw+=Th[i];}
      const hug=1/(1+1.2*dev/dw/Math.max(1,T0));
      const score=fit.size*(1-Math.min(.95,LP.P*Math.abs(th)/Math.pow(elong,LP.E)*(1+LP.N*Math.max(0,chars.length-10)/10)))*Math.pow(.4+.6*fit.share,2)*hug*(1-.05*Math.min(1,Math.abs(f[3])/(L*.1)))*(rf&&f[1]===rf[1]?1.15:1);
      if(!best||score>best.score)best={score,size:fit.size,chars:fit.out};
    }
  }
  if(!best){
    const sz=Math.min(3.2,(x1-x0)*.9/tw);let s=-tw*sz/2;const px=(cx-1)/k+x0,py=(cy-1)/k+y0;
    return{size:sz,chars:chars.map(ch=>{const w=charW(ch)*sz,r=[ch,px+s+w/2,py,0];s+=w;return r;})};
  }
  let cs=best.chars;
  if(cs.reduce((t,c)=>t+Math.cos(c[3]),0)<0){
    const n=cs.length;cs=cs.map((c,i)=>[c[0],cs[n-1-i][1],cs[n-1-i][2],cs[n-1-i][3]+Math.PI]);
  }
  return{size:best.size/k,chars:cs.map(([ch,x,y,a])=>[ch,(x-1)/k+x0,(y-1)/k+y0,a])};
}
function route(provs){
  const set=new Set(provs),depth=new Map();let ring=provs.filter(p=>provArcs[p].some(r=>{const a=arcs[r<0?~r:r];return !set.has(r<0?a.l:a.r);}));
  ring.forEach(p=>depth.set(p,1));
  for(let d=2;ring.length;d++){const nx=[];for(const p of ring)for(const q of nb[p])if(set.has(q)&&!depth.has(q)){depth.set(q,d);nx.push(q);}ring=nx;}
  const at=p=>{const b=bbox[p];return[(b[0]+b[2])/2,(b[1]+b[3])/2];};
  const walk=from=>{
    const cost=new Map([[from,0]]),len=new Map([[from,0]]),prev=new Map(),heap=[[0,from]];
    const push=e=>{let i=heap.push(e)-1;while(i){const j=(i-1)>>1;if(heap[j][0]<=e[0])break;heap[i]=heap[j];i=j;}heap[i]=e;};
    const pop=()=>{const top=heap[0],e=heap.pop();if(heap.length){let i=0;for(;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=e[0])break;heap[i]=heap[c];i=c;}heap[i]=e;}return top;};
    let far=from;
    while(heap.length){
      const[c,p]=pop();if(c>cost.get(p))continue;
      if(len.get(p)>len.get(far))far=p;
      const A=at(p);
      for(const q of nb[p])if(set.has(q)){
        const B=at(q),d=Math.hypot(B[0]-A[0],B[1]-A[1]),n=c+d/((depth.get(q)||1)**2);
        if(!cost.has(q)||n<cost.get(q)){cost.set(q,n);len.set(q,len.get(p)+d);prev.set(q,p);push([n,q]);}
      }
    }
    const path=[];for(let p=far;p!==undefined;p=prev.get(p))path.push(p);return path;
  };
  const a=walk(provs[0])[0];return walk(a).map(p=>[...at(p),depth.get(p)||1]);
}
function collides(out,sz){
  const boxes=out.filter(c=>c[0]!==' ').map(([ch,x,y,a])=>{const hw=charW(ch)*sz*.46,hh=sz*.36,co=Math.cos(a),si=Math.sin(a);
    return{ax:[[co,si],[-si,co]],p:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*hw*co-j*hh*si,y+i*hw*si+j*hh*co])};});
  const apart=(A,B,[nx,ny])=>{const a=A.p.map(p=>p[0]*nx+p[1]*ny),b=B.p.map(p=>p[0]*nx+p[1]*ny);return Math.max(...a)<=Math.min(...b)||Math.max(...b)<=Math.min(...a);};
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<Math.min(boxes.length,i+3);j++)
    if(![...boxes[i].ax,...boxes[j].ax].some(n=>apart(boxes[i],boxes[j],n)))return true;
  return false;
}
function labelsFor(n,g){
  const text=(opt.caps?n.name.toUpperCase():n.name).trim();
  if(g.labels&&g.key===text)return g.labels;
  g.key=text;g.labels=[];
  if(text&&g.provs.length){
    const cs=components(g.provs,n.id);
    const box=c=>c.provs.reduce((r,p)=>{const b=bbox[p];return[Math.min(r[0],b[0]),Math.min(r[1],b[1]),Math.max(r[2],b[2]),Math.max(r[3],b[3])];},[1e9,1e9,-1e9,-1e9]);
    const M=cs.length?box(cs[0]):null,reach=M?Math.max(M[2]-M[0],M[3]-M[1])*.35:0;
    for(const c of cs.slice(0,8)){
      if(c.area<cs[0].area*.07)break;
      if(c!==cs[0]&&c.area<cs[0].area*.5){const B=box(c);if(Math.hypot(Math.max(0,B[0]-M[2],M[0]-B[2]),Math.max(0,B[1]-M[3],M[1]-B[3]))<reach)continue;}
      const l=fitLabel(c.provs,n.id,text);if(l)g.labels.push(l);
    }
  }
  return g.labels;
}

