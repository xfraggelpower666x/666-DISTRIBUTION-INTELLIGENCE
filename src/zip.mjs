// Deterministisches ZIP32 (Stored). Keine Kompression, keine externen Werkzeuge.
import {safeRelative} from "./model.mjs";
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
export function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
export function makeStoredZip(entries){
  if(entries.length>65535)throw new Error("ZIP32-Eintragslimit überschritten");
  const chunks=[],central=[],seen=new Set();let offset=0,centralSize=0;
  for(const entry of [...entries].sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
    if(!safeRelative(entry.name)||seen.has(entry.name.toLowerCase()))throw new Error("Ungültiger oder doppelter ZIP-Pfad");
    seen.add(entry.name.toLowerCase());
    const name=Buffer.from(entry.name,"utf8"),data=Buffer.from(entry.data),crc=crc32(data);
    if(data.length>0xffffffff||name.length>65535||offset+30+name.length+data.length>0xffffffff)throw new Error("ZIP32-Größenlimit überschritten");
    const local=Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(0x800,6);
    local.writeUInt16LE(33,12);local.writeUInt32LE(crc,14);local.writeUInt32LE(data.length,18);local.writeUInt32LE(data.length,22);local.writeUInt16LE(name.length,26);
    chunks.push(local,name,data);
    const dir=Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50,0);dir.writeUInt16LE(20,4);dir.writeUInt16LE(20,6);dir.writeUInt16LE(0x800,8);
    dir.writeUInt16LE(33,14);dir.writeUInt32LE(crc,16);dir.writeUInt32LE(data.length,20);dir.writeUInt32LE(data.length,24);dir.writeUInt16LE(name.length,28);dir.writeUInt32LE(offset,42);
    central.push(dir,name);centralSize+=dir.length+name.length;offset+=local.length+name.length+data.length;
  }
  if(offset+centralSize+22>0xffffffff)throw new Error("ZIP32-Größenlimit überschritten");
  const end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(centralSize,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...chunks,...central,end]);
}
