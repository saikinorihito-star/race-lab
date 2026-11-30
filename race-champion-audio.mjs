// Original approved Champion Run demo, 12.312s. Serve the exact MP3 if uploaded.
export const CHAMPION_NAME='06_Champion_Run.mp3';
export const CHAMPION_BYTES=197612;
export const CHAMPION_SHA256='af2bc9a554ab3d7d74ed9d2d4c396ab76576d2512e53bd802809b2ecf359abb6';
let pending=null;
export async function fetchChampionRun(){
 if(pending)return pending;
 pending=(async()=>{
  try{
   const response=await fetch('./'+CHAMPION_NAME,{cache:'force-cache'});
   if(!response.ok)return null;
   const buffer=await response.arrayBuffer();
   if(buffer.byteLength!==CHAMPION_BYTES||!globalThis.crypto?.subtle)return null;
   const digest=await crypto.subtle.digest('SHA-256',buffer);
   const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
   if(hex!==CHAMPION_SHA256)return null;
   return new Blob([buffer],{type:'audio/mpeg'});
  }catch{return null}
 })();
 try{return await pending}finally{pending=null}
}
