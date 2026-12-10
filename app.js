const $=s=>document.querySelector(s);
let archiveEntries=[], sourceFile=null;
const toast=(msg)=>{const t=$("#toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)};
const fmt=n=>n<1024?n+" B":n<1048576?(n/1024).toFixed(1)+" KB":(n/1048576).toFixed(2)+" MB";
const u16=(v,o)=>v.getUint16(o,true),u32=(v,o)=>v.getUint32(o,true);
async function inflateRaw(bytes){
  if(typeof DecompressionStream==="undefined") throw new Error("Browserul nu poate decomprima acest format. Încearcă Safari actualizat sau extrage arhiva pe PC.");
  const ds=new DecompressionStream("deflate-raw");
  const stream=new Blob([bytes]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function parseZip(file){
  const buf=await file.arrayBuffer(), view=new DataView(buf), bytes=new Uint8Array(buf);
  let eocd=-1;
  for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65558);i--){if(u32(view,i)===0x06054b50){eocd=i;break;}}
  if(eocd<0) throw new Error("Arhiva ZIP nu a fost recunoscută sau folosește ZIP64, care nu este suportat aici.");
  const count=u16(view,eocd+10), cdOffset=u32(view,eocd+16);
  let p=cdOffset, out=[];
  for(let i=0;i<count;i++){
    if(u32(view,p)!==0x02014b50) throw new Error("Structură ZIP invalidă.");
    const method=u16(view,p+10), compSize=u32(view,p+20), size=u32(view,p+24), nameLen=u16(view,p+28), extraLen=u16(view,p+30), commentLen=u16(view,p+32), localOffset=u32(view,p+42);
    const name=new TextDecoder().decode(bytes.slice(p+46,p+46+nameLen));
    out.push({name,method,compSize,size,localOffset,isDir:name.endsWith("/")});
    p+=46+nameLen+extraLen+commentLen;
  }
  return {bytes,view,entries:out};
}
async function extractEntry(z,e){
  const v=z.view,b=z.bytes,o=e.localOffset;
  if(u32(v,o)!==0x04034b50) throw new Error("Antet de fișier invalid.");
  const nameLen=u16(v,o+26),extraLen=u16(v,o+28),start=o+30+nameLen+extraLen;
  const compressed=b.slice(start,start+e.compSize);
  if(e.method===0)return compressed;
  if(e.method===8)return await inflateRaw(compressed);
  throw new Error("Metodă de compresie nesuportată: "+e.method);
}
function downloadBlob(blob,name){
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.style.display="none";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function safeName(name){return name.split("/").filter(x=>x&&x!=="."&&x!=="..").join("_")||"file";}
function renderEntries(filter=""){
  const root=$("#entries");root.innerHTML="";
  const list=archiveEntries.filter(e=>e.name.toLowerCase().includes(filter.toLowerCase())&&!e.isDir);
  if(!list.length){root.innerHTML='<div class="empty">Nu există fișiere pentru această căutare.</div>';return;}
  for(const e of list.slice(0,500)){
    const row=document.createElement("div");row.className="entry";
    const icon=document.createElement("div");icon.className="file-icon";icon.textContent=(e.name.split(".").pop()||"FILE").slice(0,4).toUpperCase();
    const info=document.createElement("div");info.className="entry-info";
    const name=document.createElement("div");name.className="entry-name";name.textContent=e.name;
    const size=document.createElement("div");size.className="entry-size";size.textContent=fmt(e.size);
    info.append(name,size);
    const btn=document.createElement("button");btn.className="download";btn.textContent="Extrage";
    btn.addEventListener("click",async()=>{try{btn.textContent="...";const data=await extractEntry(window.currentZip,e);downloadBlob(new Blob([data]),safeName(e.name));btn.textContent="Extrage";toast("Fișier pregătit pentru salvare.");}catch(err){btn.textContent="Extrage";toast(err.message);}});
    row.append(icon,info,btn);root.append(row);
  }
  if(list.length>500){const note=document.createElement("div");note.className="empty";note.textContent="Sunt afișate primele 500 de fișiere. Folosește căutarea pentru restul.";root.append(note);}
}
async function readInfoPlist(z){
  const e=z.entries.find(x=>x.name.endsWith(".app/Info.plist")||x.name==="Info.plist");
  if(!e)return null;
  const data=await extractEntry(z,e),text=new TextDecoder().decode(data);
  if(!text.trimStart().startsWith("<?xml")&&!text.trimStart().startsWith("<plist"))return {binary:true};
  const doc=new DOMParser().parseFromString(text,"application/xml");
  const dict=doc.querySelector("plist > dict");if(!dict)return null;
  const result={},nodes=[...dict.children];
  for(let i=0;i<nodes.length-1;i+=2){const key=nodes[i].textContent,val=nodes[i+1];result[key]=val.textContent;}
  return {name:result.CFBundleDisplayName||result.CFBundleName||"Necunoscut",version:result.CFBundleShortVersionString||"Necunoscut",build:result.CFBundleVersion||"Necunoscut",id:result.CFBundleIdentifier||"Necunoscut",binary:false};
}
function showDetails(info){
  const d=$("#details");d.innerHTML="";
  if(!info){d.innerHTML='<div class="empty">Nu am găsit Info.plist în arhivă.</div>';return;}
  if(info.binary){d.innerHTML='<div class="empty">Info.plist este în format binar. Arhiva a fost citită, dar detaliile nu pot fi afișate de această versiune.</div>';return;}
  [["Nume",info.name],["Versiune",info.version],["Build",info.build],["Bundle ID",info.id]].forEach(([k,v])=>{const r=document.createElement("div");r.className="detail-row";const a=document.createElement("span"),b=document.createElement("strong");a.textContent=k;b.textContent=v;r.append(a,b);d.append(r);});
}
$("#fileInput").addEventListener("change",async ev=>{
  const file=ev.target.files[0];if(!file)return;
  sourceFile=file;$("#fileName").textContent=file.name;$("#appBadge").textContent="Se analizează";$("#details").innerHTML='<div class="empty">Se citește arhiva...</div>';$("#entries").innerHTML='<div class="empty">Se citește conținutul...</div>';
  try{
    const z=await parseZip(file);window.currentZip=z;archiveEntries=z.entries;
    $("#fileCount").textContent=z.entries.filter(x=>!x.isDir).length;$("#appBadge").textContent="Arhivă citită";
    $("#searchInput").disabled=false;$("#extractAll").disabled=false;renderEntries();
    showDetails(await readInfoPlist(z));toast("Arhiva a fost încărcată.");
  }catch(err){$("#appBadge").textContent="Eroare";$("#entries").innerHTML='<div class="empty"></div>';$("#entries .empty").textContent=err.message;toast(err.message);}
});
$("#searchInput").addEventListener("input",e=>renderEntries(e.target.value));
$("#extractAll").addEventListener("click",async()=>{
  if(!window.currentZip)return;
  const files=archiveEntries.filter(e=>!e.isDir);
  if(files.length>100){toast("Arhiva are multe fișiere. Extrage-le individual pentru a evita blocarea browserului.");return;}
  for(const e of files){try{const data=await extractEntry(window.currentZip,e);downloadBlob(new Blob([data]),safeName(e.name));}catch(err){toast(err.message);return;}}
  toast("Extracția a fost pornită. Browserul poate cere permisiunea pentru descărcări multiple.");
});
