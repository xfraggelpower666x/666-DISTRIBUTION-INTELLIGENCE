// Eigene, offline Semantik des beobachteten Formulars; keine DOM-Selektoren oder Provider-API.
import {auditModel} from "./model.mjs";
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const text=v=>typeof v==="string"&&v.trim().length>0;
const sha=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
const bool=v=>typeof v==="boolean";
const money=v=>Number.isSafeInteger(v)&&v>=0;
export const STORES=Object.freeze(["Spotify","Apple Music","iTunes","Instagram & Facebook","TikTok & other ByteDance stores","YouTube Music","Amazon","Pandora","Deezer","Tidal","iHeartRadio","Qobuz","Saavn","Boomplay","Anghami","NetEase","Tencent","MassiveMusic","Claro Música","Joox","Kuack Media","Adaptr","Flo","MediaNet","Snapchat","Roblox (Beta)"]);
export const PAID_EXTRAS=Object.freeze(["legacy","discovery","storeMaximizer","beatport","distroVid","loudnessNormalization","socialMedia"]);
export const AI_PARTS=Object.freeze(["lyrics","music","entireAudio","aiPersona"]);
export const ACKNOWLEDGMENTS=Object.freeze(["youtubeMusic","capitalization","noArtificialPromotion","snapchatRights","distributionRights","artistNameRights","distributionAgreement"]);
const profilePlatforms=["Spotify","Apple Music","YouTube Music","Instagram","Facebook"];
const rootKeys=["schemaVersion","releaseId","releaseSha256","stores","trackCount","previouslyReleased","originalReleaseDate","artistMappings","language","primaryGenre","primarySubgenre","secondaryGenre","secondarySubgenre","albumPriceCents","currency","artworkAiGenerated","paidExtras","observedTotalCents","acknowledgments","tracks"];
const trackKeys=["index","title","audio","featuredArtists","versionType","versionTitle","isrc","dolbyAtmos","atmosAudio","originalSong","songwriterRoles","explicit","instrumental","aiGenerated","aiParts","aiPersona","previewMode","previewSeconds","priceCents","performerRoles","producerRoles"];
const isoDate=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const uniqueList=(v,allowed)=>Array.isArray(v)&&new Set(v).size===v.length&&v.every(x=>allowed.includes(x));
const names=v=>Array.isArray(v)&&v.every(text);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function createFormDraft(release,releaseSha256){
  if(!object(release)||!sha(releaseSha256)||!text(release.releaseId)||!Array.isArray(release.tracks)||!release.tracks.length||release.tracks.some(t=>!object(t)))throw Error("Release-Manifest mit SHA-256 und Tracks erforderlich");
  return {schemaVersion:1,releaseId:release.releaseId,releaseSha256,stores:[...STORES],trackCount:release.tracks.length,previouslyReleased:null,originalReleaseDate:null,artistMappings:Object.fromEntries(profilePlatforms.map(p=>[p,null])),language:"English",primaryGenre:release.genre??null,primarySubgenre:null,secondaryGenre:null,secondarySubgenre:null,albumPriceCents:599,currency:"USD",artworkAiGenerated:null,paidExtras:[],observedTotalCents:null,acknowledgments:Object.fromEntries(ACKNOWLEDGMENTS.map(k=>[k,null])),tracks:release.tracks.map((t,i)=>({index:i+1,title:t.title??null,audio:t.audio??null,featuredArtists:[],versionType:null,versionTitle:null,isrc:null,dolbyAtmos:null,atmosAudio:null,originalSong:null,songwriterRoles:Array.isArray(t.songwriters)?t.songwriters.map(name=>({name,role:null})):[],explicit:t.explicit??null,instrumental:t.instrumental??null,aiGenerated:t.aiGenerated??null,aiParts:[],aiPersona:null,previewMode:null,previewSeconds:null,priceCents:69,performerRoles:Array.isArray(t.performers)?t.performers.map(name=>({name,role:null})):[],producerRoles:Array.isArray(t.producers)?t.producers.map(name=>({name,role:null})):[]}))};
}
export function auditForm(release,form,releaseSha256){
  const issues=[],fail=(code,path,message)=>issues.push({severity:"ERROR",code,path,message});
  const required=(v,p)=>{if(!text(v))fail("FORM_REQUIRED",p,"Expliziter Text erforderlich");};
  const flag=(v,p)=>{if(!bool(v))fail("DECLARATION_PENDING",p,"Explizite Entscheidung erforderlich");};
  const known=(obj,keys,p)=>{for(const k of Object.keys(obj))if(!keys.includes(k))fail("UNKNOWN_FIELD",p+"."+k,"Nicht unterstütztes Feld");};
  const enumValue=(v,options,p)=>{if(!options.includes(v))fail("FORM_ENUM",p,"Ungültige oder fehlende Auswahl");};
  const cost=(v,p)=>{if(!money(v))fail("PRICE_INVALID",p,"Nichtnegative Ganzzahl in Cent erforderlich");};
  const base=auditModel(release);for(const i of base.issues)issues.push({...i,path:"release"+i.path.slice(1)});
  if(!object(form)){fail("FORM_SCHEMA","$","Formularobjekt erforderlich");return {ok:false,issues,scope:"OFFLINE_MANUAL_PREFLIGHT"};}
  known(form,rootKeys,"$");
  const stores=Array.isArray(form.stores)?form.stores:[];
  if(form.schemaVersion!==1)fail("FORM_VERSION","$.schemaVersion","Nur Formularschema 1 unterstützt");
  if(!sha(releaseSha256)||form.releaseSha256!==releaseSha256||form.releaseId!==release?.releaseId)fail("RELEASE_BINDING","$.releaseSha256","Release-ID bzw. Hash stimmen nicht überein");
  if(!uniqueList(form.stores,STORES)||form.stores.length===0)fail("STORES","$.stores","Mindestens ein beobachteter Dienst, ohne Duplikate");
  flag(form.previouslyReleased,"$.previouslyReleased");
  if(form.previouslyReleased===true&&!isoDate(form.originalReleaseDate))fail("ORIGINAL_DATE","$.originalReleaseDate","Ursprüngliches Datum erforderlich");
  if(form.previouslyReleased===false&&form.originalReleaseDate!==null)fail("ORIGINAL_DATE","$.originalReleaseDate","Muss bei unveröffentlichtem Release null sein");
  if(!object(form.artistMappings))fail("ARTIST_MAPPING","$.artistMappings","Manuelle Zuordnungen erforderlich");
  else {known(form.artistMappings,profilePlatforms,"$.artistMappings");for(const p of profilePlatforms){
    const active=p==="Instagram"||p==="Facebook"?stores.includes("Instagram & Facebook"):stores.includes(p);
    if(active)enumValue(form.artistMappings[p],["EXISTING_CONFIRMED","NEW_CONFIRMED"],"$.artistMappings."+p);
  }}
  required(form.language,"$.language");required(form.primaryGenre,"$.primaryGenre");
  if(form.primaryGenre!==release?.genre)fail("GENRE_BINDING","$.primaryGenre","Primärgenre stimmt nicht mit Release überein");
  if(form.primaryGenre==="Electronic")required(form.primarySubgenre,"$.primarySubgenre");
  if(form.secondaryGenre!==null){required(form.secondaryGenre,"$.secondaryGenre");if(form.secondaryGenre==="Electronic")required(form.secondarySubgenre,"$.secondarySubgenre");}
  else if(form.secondarySubgenre!==null)fail("GENRE_CONFLICT","$.secondarySubgenre","Subgenre ohne Sekundärgenre");
  if(form.currency!=="USD")fail("CURRENCY","$.currency","Beobachtetes Preisfeld in USD");
  cost(form.albumPriceCents,"$.albumPriceCents");flag(form.artworkAiGenerated,"$.artworkAiGenerated");
  if(!Array.isArray(form.paidExtras)||form.paidExtras.length!==0)fail("COST_BLOCKED","$.paidExtras","Alle kostenpflichtigen Extras bleiben aus");
  if(form.observedTotalCents!==0)fail("COST_UNVERIFIED","$.observedTotalCents","Manuell beobachteter Gesamtbetrag muss 0 Cent sein");
  if(!object(form.acknowledgments))fail("ACK_PENDING","$.acknowledgments","Manuelle Bestätigungen erforderlich");
  else {known(form.acknowledgments,ACKNOWLEDGMENTS,"$.acknowledgments");for(const k of ACKNOWLEDGMENTS){
    if(k==="youtubeMusic"&&!stores.includes("YouTube Music"))continue;
    if(k==="snapchatRights"&&!stores.includes("Snapchat"))continue;
    if(form.acknowledgments[k]!==true)fail("ACK_PENDING","$.acknowledgments."+k,"Nur manuell bestätigen; keine automatische Zustimmung");
  }}
  if(!Array.isArray(form.tracks)||form.trackCount!==release?.tracks?.length||form.tracks.length!==release?.tracks?.length){fail("TRACK_COUNT","$.tracks","Trackanzahl muss exakt dem Release entsprechen");return {ok:false,issues,scope:"OFFLINE_MANUAL_PREFLIGHT"};}
  let total=0;const isrcs=new Set();
  for(let i=0;i<form.tracks.length;i++){
    const t=form.tracks[i],r=release.tracks[i],p="$.tracks["+i+"]";
    if(!object(t)||!object(r)){fail("TRACK_OBJECT",p,"Trackobjekt erforderlich");continue;}known(t,trackKeys,p);
    if(t.index!==i+1||t.title!==r.title||t.audio!==r.audio)fail("TRACK_BINDING",p,"Reihenfolge, Titel und Audio müssen exakt zum Release passen");
    if(!names(t.featuredArtists))fail("FEATURED_ARTISTS",p+".featuredArtists","Namensliste erforderlich");
    enumValue(t.versionType,["NORMAL","RADIO_EDIT","OTHER"],p+".versionType");
    if(t.versionType==="OTHER")required(t.versionTitle,p+".versionTitle");else if(t.versionTitle!==null)fail("VERSION_CONFLICT",p+".versionTitle","Versionstitel nur bei OTHER");
    if(t.isrc!==null){if(typeof t.isrc!=="string"||!/^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$/.test(t.isrc)||isrcs.has(t.isrc))fail("ISRC",p+".isrc","Ungültiger oder doppelter ISRC");else isrcs.add(t.isrc);}
    flag(t.dolbyAtmos,p+".dolbyAtmos");
    if(t.dolbyAtmos===true)fail("ATMOS_UNSUPPORTED",p+".dolbyAtmos","Separater Atmos-Mix nicht durch diesen Offline-Auditor verifiziert");
    if(t.atmosAudio!==null)fail("ATMOS_UNSUPPORTED",p+".atmosAudio","Atmos-Audio im aktuellen Modul nicht unterstützt");
    flag(t.originalSong,p+".originalSong");if(t.originalSong===false)fail("COVER_LICENSE_PENDING",p+".originalSong","Coversong-Lizenz separat klären; kein automatischer Kauf");
    for(const k of ["explicit","instrumental","aiGenerated"]){flag(t[k],p+"."+k);if(t[k]!==r[k])fail("TRACK_DECLARATION_BINDING",p+"."+k,"Deklaration weicht vom Release ab");}
    if(t.instrumental===true&&t.explicit===true)fail("LYRICS_CONFLICT",p,"Instrumental und explizite Lyrics widersprechen sich");
    const parts=Array.isArray(t.aiParts)?t.aiParts:[];
    if(!uniqueList(t.aiParts,AI_PARTS))fail("AI_PARTS",p+".aiParts","Unbekannte oder doppelte KI-Kategorie");
    if(t.aiGenerated===true&&(!Array.isArray(t.aiParts)||!t.aiParts.length))fail("AI_DETAIL_PENDING",p+".aiParts","KI-Bestandteile trackweise angeben");
    if(t.aiGenerated===false&&(parts.length||t.aiPersona!==null))fail("AI_CONFLICT",p+".aiParts","Keine KI-Kategorien bei Nein");
    if(t.instrumental===true&&parts.includes("lyrics"))fail("AI_LYRICS_CONFLICT",p+".aiParts","Instrumental ohne Lyrics");
    if(parts.includes("aiPersona"))required(t.aiPersona,p+".aiPersona");else if(t.aiPersona!==null)fail("AI_PERSONA_CONFLICT",p+".aiPersona","Persona nur bei entsprechender KI-Kategorie");
    for(const [key,baseKey] of [["songwriterRoles","songwriters"],["performerRoles","performers"],["producerRoles","producers"]]){
      const list=t[key];if(!Array.isArray(list)||!list.length||list.some(c=>!object(c)||!text(c.name)||!text(c.role)||Object.keys(c).some(k=>!["name","role"].includes(k)))||!eq(list.filter(object).map(c=>c.name),r[baseKey]))fail("CREDIT_BINDING",p+"."+key,"Namen müssen zum Release passen; Rollen explizit pro Track angeben");
    }
    enumValue(t.previewMode,["STORE","CUSTOM"],p+".previewMode");
    if(t.previewMode==="CUSTOM"&&(!Number.isSafeInteger(t.previewSeconds)||t.previewSeconds<0))fail("PREVIEW",p+".previewSeconds","Nichtnegative Startsekunde erforderlich");
    if(t.previewMode==="STORE"&&t.previewSeconds!==null)fail("PREVIEW",p+".previewSeconds","Keine Startsekunde bei Store-Auswahl");
    cost(t.priceCents,p+".priceCents");if(money(t.priceCents))total+=t.priceCents;
  }
  if(money(form.albumPriceCents)&&form.albumPriceCents>total)fail("ALBUM_PRICE", "$.albumPriceCents","Albumpreis darf Summe der Trackpreise nicht überschreiten");
  return {ok:issues.length===0,issues,scope:"OFFLINE_MANUAL_PREFLIGHT",trackCount:form.tracks.length,trackPriceTotalCents:total,providerAccess:false,publicationAuthorized:false};
}
export function planFormRepair(form){
  const changes=[];if(!object(form))return {changes,candidate:form};
  const candidate=JSON.parse(JSON.stringify(form));
  // Ausschließlich beschreibende Texte; keine Bindungen, Credits, Deklarationen oder Kosten ändern.
  function trim(obj,key,p){if(typeof obj[key]==="string"&&obj[key]!==obj[key].trim()){changes.push({path:p+"."+key,before:obj[key],after:obj[key].trim(),reason:"TRIM_WHITESPACE"});obj[key]=obj[key].trim();}}
  for(const key of ["language","primarySubgenre","secondaryGenre","secondarySubgenre"])trim(candidate,key,"$");
  if(Array.isArray(candidate.tracks))candidate.tracks.forEach((t,i)=>{if(object(t))trim(t,"versionTitle","$.tracks["+i+"]");});
  return {changes,candidate};
}
