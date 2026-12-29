#!/usr/bin/env node
// MCP stdio / JSON-RPC: reine lokale Datenwerkzeuge, keine Dateizugriffe oder Live-Provider.
import readline from "node:readline";
import {SYSTEM_ID,VERSION,auditModel,planRepair} from "./model.mjs";
import {auditForm} from "./distrokid-form.mjs";
const formSchema={type:"object",properties:{release:{type:"object"},form:{type:"object"},releaseSha256:{type:"string"}},required:["release","form","releaseSha256"],additionalProperties:false};
const protocols=["2025-11-25","2025-06-18","2025-03-26","2024-11-05"];
const manifestInput={type:"object",properties:{release:{type:"object"}},required:["release"],additionalProperties:false};
const readonly={readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false};
export const toolList=[
  {name:"distribution_form_audit",description:"Offline Formular-Metadaten gegen übergebenen Release-Hash prüfen; kein Medien- oder Livezugriff.",inputSchema:formSchema,annotations:readonly},
  {name:"distribution_status",description:"Lokalen Systemstatus anzeigen.",inputSchema:{type:"object",properties:{},additionalProperties:false},annotations:readonly},
  {name:"distribution_audit_metadata",description:"Release-Metadaten prüfen; keine Medien- oder Providerprüfung.",inputSchema:manifestInput,annotations:readonly},
  {name:"distribution_repair_plan",description:"Unverbindlichen Whitespace-Repair-Plan berechnen.",inputSchema:manifestInput,annotations:readonly}
];
const reply=(id,result)=>({jsonrpc:"2.0",id,result});
const err=(id,code,message)=>({jsonrpc:"2.0",id,error:{code,message}});
export function handle(msg){
  if(!msg||msg.jsonrpc!=="2.0"||typeof msg.method!=="string")return err(msg?.id??null,-32600,"Invalid request");
  const {id,method,params}=msg;
  if(id===undefined)return null; // notifications benötigen keine Antwort, lösen keine Aktion aus
  if(method==="initialize")return reply(id,{protocolVersion:protocols.includes(params?.protocolVersion)?params.protocolVersion:protocols[0],capabilities:{tools:{listChanged:false}},serverInfo:{name:SYSTEM_ID,version:VERSION}});
  if(method==="ping")return reply(id,{});
  if(method==="tools/list")return reply(id,{tools:toolList});
  if(method!=="tools/call")return err(id,-32601,"Method not found");
  const args=params?.arguments??{};
  let result;
  try{
    if(params?.name==="distribution_status"){
      if(Object.keys(args).length)throw new Error("Keine Argumente erlaubt");
      result={systemId:SYSTEM_ID,version:VERSION,mode:"OFFLINE_MANUAL",liveProvider:false};
    }else if(params?.name==="distribution_form_audit"){
      if(!args||Object.keys(args).length!==3||!["release","form","releaseSha256"].every(k=>Object.hasOwn(args,k)))throw Error("Release, Formular und SHA-256 erforderlich");
      result=auditForm(args.release,args.form,args.releaseSha256);
    }else if(["distribution_audit_metadata","distribution_repair_plan"].includes(params?.name)){
      if(!args||typeof args!=="object"||Object.keys(args).length!==1||!Object.hasOwn(args,"release")||!args.release||typeof args.release!=="object"||Array.isArray(args.release))throw new Error("Release-Objekt erforderlich");
      if(params.name==="distribution_audit_metadata")result=auditModel(args.release);
      else result={changes:planRepair(args.release).changes,status:"PLAN_ONLY"};
    }else throw new Error("Tool nicht unterstützt");
    return reply(id,{content:[{type:"text",text:JSON.stringify(result)}],isError:false});
  }catch(error){return reply(id,{content:[{type:"text",text:error.message}],isError:true});}
}
// Entry point absichtlich ohne Netzwerk-Transport; Tests importieren nur handle().
import {fileURLToPath} from "node:url";
import path from "node:path";
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const rl=readline.createInterface({input:process.stdin,crlfDelay:Infinity});
  for await(const line of rl){
    let result;
    try{result=handle(JSON.parse(line));}catch{result=err(null,-32700,"Parse error");}
    if(result!==null)process.stdout.write(JSON.stringify(result)+"\n");
  }
}
