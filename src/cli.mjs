#!/usr/bin/env node
import {SYSTEM_ID,VERSION} from "./model.mjs";
import {auditReleaseFile} from "./media.mjs";
import {ROOT,initWorkspace,repairFile,freezeSystem,backupSystem,verifySystem,auditSystem,recoverCandidate} from "./lifecycle.mjs";
import {initForm,auditFormFiles,repairFormFile} from "./form-io.mjs";
const args=process.argv.slice(2),cmd=args.shift()||"help";
const required=(i,label)=>{if(!args[i])throw new Error(label+" erforderlich");return args[i];};
const output=value=>console.log(JSON.stringify(value,null,2));
try{
  let result;
  switch(cmd){
    case "status":
      result={systemId:SYSTEM_ID,version:VERSION,root:ROOT,mode:"OFFLINE_MANUAL",liveProvider:false,dependencies:"NONE",runtime:process.version};break;
    case "init": result=initWorkspace(required(0,"Neuer Arbeitsordner"));break;
    case "audit": result=auditReleaseFile(required(0,"Release-Manifest"));if(!result.ok)process.exitCode=2;break;
    case "repair-plan": result=repairFile(required(0,"Release-Manifest"));break;
    case "repair-apply": result=repairFile(required(0,"Release-Manifest"),required(1,"Original-SHA-256"),true);break;
    case "form-init": result=initForm(required(0,"Release-Manifest"),required(1,"Neue Formular-Datei"));break;
    case "form-audit": result=auditFormFiles(required(0,"Release-Manifest"),required(1,"Formular-Datei"));if(!result.ok)process.exitCode=2;break;
    case "form-repair-plan": result=repairFormFile(required(0,"Formular-Datei"));break;
    case "form-repair-apply": result=repairFormFile(required(0,"Formular-Datei"),required(1,"Original-SHA-256"));break;
    case "audit-system": result=auditSystem(ROOT,args[0]||null);if(result.status==="DRIFT_DETECTED")process.exitCode=2;break;
    case "recover-candidate": result=recoverCandidate(required(0,"Freeze-ID"),required(1,"Neuer Kandidatenordner"));break;
    case "freeze": result=freezeSystem();break;
    case "backup": result=backupSystem(required(0,"Freeze-ID"));break;
    case "verify": result=verifySystem(required(0,"Freeze-ID"));break;
    case "help":
      result={commands:["status","init <new-directory>","audit <release.json>","repair-plan <release.json>","repair-apply <release.json> <sha256>","form-init <release.json> <form.json>","form-audit <release.json> <form.json>","form-repair-plan <form.json>","form-repair-apply <form.json> <sha256>","audit-system [freeze-id]","recover-candidate <freeze-id> <new-directory>","freeze","backup <freeze-id>","verify <freeze-id>"],liveProvider:false};break;
    default: throw new Error("Unbekannter Befehl: "+cmd);
  }
  output(result);
}catch(error){process.exitCode=1;output({status:"BLOCKED",message:error.message});}
