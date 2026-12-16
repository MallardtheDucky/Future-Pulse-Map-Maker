'use strict';
function mix(a,b,t){const p=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));const A=p(a),B=p(b);return'rgb('+A.map((v,i)=>Math.round(v+(B[i]-v)*t)).join(',')+')';}
function rand(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};}
const noise=(()=>{
  const S=512,c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d'),im=x.createImageData(S,S),r=rand(7);
  const layers=[[64,.45],[24,.3],[8,.15],[2,.1]].map(([cell,amp])=>{const g=S/cell|0,v=Float32Array.from({length:g*g},r);return{cell:S/g,g,v,amp};});
  const val=(L,px,py)=>{const fx=px/L.cell,fy=py/L.cell,ix=fx|0,iy=fy|0,tx=fx-ix,ty=fy-iy,g=L.g,at=(i,j)=>L.v[(j%g)*g+(i%g)];
    const a=at(ix,iy)+(at(ix+1,iy)-at(ix,iy))*tx,b=at(ix,iy+1)+(at(ix+1,iy+1)-at(ix,iy+1))*tx;return a+(b-a)*ty;};
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){let v=0;for(const L of layers)v+=val(L,i,j)*L.amp;const o=(j*S+i)*4,q=Math.max(0,Math.min(255,128+(v-.5)*330));im.data[o]=im.data[o+1]=im.data[o+2]=q;im.data[o+3]=255;}
  x.putImageData(im,0,0);return c;
})();
const seaLines=(()=>{
  const p=new Path2D(),r=rand(99),S=110,cols=Math.ceil(W/S)+1,rows=Math.ceil(H/S)+1,v=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)v.push([(i+(r()-.5)*.8+(j%2)*.5-.5)*S,(j+(r()-.5)*.8)*S]);
  const seg=(a,b)=>{p.moveTo(...a);p.quadraticCurveTo((a[0]+b[0])/2+(r()-.5)*40,(a[1]+b[1])/2+(r()-.5)*40,...b);};
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){const k=j*(cols+1)+i;if(i<cols)seg(v[k],v[k+1]);if(j<rows&&(i+j)%2===0)seg(v[k],v[k+cols+1]);}
  return p;
})();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function render(ctx,cw,ch,view,dpr=1,minText=1.2*dpr){
  const{x,y,s}=view,px=v=>v/s;
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#202846';ctx.fillRect(0,0,cw,ch);
  const stripe=Math.max(4*dpr,7*s);ctx.fillStyle='rgba(8,12,32,.22)';
  for(let yy=-((y*s)%(stripe*2));yy<ch;yy+=stripe*2)ctx.fillRect(0,yy,cw,stripe);
  ctx.setTransform(s,0,0,s,-x*s,-y*s);ctx.lineJoin=ctx.lineCap='round';
  ctx.strokeStyle='rgba(5,8,22,.45)';ctx.lineWidth=px(Math.max(.7,s*.5));ctx.stroke(seaLines);
  for(const[w,al]of[[22,.14],[12,.22],[6,.35]]){ctx.strokeStyle=`rgba(6,9,22,${al})`;ctx.lineWidth=Math.max(px(3),w);ctx.stroke(landPath);}
  ctx.fillStyle=UNOWNED;ctx.fill(landPath,'evenodd');
  const G=geo();
  const rim=clamp(9*s,3*dpr,34);
  const paintRim=(path,color)=>{
    ctx.save();ctx.clip(path,'evenodd');
    for(const[w,al]of[[2.4,.16],[1.6,.24],[.85,.4],[.4,.55]]){ctx.globalAlpha=al;ctx.strokeStyle=color;ctx.lineWidth=px(rim*w);ctx.stroke(path);}
    ctx.restore();
  };
  ctx.save();ctx.globalAlpha=1;ctx.clip(landPath,'evenodd');ctx.strokeStyle='rgba(150,154,162,.16)';for(const w of[1.6,.7]){ctx.lineWidth=px(rim*w);ctx.stroke(landPath);}ctx.restore();
  for(const n of nations){
    const g=G.get(n.id);if(!g.provs.length)continue;
    ctx.fillStyle=mix(n.color,'#1d1d20',.27);ctx.fill(g.path,'evenodd');
    paintRim(g.path,mix(n.color,'#ffffff',.14));
  }
  const pat=ctx.createPattern(noise,'repeat');
  ctx.save();ctx.clip(landPath,'evenodd');ctx.fillStyle=pat;ctx.globalCompositeOperation='overlay';
  ctx.globalAlpha=.34;ctx.fillRect(0,0,W,H);
  if(s>1.6){ctx.scale(.3,.3);ctx.globalAlpha=.2;ctx.fillRect(0,0,W/.3,H/.3);}
  ctx.restore();
  if(opt.plines&&s*dpr>.45){ctx.strokeStyle=`rgba(10,10,14,${clamp(.1+s*.07,.12,.34)})`;ctx.lineWidth=px(clamp(.45*s,.5,1.8));ctx.stroke(provLines);}
  if(opt.slines){ctx.strokeStyle=`rgba(8,8,12,${clamp(.25+s*.12,.3,.6)})`;ctx.lineWidth=px(clamp(.9*s,.6,3));ctx.stroke(stateLines);}
  ctx.strokeStyle='rgba(12,12,20,.75)';ctx.lineWidth=px(clamp(1.2*s,.6,3.5));ctx.stroke(landPath);
  ctx.strokeStyle='#14151d';ctx.lineWidth=px(clamp(2.6*s,1.2*dpr,9));
  for(const n of nations){const g=G.get(n.id);if(g.provs.length)ctx.stroke(g.path);}
  if(opt.names){
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(const n of nations)for(const l of labelsFor(n,G.get(n.id))){
      const size=l.size*s;if(size<minText)continue;
      ctx.font=`600 ${size}px ${FONT}`;
      for(const pass of[0,1])for(const[c,lx,ly,a]of l.chars){
        const X=(lx-x)*s,Y=(ly-y)*s;if(X<-size||Y<-size||X>cw+size||Y>ch+size)continue;
        ctx.setTransform(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),X,Y);
        if(pass){ctx.fillStyle='#f6f4ee';ctx.fillText(c,0,0);}
        else if(size>7*dpr){ctx.strokeStyle='rgba(8,8,14,.6)';ctx.lineWidth=size*.11;ctx.strokeText(c,0,size*.03);}
      }
    }
  }
  ctx.setTransform(1,0,0,1,0,0);
}

function drawLegend(canvas,u){
  const list=nations.filter(n=>geoCache.get(n.id)?.len);
  const x=canvas.getContext('2d'),fs=15*u,row=24*u,pad=12*u,title=opt.title.trim();
  x.font=`600 ${fs}px ${FONT}`;
  const w=Math.max(120*u,...list.map(n=>x.measureText(n.name).width+row+pad*2),x.measureText(title).width*1.15+pad*2);
  const h=pad*2+(title?row*1.2:0)+Math.max(1,list.length)*row;
  canvas.width=Math.ceil(w);canvas.height=Math.ceil(h);
  x.fillStyle='rgba(16,19,30,.88)';x.fillRect(0,0,w,h);x.strokeStyle='#8d8672';x.lineWidth=1.5*u;x.strokeRect(u,u,w-2*u,h-2*u);
  x.textBaseline='middle';let y=pad;
  if(title){x.font=`600 ${fs*1.15}px ${FONT}`;x.fillStyle='#e6c57a';x.fillText(title,pad,y+row/2);y+=row*1.2;}
  x.font=`600 ${fs}px ${FONT}`;
  for(const n of list){x.fillStyle=n.color;x.fillRect(pad,y+row*.15,row*.68,row*.68);x.fillStyle='#f3f1ea';x.fillText(n.name,pad+row,y+row/2);y+=row;}
  return canvas;
}

