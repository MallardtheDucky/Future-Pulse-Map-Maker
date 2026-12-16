'use strict';
function say(t){$('#msg').textContent=t;}
function project(){const o={};for(let p=1;p<=N;p++)if(owner[p])o[p]=owner[p];return{app:'province-map',v:1,map:'vic3',nations,owner:o,opt};}
function apply(d){
  if(d?.app!=='province-map'||!Array.isArray(d.nations))throw new Error('not a map project');
  if(d.map!=='vic3')throw new Error('old map');
  nations=d.nations.map(n=>({id:n.id|0,name:String(n.name),color:/^#[0-9a-f]{6}$/i.test(n.color)?n.color:'#888888'}));
  owner=new Uint16Array(N+1);for(const[p,id]of Object.entries(d.owner||{}))if(+p>0&&+p<=N&&byId(id))owner[+p]=id;
  nextId=1+Math.max(0,...nations.map(n=>n.id));sel=nations[0]?.id||0;
  for(const k in opt)if(typeof d.opt?.[k]===typeof opt[k])opt[k]=d.opt[k];
  for(const id of['names','caps','slines','plines'])$('#'+id).checked=opt[id];$('#lgon').checked=opt.legend;$('#lgtitle').value=opt.title;
}
const KEY='province-map-vic3-v1';
function persist(){try{localStorage.setItem(KEY,JSON.stringify(project()));}catch{}}
const downloads=window.claude?.use?window.claude.use('downloads'):null;
async function saveFile(filename,blob){
  if(downloads){
    const d=await downloads;
    if(!d)throw new Error('Downloads are not available in this view.');
    await d.save({filename,data:blob});return;
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
$('#save').onclick=async()=>{try{await saveFile('map-project.json',new Blob([JSON.stringify(project())],{type:'application/json'}));say('Project saved.');}catch(e){say('Could not save: '+(e.message||e.code||'declined'));}};
$('#open').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const d=JSON.parse(await f.text());begin();apply(d);commit();say('Project loaded.');}catch(err){stroke=null;say(err.message==='old map'?'That project was made on the old map, so it cannot be loaded here.':'That file is not a saved map project.');}
};

function exportCanvas(width){
  let r;const area=$('#area').value;
  if(area==='world')r=[0,0,W,H];
  else if(area==='nations'){const ps=allProv.filter(p=>owner[p]);r=ps.length?extent(ps):[0,0,W,H];}
  else r=[view.x,view.y,view.x+cw/view.s,view.y+ch/view.s];
  let w=width,s=w/(r[2]-r[0]),h=Math.round((r[3]-r[1])*s);
  const max=36e6;if(w*h>max){const f=Math.sqrt(max/(w*h));w=Math.floor(w*f);h=Math.floor(h*f);s*=f;}
  if(h>8000){const f=8000/h;w=Math.floor(w*f);h=8000;s*=f;}
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
  render(x,w,h,{x:r[0],y:r[1],s},clamp(w/2800,1,2),1.5);
  if(opt.legend){
    const u=opt.ls*(area==='view'?w/cw:w/1300),L=drawLegend(document.createElement('canvas'),u);
    x.drawImage(L,clamp(opt.lx*w,0,Math.max(0,w-L.width)),clamp(opt.ly*h,0,Math.max(0,h-L.height)));
  }
  return c;
}
function showPreview(){$('#dmsg').textContent='';$('#prev').src=exportCanvas(1400).toDataURL('image/png');}
$('#export').onclick=()=>{$('#dlg').showModal();showPreview();};
$('#area').onchange=showPreview;$('#close').onclick=()=>$('#dlg').close();
$('#go').onclick=()=>{
  const b=$('#go');b.disabled=true;$('#dmsg').textContent='Drawing…';
  setTimeout(()=>{
    let c;try{c=exportCanvas(+$('#size').value);}catch{$('#dmsg').textContent='That size is too large for this device. Choose a smaller width.';b.disabled=false;return;}
    c.toBlob(async blob=>{
      try{
        if(!blob)throw new Error('That size is too large for this device. Choose a smaller width.');
        await saveFile('my-map.png',blob);$('#dmsg').textContent=`Saved my-map.png (${c.width} × ${c.height}).`;
      }catch(e){$('#dmsg').textContent='Not saved: '+(e.message||e.code||'declined')+' You can also right-click or long-press the preview to save it (lower resolution).';}
      b.disabled=false;
    },'image/png');
  },30);
};

(async()=>{
  try{await Promise.all([document.fonts.load('600 40px MapSaira','AZ'),document.fonts.load('600 40px MapSaira','ŁŠ')]);}catch{}
  try{const d=localStorage.getItem(KEY);if(d)apply(JSON.parse(d));}catch{}
  const r=stage.getBoundingClientRect();cw=r.width;ch=r.height;fitRect(0,0,W,H);
  new ResizeObserver(resize).observe(stage);
  resize();refresh();$('#load').remove();
})();
