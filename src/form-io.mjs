import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import {createFormDraft,auditForm,planFormRepair} from "./distrokid-form.mjs";
import {auditReleaseFile} from "./media.mjs";
const hash=b=>createHash("sha256").update(b).digest("hex");
function read(file){const p=path.resolve(file),st=fs.lstatSync(p);if(!st.isFile()||st.isSymbolicLink())throw Error("Reguläre lokale Datei erforderlich");const b=fs.readFileSync(p);return {p,sha256:hash(b),value:JSON.parse(b.toString("utf8").replace(/^\uFEFF/,""))};}
const write=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+"\n",{flag:"wx",mode:0o600});
export function initForm(releaseFile,formFile){const r=read(releaseFile),p=path.resolve(formFile);write(p,createFormDraft(r.value,r.sha256));return {status:"DRAFT_MANUAL_DECLARATIONS_PENDING",form:p,releaseSha256:r.sha256};}
export function auditFormFiles(releaseFile,formFile){const r=read(releaseFile),f=read(formFile),a=auditForm(r.value,f.value,r.sha256),media=auditReleaseFile(r.p);const stable=media.manifestSha256===r.sha256&&hash(fs.readFileSync(f.p))===f.sha256;return {...a,ok:a.ok&&media.ok&&stable,formSha256:f.sha256,media,stable};}
export function repairFormFile(file,expected=null){const f=read(file),p=planFormRepair(f.value);if(expected===null)return {originalSha256:f.sha256,changes:p.changes};if(expected!==f.sha256)throw Error("Repair-Hash-Konflikt");if(!p.changes.length)return {status:"NO_CHANGE",changes:[]};if(hash(fs.readFileSync(f.p))!==f.sha256)throw Error("Original geändert");const out=f.p.replace(/\.json$/i,"")+".repaired.json";write(out,p.candidate);if(hash(fs.readFileSync(f.p))!==f.sha256)throw Error("Original parallel geändert; Kandidat nicht freigegeben");return {status:"CANDIDATE_REAUDIT_REQUIRED",candidate:out,originalSha256:f.sha256,changes:p.changes};}
