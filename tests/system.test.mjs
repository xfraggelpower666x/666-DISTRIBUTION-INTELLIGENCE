import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {auditModel,planRepair,safeRelative} from "../src/model.mjs";
import {auditReleaseFile,audioSignature,coverDimensions,resolveMedia} from "../src/media.mjs";
import {repairFile,sha256,createSnapshot,verifySnapshot,backupSystem,verifySystem} from "../src/lifecycle.mjs";
import {crc32,makeStoredZip} from "../src/zip.mjs";
import {handle,toolList} from "../src/mcp.mjs";

const good=()=>({schemaVersion:1,releaseId:"R01",title:"Test Album",artist:"Test Artist",label:"Test Label",genre:"Electronic",releaseDate:"2028-02-29",distributionMode:"MANUAL",paidExtras:[],rightsConfirmed:true,cover:"media/cover.png",tracks:[{title:"Track A",audio:"media/a.wav",explicit:false,instrumental:true,aiGenerated:true,songwriters:["Test Writer"],performers:["Test Performer"],producers:["Test Producer"]}]});
const fixture=t=>{const p=fs.mkdtempSync(path.join(os.tmpdir(),"666di-test-"));t.after(()=>{const base=fs.realpathSync(os.tmpdir()),actual=fs.realpathSync(p),rel=path.relative(base,actual);if(rel.startsWith("666di-test-")&&!rel.includes(path.sep))fs.rmSync(actual,{recursive:true,force:true});});return p;};
const png=()=>{const p=Buffer.alloc(24);Buffer.from([137,80,78,71,13,10,26,10]).copy(p);p.write("IHDR",12);p.writeUInt32BE(1200,16);p.writeUInt32BE(1200,20);return p;};
const wav=()=>{const p=Buffer.alloc(12);p.write("RIFF",0);p.write("WAVE",8);return p;};

test("Metadaten und Pflichtangaben",()=>{
  assert.equal(auditModel(good()).ok,true);
  const a=good();a.releaseDate="2027-02-29";a.tracks[0].songwriters=[];a.tracks[0].aiGenerated=null;a.rightsConfirmed=false;
  const codes=auditModel(a).issues.map(i=>i.code);
  for(const c of ["RELEASE_DATE","CREDITS","DECLARATION","RIGHTS_PENDING"])assert.ok(codes.includes(c));
});
test("Kosten und Livezugriff werden blockiert",()=>{
  const a=good();a.paidExtras=["Extra"];a.distributionMode="AUTO";
  const p=auditModel(a);assert.equal(p.ok,false);assert.ok(p.issues.some(i=>i.code==="COST_BLOCKED"));assert.ok(p.issues.some(i=>i.code==="LIVE_BLOCKED"));
  const fix=planRepair(a);assert.deepEqual(fix.candidate.paidExtras,["Extra"]);assert.equal(fix.candidate.distributionMode,"AUTO");
});
test("Doppelte Titel, Dateien und unsichere Pfade",()=>{
  const a=good();a.tracks.push({...a.tracks[0],title:"track a"});
  const codes=auditModel(a).issues.map(i=>i.code);
  assert.ok(codes.includes("DUPLICATE_TITLE"));assert.ok(codes.includes("DUPLICATE_PATH"));
  for(const p of ["../x","/x","C:/x","a\\b","a//b","NUL.wav","folder/a?.wav"])assert.equal(safeRelative(p),false);
  assert.equal(safeRelative("media/01.wav"),true);
});
test("Header-Probe und Hash-Duplikat",t=>{
  const root=fixture(t),m=path.join(root,"media");fs.mkdirSync(m);
  fs.writeFileSync(path.join(m,"a.wav"),wav());fs.writeFileSync(path.join(m,"b.wav"),wav());fs.writeFileSync(path.join(m,"cover.png"),png());
  const file=path.join(root,"release.json"),a=good();fs.writeFileSync(file,JSON.stringify(a));
  assert.equal(auditReleaseFile(file).ok,true);
  a.tracks.push({...a.tracks[0],title:"Track B",audio:"media/b.wav"});fs.writeFileSync(file,JSON.stringify(a));
  assert.ok(auditReleaseFile(file).issues.some(i=>i.code==="DUPLICATE_AUDIO_HASH"));
  assert.equal(audioSignature(Buffer.from("invalid"),".wav"),false);
  assert.deepEqual(coverDimensions(png(),".png"),{width:1200,height:1200});
  assert.throws(()=>resolveMedia(root,"../escape"));
});
test("Repair ist hashgebunden und erhält das Original",t=>{
  const root=fixture(t),file=path.join(root,"release.json"),a=good();a.title="  Album  ";
  const before=Buffer.from(JSON.stringify(a));fs.writeFileSync(file,before);
  const plan=repairFile(file);
  assert.equal(plan.originalSha256,sha256(before));assert.equal(plan.changes.length,1);
  assert.throws(()=>repairFile(file,"wrong",true),/Hash-Konflikt/);
  const applied=repairFile(file,plan.originalSha256,true);
  assert.equal(JSON.parse(fs.readFileSync(applied.candidate,"utf8")).title,"Album");
  assert.deepEqual(fs.readFileSync(file),before);
  assert.throws(()=>repairFile(file,plan.originalSha256,true));
});
test("ZIP32 Header, CRC, Verzeichnis, Determinismus",()=>{
  const entries=[{name:"a.txt",data:Buffer.from("123456789")}];
  const zip=makeStoredZip(entries);
  assert.equal(crc32(entries[0].data),0xcbf43926);
  assert.equal(zip.readUInt32LE(0),0x04034b50);
  assert.equal(zip.readUInt32LE(14),0xcbf43926);
  const e=zip.length-22;assert.equal(zip.readUInt32LE(e),0x06054b50);
  const central=zip.readUInt32LE(e+16);assert.equal(zip.readUInt32LE(central),0x02014b50);
  assert.equal(zip.readUInt16LE(e+10),1);
  assert.deepEqual(zip,makeStoredZip(entries));assert.throws(()=>makeStoredZip([{name:"../x",data:Buffer.alloc(0)}]));
});
test("Freeze-Backup-Roundtrip und Manipulation, ausschließlich synthetische Fixture",t=>{
  const root=fixture(t),parent=path.join(root,"state","freezes");fs.mkdirSync(parent,{recursive:true});
  const id="freeze-12345678-1234-1234-1234-123456789abc",entries=[{name:"test.txt",data:Buffer.from("synthetic fixture")}];
  assert.throws(()=>createSnapshot(parent,id,entries,{exitCode:1}));
  createSnapshot(parent,id,entries,{exitCode:0,fixture:true});
  assert.equal(verifySnapshot(path.join(parent,id)).manifest.freezeId,id);
  assert.equal(verifySystem(id,root).status,"BACKUP_PENDING");
  const b=backupSystem(id,root);assert.ok(fs.existsSync(b.zip));assert.equal(verifySystem(id,root).status,"VERIFIED");
  assert.throws(()=>backupSystem(id,root));
  fs.appendFileSync(b.zip,"tampered");
  assert.throws(()=>verifySystem(id,root),/ZIP-Integritätsfehler/);
  fs.writeFileSync(path.join(parent,id,"system","test.txt"),"altered");
  assert.throws(()=>verifySnapshot(path.join(parent,id)),/Integritätsfehler/);
});
test("MCP veröffentlicht nur read-only Werkzeuge",()=>{
  assert.ok(toolList.every(x=>x.annotations.readOnlyHint&&x.annotations.destructiveHint===false));
  const req=(name,args)=>handle({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}});
  assert.equal(req("distribution_audit_metadata",{release:good()}).result.isError,false);
  assert.equal(req("distribution_publish",{}).result.isError,true);
  assert.equal(handle({jsonrpc:"2.0",method:"notifications/initialized"}),null);
});
