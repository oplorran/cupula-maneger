const T = "73518cc9a524e51654ada30129969a9529dd3d60ec92b5a7";
async function w(payload){ const r = await fetch("http://localhost:3005/api/webhooks/perfectpay",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}); return [r.status, (await r.text()).slice(0,300)]; }
(async()=>{
  console.log("1 approved com valor:", await w({token:T,code:"QA-OVER",sale_status_enum:"2",sale_amount:197.5,commission:[{affiliation_type_enum:"5",affiliation_code:"PPA269L5",commission_amount:97.5}],customer:{email:"qa20@teste.local"},metadata:{utm_campaign:"insta",url:"https://infidelit.com/pt/"}}));
  console.log("2 pending SEM valor depois:", await w({token:T,code:"QA-OVER",sale_status_enum:"1",customer:{email:"qa20@teste.local"}}));
  console.log("3 approved SEM valor (pos refund? nao) :", await w({token:T,code:"QA-OVER",sale_status_enum:"2",customer:{email:"qa20@teste.local"}}));
})();
