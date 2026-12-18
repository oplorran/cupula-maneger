const T="73518cc9a524e51654ada30129969a9529dd3d60ec92b5a7";
async function w(p){const r=await fetch("http://localhost:3005/api/webhooks/perfectpay",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(p)}); return [r.status,(await r.text()).slice(0,160)];}
(async()=>{
  const ped="QA-VALOR-1";
  console.log("A approved 97:", await w({token:T,code:ped,sale_status_enum:"2",sale_amount:97,commission:[{affiliation_type_enum:"5",affiliation_code:"PPA269L5",commission_amount:40}],customer:{email:"qa-valor@teste.local"},metadata:{utm_campaign:"insta"}}));
  console.log("B refund sem sale_amount:", await w({token:T,code:ped,sale_status_enum:"7",customer:{email:"qa-valor@teste.local"},metadata:{utm_campaign:"insta"}}));
  console.log("C chargeback sem valor:", await w({token:T,code:ped,sale_status_enum:"9",customer:{email:"qa-valor@teste.local"}}));
})();
