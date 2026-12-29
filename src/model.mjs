// Reine semantische Prüfung; keine I/O- oder Provider-Seiteneffekte.
const object = v => v !== null && typeof v === "object" && !Array.isArray(v);
const present = v => typeof v === "string" && v.trim().length > 0;
const canonical = v => v.trim().normalize("NFC").toLocaleLowerCase("en-US");
const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
const rootKeys = ["schemaVersion","releaseId","title","artist","label","genre","releaseDate","distributionMode","paidExtras","rightsConfirmed","cover","tracks"];
const trackKeys = ["title","audio","explicit","instrumental","aiGenerated","songwriters","performers","producers"];
export const SYSTEM_ID = "666-DISTRIBUTION-INTELLIGENCE";
export const VERSION = "0.1.0-candidate";

export function safeRelative(p) {
  return typeof p === "string" && p.length > 0 && !p.includes("\\") && !p.includes(":") &&
    !/[\u0000-\u001f<>|"*?]/.test(p) && p.split("/").every(x => x && x !== "." && x !== ".." &&
      !/[. ]$/.test(x) && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(x));
}
function validDate(v) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v+"T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === v;
}
export function auditModel(data) {
  const issues=[];
  const fail=(code,path,message)=>issues.push({severity:"ERROR",code,path,message});
  const text=(obj,key,path)=>{if(!present(obj[key])) fail("REQUIRED",path+"."+key,"Nichtleerer Text erforderlich");};
  const known=(obj,keys,path)=>Object.keys(obj).filter(k=>!keys.includes(k)).forEach(k=>fail("UNKNOWN_FIELD",path+"."+k,"Nicht unterstütztes Feld"));
  const file=(v,p,ext)=>{if(!safeRelative(v)||!ext.test(v)) fail("MEDIA_PATH",p,"Sicherer relativer Medienpfad und unterstützte Endung erforderlich");};
  const credits=(v,p)=>{if(!Array.isArray(v)||!v.length||v.some(x=>!present(x))) fail("CREDITS",p,"Mindestens ein nichtleerer Credit erforderlich");};
  if(!object(data)){fail("SCHEMA","$","Objekt erforderlich"); return {ok:false,issues};}
  known(data,rootKeys,"$");
  if(data.schemaVersion!==1) fail("SCHEMA_VERSION","$.schemaVersion","Nur Version 1 unterstützt");
  for(const key of ["releaseId","title","artist","label","genre"]) text(data,key,"$");
  if(present(data.releaseId)&&!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(data.releaseId)) fail("RELEASE_ID","$.releaseId","Ungültige Release-ID");
  if(data.releaseDate!==null && data.releaseDate!==undefined && !validDate(data.releaseDate)) fail("RELEASE_DATE","$.releaseDate","ISO-Kalenderdatum oder null erforderlich");
  if(data.distributionMode!=="MANUAL") fail("LIVE_BLOCKED","$.distributionMode","Nur MANUAL erlaubt");
  if(!Array.isArray(data.paidExtras)||data.paidExtras.length!==0) fail("COST_BLOCKED","$.paidExtras","Kostenpflichtige Extras müssen explizit leer sein");
  if(data.rightsConfirmed!==true) fail("RIGHTS_PENDING","$.rightsConfirmed","Rechtebestätigung fehlt; nur Nutzer darf sie setzen");
  file(data.cover,"$.cover",/\.(jpe?g|png)$/i);
  if(!Array.isArray(data.tracks)||!data.tracks.length){fail("TRACKS","$.tracks","Mindestens ein Track erforderlich");return {ok:false,issues};}
  const seenPaths=new Set(),seenTitles=new Set();
  for(let i=0;i<data.tracks.length;i++){
    const t=data.tracks[i], p="$.tracks["+i+"]";
    if(!object(t)){fail("TRACK_OBJECT",p,"Track-Objekt erforderlich");continue;}
    known(t,trackKeys,p);text(t,"title",p);file(t.audio,p+".audio",/\.(wav|flac|mp3)$/i);
    for(const k of ["explicit","instrumental","aiGenerated"]) if(typeof t[k]!=="boolean")fail("DECLARATION",p+"."+k,"Expliziter Boolean erforderlich");
    for(const k of ["songwriters","performers","producers"])credits(t[k],p+"."+k);
    if(present(t.title)){const k=canonical(t.title);if(seenTitles.has(k))fail("DUPLICATE_TITLE",p+".title","Tracktitel innerhalb des Releases doppelt");seenTitles.add(k);}
    if(present(t.audio)){const k=canonical(t.audio);if(seenPaths.has(k))fail("DUPLICATE_PATH",p+".audio","Audiodatei mehrfach verwendet");seenPaths.add(k);}
  }
  return {ok:issues.length===0,issues};
}

export function planRepair(data) {
  const changes=[];
  if(!object(data)) return {changes,candidate:data};
  // Nur bekannte beschreibende Texte kürzen; keine Pfade, Rechte, Kosten oder Deklarationen mutieren.
  const candidate=JSON.parse(JSON.stringify(data));
  function trim(obj,key,path){
    if(own(obj,key)&&typeof obj[key]==="string"&&obj[key]!==obj[key].trim()){
      changes.push({path,before:obj[key],after:obj[key].trim(),reason:"TRIM_WHITESPACE"});
      obj[key]=obj[key].trim();
    }
  }
  for(const k of ["title","artist","label","genre"])trim(candidate,k,"$."+k);
  if(Array.isArray(candidate.tracks))for(let i=0;i<candidate.tracks.length;i++){
    const t=candidate.tracks[i];if(!object(t))continue;
    trim(t,"title","$.tracks["+i+"].title");
    for(const k of ["songwriters","performers","producers"])if(Array.isArray(t[k]))for(let j=0;j<t[k].length;j++)trim(t[k],String(j),"$.tracks["+i+"]."+k+"["+j+"]");
  }
  return {changes,candidate};
}
