'use strict';
const stage=$('#stage'),map=$('#map'),over=$('#over'),mctx=map.getContext('2d'),octx=over.getContext('2d');
let view={x:0,y:0,s:.25},shown=null,cw=1,ch=1,dpr=1,timer=0;
const snap=document.createElement('canvas');
function draw(){
  clearTimeout(timer);timer=0;
  render(mctx,map.width,map.height,{x:view.x,y:view.y,s:view.s*dpr},dpr);
  snap.width=map.width;snap.height=map.height;snap.getContext('2d').drawImage(map,0,0);
  shown={...view};overlay();legend();
}
const later=(ms=90)=>{clearTimeout(timer);timer=setTimeout(draw,ms);};
function preview(){
  if(!shown)return draw();
  const k=view.s/shown.s;
  mctx.setTransform(1,0,0,1,0,0);mctx.fillStyle='#202846';mctx.fillRect(0,0,map.width,map.height);
  mctx.drawImage(snap,(shown.x-view.x)*view.s*dpr,(shown.y-view.y)*view.s*dpr,snap.width*k,snap.height*k);
  overlay();later(140);
}
let hover=0,lasso=null;
function overlay(){
  octx.setTransform(1,0,0,1,0,0);octx.clearRect(0,0,over.width,over.height);
  const s=view.s*dpr;octx.setTransform(s,0,0,s,-view.x*s,-view.y*s);
  if(hover&&tool!=='pan'){
    const list=unit==='state'?stateProvs[D.ps[hover]-1]:[hover],set=new Set(list);
    const p=unit==='state'?regionPath(list,q=>set.has(q)):provPath(hover);
    octx.fillStyle='rgba(255,240,190,.2)';octx.fill(p,'evenodd');octx.strokeStyle='#ffe9a8';octx.lineWidth=1.6*dpr/s;octx.stroke(p);
  }
  if(lasso){octx.beginPath();lasso.forEach(([x,y],i)=>i?octx.lineTo(x,y):octx.moveTo(x,y));octx.closePath();octx.fillStyle='rgba(255,233,168,.15)';octx.fill();octx.strokeStyle='#ffe9a8';octx.lineWidth=2*dpr/s;octx.stroke();}
}
function resize(){
  const r=stage.getBoundingClientRect();cw=r.width;ch=r.height;dpr=Math.min(2,window.devicePixelRatio||1);
  for(const c of[map,over]){c.width=Math.max(1,cw*dpr);c.height=Math.max(1,ch*dpr);}
  draw();
}
function fitRect(x0,y0,x1,y1){view.s=clamp(Math.min(cw/(x1-x0),ch/(y1-y0)),.08,14);view.x=(x0+x1)/2-cw/view.s/2;view.y=(y0+y1)/2-ch/view.s/2;}
function zoomAt(f,sx=cw/2,sy=ch/2){
  const s=clamp(view.s*f,Math.min(.15,cw/W),14),mx_=view.x+sx/view.s,my_=view.y+sy/view.s;
  view={s,x:mx_-sx/s,y:my_-sy/s};preview();
}
function legend(){
  const el=$('#legend'),grip=$('#grip');
  el.style.display=grip.style.display=opt.legend?'block':'none';if(!opt.legend)return;
  drawLegend(el,opt.ls*dpr);el.style.width=el.width/dpr+'px';
  const w=el.width/dpr,h=el.height/dpr,x=clamp(opt.lx*cw,0,Math.max(0,cw-w)),y=clamp(opt.ly*ch,0,Math.max(0,ch-h));
  el.style.left=x+'px';el.style.top=y+'px';grip.style.left=x+w-9+'px';grip.style.top=y+h-9+'px';
}
for(const id of['legend','grip']){
  const el=$('#'+id);
  el.onpointerdown=e=>{
    e.stopPropagation();e.preventDefault();el.setPointerCapture(e.pointerId);
    const L=$('#legend'),x0=e.clientX,y0=e.clientY,lx=L.offsetLeft,ly=L.offsetTop,ls=opt.ls,w=L.offsetWidth;
    el.onpointermove=m=>{
      if(id==='grip')opt.ls=clamp(ls*(w+m.clientX-x0)/w,.5,4);else{opt.lx=(lx+m.clientX-x0)/cw;opt.ly=(ly+m.clientY-y0)/ch;}
      legend();
    };
    el.onpointerup=()=>{el.onpointermove=null;persist();};
  };
}

let stroke=null;
const snapshot=()=>({o:owner.slice(),n:nations.map(n=>({...n})),sel,nextId});
function begin(){stroke=stroke||snapshot();}
function commit(){
  if(!stroke)return;
  const b=stroke;stroke=null;
  if(b.o.some((v,i)=>v!==owner[i])||JSON.stringify(b.n)!==JSON.stringify(nations)){undoS.push(b);if(undoS.length>300)undoS.shift();redoS=[];persist();}
  refresh();
}
function restore(from,to){
  if(!from.length){say(from===undoS?'Nothing left to undo.':'Nothing to redo.');return;}
  to.push(snapshot());const b=from.pop();owner=b.o.slice();nations=b.n.map(n=>({...n}));sel=b.sel;nextId=b.nextId;persist();refresh();
  say(from===undoS?`Undone. ${from.length} earlier step${from.length===1?'':'s'} left (Ctrl+Z again to keep going back, Ctrl+Y to redo).`:`Redone. ${from.length} more to redo.`);
}
function setOwner(provs,id){
  const changed=provs.filter(p=>owner[p]!==id);if(!changed.length)return;
  for(const p of changed)owner[p]=id;
  const s=view.s*dpr;mctx.setTransform(s,0,0,s,-view.x*s,-view.y*s);
  mctx.fillStyle=id?mix(byId(id).color,'#1d1d20',.2):UNOWNED;
  for(const p of changed)mctx.fill(provPath(p),'evenodd');
}
function brush(p,erase,whole){
  if(!p)return;
  if(!erase&&!byId(sel)){addNation();list();}
  setOwner(whole||unit==='state'?stateProvs[D.ps[p]-1]:[p],erase?0:sel);
}
function refresh(){list();draw();$('#undo').disabled=!undoS.length;$('#redo').disabled=!redoS.length;}
function list(){
  const count=new Map();for(let p=1;p<=N;p++)if(owner[p])count.set(owner[p],(count.get(owner[p])||0)+1);
  const box=$('#nations');box.textContent='';
  if(!nations.length){const p=document.createElement('p');p.className='hint';p.textContent='Add a nation, or just click the map to start painting.';box.append(p);}
  for(const n of nations){
    const row=document.createElement('div');row.className='nation'+(n.id===sel?' sel':'');
    const col=Object.assign(document.createElement('input'),{type:'color',value:n.color,title:'Colour'});
    const name=Object.assign(document.createElement('input'),{type:'text',value:n.name,title:'Nation name'});
    const num=Object.assign(document.createElement('small'),{textContent:count.get(n.id)||0,title:'Provinces'});
    const go=Object.assign(document.createElement('button'),{textContent:'⌖',title:'Zoom to nation'});
    const rel=Object.assign(document.createElement('button'),{textContent:'↺',title:'Unclaim: turn all of this nation\u2019s land back into unclaimed land (keeps the nation)'});
    const del=Object.assign(document.createElement('button'),{textContent:'✕',title:'Delete nation'});
    const pick=()=>{sel=n.id;$$('.nation').forEach(r=>r.classList.toggle('sel',r===row));};
    row.onpointerdown=pick;name.onfocus=()=>{pick();begin();};
    name.oninput=()=>{n.name=name.value;later(350);};
    name.onchange=name.onblur=()=>commit();
    name.onkeydown=e=>{if(e.key==='Enter')name.blur();};
    col.oninput=()=>{begin();n.color=col.value;later(150);};col.onchange=()=>commit();
    go.onclick=()=>{const g=geo().get(n.id);if(!g.provs.length)return;fitRect(...extent(g.provs,true));draw();};
    rel.onclick=()=>{if(!count.get(n.id))return;begin();for(let p=1;p<=N;p++)if(owner[p]===n.id)owner[p]=0;commit();say(`${n.name} is unclaimed again. Ctrl+Z brings it back.`);};
    del.onclick=()=>{begin();for(let p=1;p<=N;p++)if(owner[p]===n.id)owner[p]=0;nations=nations.filter(m=>m!==n);if(sel===n.id)sel=nations[0]?.id||0;commit();};
    row.append(col,name,num,go,rel,del);box.append(row);
  }
}
function extent(provs,mainOnly){
  let ps=provs;
  if(mainOnly&&provs.length){const id=owner[provs[0]];const cs=components(provs,id);ps=cs[0].provs;}
  let r=[1e9,1e9,-1e9,-1e9];
  for(const p of ps){const b=bbox[p];r=[Math.min(r[0],b[0]),Math.min(r[1],b[1]),Math.max(r[2],b[2]),Math.max(r[3],b[3])];}
  const m=Math.max(r[2]-r[0],r[3]-r[1])*.08+10;return[r[0]-m,r[1]-m,r[2]+m,r[3]+m];
}

const ptrs=new Map();let mode=null,last=null,pinch=null,space=false,pending=null;
const at=e=>{const r=over.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top];};
const toMap=([sx,sy])=>[view.x+sx/view.s,view.y+sy/view.s];
function paintLine(a,b,erase,whole){
  const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/6));
  for(let i=1;i<=steps;i++){const[x,y]=toMap([a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps]);brush(hit(x,y),erase,whole);}
}
over.oncontextmenu=e=>e.preventDefault();
over.onpointerdown=e=>{
  e.preventDefault();document.activeElement?.blur();over.setPointerCapture(e.pointerId);
  const p=at(e);ptrs.set(e.pointerId,p);
  if(ptrs.size===2){
    clearTimeout(pending);pending=null;lasso=null;if(stroke){owner=stroke.o.slice();stroke=null;draw();}
    mode='pinch';const[a,b]=[...ptrs.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),c:[(a[0]+b[0])/2,(a[1]+b[1])/2]};return;
  }
  last=p;
  if(e.button===1||space||tool==='pan'){mode='pan';return;}
  const[x,y]=toMap(p),erase=e.button===2||tool==='erase',whole=e.shiftKey;
  if(tool==='pick'&&e.button===0){const id=owner[hit(x,y)];if(id){sel=id;list();setTool('paint');}mode=null;return;}
  if(tool==='lasso'&&e.button===0){mode='lasso';lasso=[[x,y]];return;}
  mode=erase?'erase':'paint';
  const start=()=>{pending=null;begin();brush(hit(x,y),erase,whole);later(500);};
  if(e.pointerType==='touch')pending=setTimeout(start,90);else start();
};
over.onpointermove=e=>{
  const p=at(e);
  if(ptrs.has(e.pointerId))ptrs.set(e.pointerId,p);
  if(mode==='pinch'&&ptrs.size===2){
    const[a,b]=[...ptrs.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),c=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    view.x-=(c[0]-pinch.c[0])/view.s;view.y-=(c[1]-pinch.c[1])/view.s;zoomAt(d/pinch.d||1,...c);pinch={d,c};return;
  }
  if(mode==='pan'){view.x-=(p[0]-last[0])/view.s;view.y-=(p[1]-last[1])/view.s;last=p;preview();return;}
  if(mode==='paint'||mode==='erase'){
    if(pending){if(Math.hypot(p[0]-last[0],p[1]-last[1])<6)return;clearTimeout(pending);pending=null;begin();}
    paintLine(last,p,mode==='erase',e.shiftKey);last=p;later(500);
  }else if(mode==='lasso'){lasso.push(toMap(p));}
  const[x,y]=toMap(p);hover=hit(x,y);
  const tip=$('#tip');tip.style.display=hover?'block':'none';
  if(hover){const n=byId(owner[hover]);tip.textContent=`${D.states[D.ps[hover]-1]} · province ${hover}${n?' · '+n.name:''}`;}
  overlay();
};
over.onpointerup=over.onpointercancel=e=>{
  if(pending){clearTimeout(pending);pending=null;if(e.type==='pointerup'){const[x,y]=toMap(at(e));begin();brush(hit(x,y),mode==='erase',false);}}
  ptrs.delete(e.pointerId);
  if(mode==='lasso'&&lasso){
    if(lasso.length>3){
      const path=new Path2D();lasso.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));path.closePath();
      const inPoly=allProv.filter(p=>{const b=bbox[p];return hitCtx.isPointInPath(path,(b[0]+b[2])/2,(b[1]+b[3])/2);});
      if(inPoly.length){begin();if(!byId(sel))addNation();setOwner(unit==='state'?[...new Set(inPoly.flatMap(p=>stateProvs[D.ps[p]-1]))]:inPoly,sel);}
    }
    lasso=null;overlay();
  }
  if(!ptrs.size){mode=null;commit();}
};
over.onpointerleave=()=>{hover=0;$('#tip').style.display='none';if(!ptrs.size)overlay();};
over.onwheel=e=>{e.preventDefault();zoomAt(Math.exp(-e.deltaY*(e.deltaMode?.05:.0016)),...at(e));};

function setTool(t){tool=t;$$('[data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===t));over.style.cursor=t==='pan'?'grab':'crosshair';overlay();}
$$('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
$$('[data-unit]').forEach(b=>b.onclick=()=>{unit=b.dataset.unit;$$('[data-unit]').forEach(x=>x.classList.toggle('on',x===b));overlay();});
$('#undo').onclick=()=>restore(undoS,redoS);$('#redo').onclick=()=>restore(redoS,undoS);
$('#zin').onclick=()=>zoomAt(1.6);$('#zout').onclick=()=>zoomAt(1/1.6);$('#fit').onclick=()=>{fitRect(0,0,W,H);draw();};
$('#add').onclick=()=>{begin();addNation();commit();const i=$('.nation.sel input[type=text]');i.focus();i.select();};
for(const c of PALETTE){const b=document.createElement('button');b.style.background=c;b.title=c;b.onclick=()=>{const n=byId(sel);if(!n)return;begin();n.color=c;commit();};$('#swatches').append(b);}
D.states.forEach(s=>$('#stl').append(new Option(s)));
const plain=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
$('#qpaint').onclick=()=>{
  const q=plain($('#q').value);if(!q)return;
  let i=D.states.findIndex(s=>plain(s)===q);if(i<0)i=D.states.findIndex(s=>plain(s).includes(q));
  if(i<0){say('No state by that name. Pick one from the suggestions.');return;}
  begin();if(!byId(sel))addNation();for(const p of stateProvs[i])owner[p]=sel;
  fitRect(...extent(stateProvs[i]));view.s=Math.min(view.s,3);view.x=(bbox[stateProvs[i][0]][0])-cw/view.s/2;view.y=(bbox[stateProvs[i][0]][1])-ch/view.s/2;
  say('Painted '+D.states[i]+'.');commit();
};
$('#q').onkeydown=e=>{if(e.key==='Enter')$('#qpaint').click();};
for(const id of['names','caps','slines','plines'])$('#'+id).onchange=e=>{opt[id]=e.target.checked;persist();draw();};
$('#lgon').onchange=e=>{opt.legend=e.target.checked;persist();legend();};
$('#lgtitle').oninput=e=>{opt.title=e.target.value;persist();legend();};
let armed=0;
$('#clear').onclick=e=>{
  if(!armed){e.target.textContent='Click again to clear';armed=setTimeout(()=>{armed=0;e.target.textContent='Clear all';},3000);return;}
  clearTimeout(armed);armed=0;e.target.textContent='Clear all';begin();owner.fill(0);nations=[];sel=0;commit();
};
$('#sample').onclick=()=>{
  begin();owner.fill(0);nations=[];
  for(const[name,color,states]of EX){const n=addNation(name,color);for(const s of states){const i=D.states.indexOf(s);if(i>=0)for(const p of stateProvs[i])owner[p]=n.id;}}
  fitRect(...extent(allProv.filter(p=>owner[p])));commit();
};
addEventListener('keydown',e=>{
  if($('#dlg').open)return;
  const typing=e.target.tagName==='INPUT'&&!/^(checkbox|color|file|button)$/.test(e.target.type)||e.target.tagName==='SELECT';
  if(typing){if(e.key==='Escape')e.target.blur();return;}
  const k=e.key.toLowerCase();
  if(e.ctrlKey||e.metaKey){if(k==='z'){e.preventDefault();e.shiftKey?restore(redoS,undoS):restore(undoS,redoS);}else if(k==='y'){e.preventDefault();restore(redoS,undoS);}return;}
  if(k===' '){space=true;e.preventDefault();}
  const t={b:'paint',e:'erase',l:'lasso',i:'pick',h:'pan'}[k];if(t)setTool(t);
});
addEventListener('keyup',e=>{if(e.key===' ')space=false;});

