import { installControls } from './controls.js';
let values=[{on:5000,off:1000},{on:5000,off:1000}], online=true;
document.getElementById('offline').onclick=()=>{online=!online;};
document.getElementById('theme').onclick=()=>{document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';};
installControls(async(method, body)=>{
  if(method==='PUT') {
    const now=Date.now();
    setTimeout(()=>{values=body.values;},1800);
    return {status:'REQUESTED',requestId:'mock',issuedAtMs:now,expiresAtMs:now+15000,values:body.values};
  }
  return {online,serverTimeMs:Date.now(),channels:values.map((v,i)=>({channel:i+1,online,onCount:v.on,offCount:v.off,change:100+i*230,state:3,deviceState:3,observedAt:new Date().toISOString()}))};
});
