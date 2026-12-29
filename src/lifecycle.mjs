import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createHash,randomUUID} from "node:crypto";
import {spawnSync} from "node:child_process";
import {safeRelative,SYSTEM_ID,VERSION,planRepair} from "./model.mjs";
import {resolveMedia} from "./media.mjs";
import {makeStoredZip} from "./zip.mjs";

export const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
export const sha256=b=>createHash("sha256").update(b).digest("hex");
const json=o=>Buffer.from(JSON.stringify(o,null,2)+"\n","utf8");
const idPattern=/^freeze-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const receiptName="FREEZE.json";
function error(message){throw new Error(message);}
function readJson(file){return JSON.parse(fs.readFileSync(file,"utf8"));}
function validId(id){if(!idPattern.test(id))error("Ungültige Freeze-ID");return id;}
function dir(root,...segments){
  let p=root;
  for(const s of segments){
    p=path.join(p,s);
    try{fs.mkdirSync(p);}catch(e){if(e.code!=="EEXIST")throw e;}
    const stat=fs.lstatSync(p);if(stat.isSymbolicLink()||!stat.isDirectory())error("Unsicherer Zustandsordner");
  }
  return p;
}
function existingDir(root,...segments){
  let p=root;for(const s of segments){p=path.join(p,s);const st=fs.lstatSync(p);if(st.isSymbolicLink()||!st.isDirectory())error("Unsicherer Zustandsordner");}return p;
}
function readLocal(root,rel){return fs.readFileSync(resolveMedia(root,rel));}
function writeNew(root,rel,bytes){
  if(!safeRelative(rel))error("Unsicherer Dateipfad");
  const items=rel.split("/"),name=items.pop(),parent=dir(root,...items);
  fs.writeFileSync(path.join(parent,name),bytes,{flag:"wx",mode:0o600});
}
function listFiles(root,rel=""){
  const out=[];
  for(const e of fs.readdirSync(path.join(root,rel),{withFileTypes:true})){
    const p=rel?rel+"/"+e.name:e.name;
    if(e.isSymbolicLink())error("Symlink in Systemkopie");
    if(e.isDirectory())out.push(...listFiles(root,p));else if(e.isFile())out.push(p);else error("Unzulässiger Dateityp");
  }return out.sort();
}
export function collectSystem(root=ROOT){
  const sys=JSON.parse(readLocal(root,"SYSTEM.json").toString("utf8"));
  if(sys.systemId!==SYSTEM_ID||![VERSION,"0.1.0-candidate"].includes(sys.version)||sys.liveProvider!==false||sys.dependencies!=="NONE")error("Systemvertrag ungültig");
  if(!Array.isArray(sys.systemFiles)||new Set(sys.systemFiles).size!==sys.systemFiles.length||!sys.systemFiles.includes("SYSTEM.json"))error("Systeminventar ungültig");
  return sys.systemFiles.map(name=>({name,data:readLocal(root,name)})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
}
function records(entries){return entries.map(e=>({path:e.name,bytes:e.data.length,sha256:sha256(e.data)}));}
function sameRecords(a,b){return JSON.stringify(a)===JSON.stringify(b);}
export function createSnapshot(parent,id,entries,testEvidence){
  validId(id);
  if(!testEvidence||testEvidence.exitCode!==0)error("Freeze ohne erfolgreichen Testnachweis verboten");
  const target=path.join(parent,id);
  fs.mkdirSync(target); // Existenz blockiert; kein Überschreiben.
  const manifest={systemId:SYSTEM_ID,version:VERSION,freezeId:id,createdAt:new Date().toISOString(),status:"LOCAL_TESTED_FREEZE",test:testEvidence,files:records(entries)};
  for(const e of entries)writeNew(target,"system/"+e.name,e.data);
  // Manifest zuletzt: unvollständiges Verzeichnis gilt nicht als Freeze.
  writeNew(target,receiptName,json(manifest));
  verifySnapshot(target);
  return {freezeId:id,manifest};
}
export function verifySnapshot(target){
  if(fs.lstatSync(target).isSymbolicLink())error("Snapshot-Symlink");
  const receipt=readLocal(target,receiptName),manifest=JSON.parse(receipt.toString("utf8"));
  if(manifest.systemId!==SYSTEM_ID||![VERSION,"0.1.0-candidate"].includes(manifest.version)||manifest.status!=="LOCAL_TESTED_FREEZE"||manifest.test?.exitCode!==0||!Array.isArray(manifest.files))error("Ungültiger Freeze-Beleg");
  validId(manifest.freezeId);
  const expected=[receiptName,...manifest.files.map(e=>"system/"+e.path)].sort();
  if(!sameRecords(listFiles(target),expected))error("Systeminventar stimmt nicht überein");
  const entries=manifest.files.map(e=>{
    const data=readLocal(target,"system/"+e.path);
    if(data.length!==e.bytes||sha256(data)!==e.sha256)error("Integritätsfehler: "+e.path);
    return {name:"system/"+e.path,data};
  });
  return {manifest,entries:[{name:receiptName,data:receipt},...entries],receiptSha256:sha256(receipt)};
}
export function freezeSystem(root=ROOT){
  const before=collectSystem(root);
  // Nur die fest versionierte eigene Testsuite starten, niemals fremde ZIP-Builds.
  const run=spawnSync(process.execPath,["--test","tests/system.test.mjs","tests/form.test.mjs"],{cwd:root,encoding:"utf8",timeout:120000,maxBuffer:4*1024*1024});
  if(run.error||run.status!==0)error("Regression fehlgeschlagen: "+(run.error?.message||run.stderr||run.stdout||String(run.status)));
  const after=collectSystem(root);
  if(!sameRecords(records(before),records(after)))error("Quellen während Regression verändert; Freeze gestoppt");
  const id="freeze-"+randomUUID();
  return createSnapshot(dir(root,"state","freezes"),id,after,{exitCode:run.status,stdoutSha256:sha256(run.stdout||""),stderrSha256:sha256(run.stderr||""),command:"node --test tests/system.test.mjs tests/form.test.mjs"});
}
function readFreeze(root,id){return verifySnapshot(existingDir(root,"state","freezes",validId(id)));}
export function backupSystem(id,root=ROOT){
  const freeze=readFreeze(root,id),base=dir(root,"state","backups"),target=path.join(base,id);
  fs.mkdirSync(target);
  for(const e of freeze.entries)writeNew(target,"snapshot/"+e.name,e.data);
  const copy=verifySnapshot(path.join(target,"snapshot"));
  if(copy.receiptSha256!==freeze.receiptSha256)error("Backup-Manifest-Konflikt");
  const zip=makeStoredZip(copy.entries),filename="666-DISTRIBUTION-INTELLIGENCE-"+id+".zip";
  writeNew(target,filename,zip);
  const witness={freezeId:id,receiptSha256:freeze.receiptSha256,filename,zipSha256:sha256(zip),bytes:zip.length};
  writeNew(target,"BACKUP.json",json(witness)); // Pointer/Receipt zuletzt.
  const checked=verifyBackup(target,freeze);
  return {freezeId:id,zip:path.join(target,filename),sha256:checked.zipSha256,bytes:checked.bytes};
}
function verifyBackup(target,freeze){
  const witness=JSON.parse(readLocal(target,"BACKUP.json").toString("utf8"));
  const copy=verifySnapshot(path.join(target,"snapshot"));
  if(copy.receiptSha256!==freeze.receiptSha256||witness.receiptSha256!==freeze.receiptSha256||witness.freezeId!==freeze.manifest.freezeId)error("Backup stimmt nicht mit Freeze überein");
  const expectedName="666-DISTRIBUTION-INTELLIGENCE-"+freeze.manifest.freezeId+".zip";
  if(witness.filename!==expectedName)error("ZIP-Name stimmt nicht überein");
  const expected=["BACKUP.json",expectedName,...copy.entries.map(e=>"snapshot/"+e.name)].sort();
  if(!sameRecords(listFiles(target),expected))error("Backup-Inventar stimmt nicht überein");
  const bytes=readLocal(target,expectedName);
  if(bytes.length!==witness.bytes||sha256(bytes)!==witness.zipSha256||!bytes.equals(makeStoredZip(copy.entries)))error("ZIP-Integritätsfehler");
  return witness;
}
export function verifySystem(id,root=ROOT){
  const freeze=readFreeze(root,id);
  const candidate=path.join(root,"state","backups",validId(id));
  if(!fs.existsSync(candidate))return {freezeId:id,freezeVerified:true,backupVerified:false,status:"BACKUP_PENDING"};
  const result=verifyBackup(existingDir(root,"state","backups",id),freeze);
  return {freezeId:id,freezeVerified:true,backupVerified:true,zipSha256:result.zipSha256,status:"VERIFIED"};
}
export function repairFile(file,expectedSha,apply=false){
  const absolute=path.resolve(file);
  if(fs.lstatSync(absolute).isSymbolicLink())error("Manifest-Symlink nicht erlaubt");
  const original=fs.readFileSync(absolute),originalSha256=sha256(original);
  const result=planRepair(JSON.parse(original.toString("utf8").replace(/^\uFEFF/,"")));
  if(!apply)return {originalSha256,changes:result.changes};
  if(expectedSha!==originalSha256)error("Repair-Hash-Konflikt");
  if(!result.changes.length)return {originalSha256,changes:[],status:"NO_CHANGE"};
  if(sha256(fs.readFileSync(absolute))!==originalSha256)error("Original während Repair geändert");
  const output=absolute.replace(/\.json$/i,"")+".repaired.json";
  fs.writeFileSync(output,json(result.candidate),{flag:"wx",mode:0o600});
  if(sha256(fs.readFileSync(absolute))!==originalSha256)error("Original wurde parallel geändert; Kandidat nicht freigegeben");
  return {originalSha256,changes:result.changes,candidate:output,candidateSha256:sha256(fs.readFileSync(output)),status:"CANDIDATE_REAUDIT_REQUIRED"};
}
export function initWorkspace(target){
  const p=path.resolve(target);
  fs.mkdirSync(p); // bewusst kein existierendes Verzeichnis befüllen
  writeNew(p,"release.json",readLocal(ROOT,"examples/release.example.json"));
  dir(p,"media");
  return {workspace:p,status:"EXAMPLE_ONLY"};
}

export function auditSystem(root=ROOT,id=null){
  if(!id)return {status:"INVENTORY_ONLY",files:records(collectSystem(root)),baseline:null};
  const freeze=readFreeze(root,id),changes=[];
  for(const entry of freeze.manifest.files){
    try{
      const data=readLocal(root,entry.path),actual=sha256(data);
      if(actual!==entry.sha256||data.length!==entry.bytes)changes.push({path:entry.path,code:"SOURCE_CHANGED",expected:entry.sha256,actual});
    }catch(error){changes.push({path:entry.path,code:"SOURCE_UNREADABLE",message:error.message});}
  }
  return {status:changes.length?"DRIFT_DETECTED":"MATCHES_FREEZE",baseline:id,changes,scope:"MANIFEST_TRACKED_SYSTEM_FILES"};
}
export function recoverCandidate(id,target,root=ROOT){
  const freeze=readFreeze(root,id),dest=path.resolve(target);
  fs.mkdirSync(dest); // nur neuer Kandidat, nie produktiven Bestand überschreiben
  for(const entry of freeze.entries){
    if(entry.name.startsWith("system/"))writeNew(dest,entry.name.slice(7),entry.data);
  }
  const actual=records(collectSystem(dest));
  if(!sameRecords(actual,freeze.manifest.files))error("Recovery-Integritätsfehler");
  return {status:"RECOVERY_CANDIDATE_TEST_PENDING",baseline:id,destination:dest,files:actual.length};
}
