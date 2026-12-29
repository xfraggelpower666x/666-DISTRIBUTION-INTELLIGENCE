import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import {auditModel,safeRelative} from "./model.mjs";

// Medien dürfen weder aus dem Arbeitsordner entweichen noch über Symlinks gelesen werden.
export function resolveMedia(root,relative){
  if(!safeRelative(relative))throw new Error("Unsicherer relativer Medienpfad");
  const base=fs.realpathSync(root);
  let current=base;
  for(const segment of relative.split("/")){
    current=path.join(current,segment);
    if(fs.lstatSync(current).isSymbolicLink())throw new Error("Symbolische Links sind nicht erlaubt");
  }
  const real=fs.realpathSync(current),rel=path.relative(base,real);
  if(!rel||rel===".."||rel.startsWith(".."+path.sep)||path.isAbsolute(rel))throw new Error("Pfad außerhalb des Arbeitsordners");
  if(!fs.statSync(real).isFile())throw new Error("Keine reguläre Datei");
  return real;
}
export function hashFile(file){
  const fd=fs.openSync(file,"r"),hash=createHash("sha256"),block=Buffer.alloc(1024*1024);
  try{
    const before=fs.fstatSync(fd);
    if(!before.isFile())throw new Error("Keine reguläre Datei");
    let n,total=0;
    while((n=fs.readSync(fd,block,0,block.length,null))>0){hash.update(block.subarray(0,n));total+=n;}
    const after=fs.fstatSync(fd);
    if(total!==before.size||before.size!==after.size||before.mtimeMs!==after.mtimeMs||before.ctimeMs!==after.ctimeMs)throw new Error("Datei hat sich während des Readbacks verändert");
    return {sha256:hash.digest("hex"),size:total};
  }finally{fs.closeSync(fd);}
}
function header(file){
  const fd=fs.openSync(file,"r");
  try{const b=Buffer.alloc(65536);return b.subarray(0,fs.readSync(fd,b,0,b.length,0));}
  finally{fs.closeSync(fd);}
}
export function audioSignature(b,ext){
  if(ext===".wav")return b.length>=12&&b.toString("ascii",0,4)==="RIFF"&&b.toString("ascii",8,12)==="WAVE";
  if(ext===".flac")return b.length>=4&&b.toString("ascii",0,4)==="fLaC";
  if(ext===".mp3")return b.length>=3&&(b.toString("ascii",0,3)==="ID3"||
    (b[0]===255&&(b[1]&224)===224));
  return false;
}
export function coverDimensions(b,ext){
  if(ext===".png"){
    if(b.length<24||!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||b.toString("ascii",12,16)!=="IHDR")return null;
    return {width:b.readUInt32BE(16),height:b.readUInt32BE(20)};
  }
  if(![".jpg",".jpeg"].includes(ext)||b.length<4||b[0]!==255||b[1]!==216)return null;
  let p=2;
  while(p+3<b.length){
    if(b[p++]!==255)return null;
    while(p<b.length&&b[p]===255)p++;
    if(p>=b.length)return null;
    const m=b[p++];
    if(m===217||m===218)return null;
    if(m===1||(m>=208&&m<=215))continue;
    if(p+2>b.length)return null;
    const n=b.readUInt16BE(p);
    if(n<2||p+n>b.length)return null;
    if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(m)){
      if(n<7)return null;
      return {height:b.readUInt16BE(p+3),width:b.readUInt16BE(p+5)};
    }
    p+=n;
  }
  return null;
}
export function auditReleaseFile(file){
  const absolute=path.resolve(file),root=path.dirname(absolute);
  if(fs.lstatSync(absolute).isSymbolicLink())throw new Error("Manifest-Symlink nicht erlaubt");
  const bytes=fs.readFileSync(absolute),data=JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/,""));
  const result=auditModel(data),issues=[...result.issues],media=[],hashes=new Set();
  function inspect(relative,kind,field){
    try{
      const p=resolveMedia(root,relative),ext=path.extname(p).toLowerCase(),b=header(p);
      if(kind==="audio"&&!audioSignature(b,ext))throw new Error("Audio-Signatur passt nicht zur Dateiendung");
      if(kind==="cover"){
        const dim=coverDimensions(b,ext);
        if(!dim||dim.width!==dim.height||dim.width<1000)throw new Error("Quadratisches Artwork mit mindestens 1000 Pixeln erforderlich");
      }
      const identity=hashFile(p);
      if(kind==="audio"&&hashes.has(identity.sha256))issues.push({severity:"ERROR",code:"DUPLICATE_AUDIO_HASH",path:field,message:"Identische Audiodatei innerhalb des Releases"});
      if(kind==="audio")hashes.add(identity.sha256);
      media.push({path:relative,kind,...identity});
    }catch(error){issues.push({severity:"ERROR",code:"MEDIA_INVALID",path:field,message:error.message});}
  }
  if(typeof data?.cover==="string")inspect(data.cover,"cover","$.cover");
  if(Array.isArray(data?.tracks))data.tracks.forEach((t,i)=>{if(typeof t?.audio==="string")inspect(t.audio,"audio","$.tracks["+i+"].audio");});
  return {ok:issues.length===0,manifestSha256:createHash("sha256").update(bytes).digest("hex"),issues,media,scope:"LOCAL_HEADER_AND_HASH_ONLY"};
}
