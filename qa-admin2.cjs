async function p(pth,body,h={}){ const r = await fetch("http://localhost:3005"+pth,{method:"POST",headers:{"Content-Type":"application/json",...h},body:JSON.stringify(body)}); const t=await r.text(); return [pth,r.status,t.slice(0,400)]; }
(async()=>{
  // CAPI com host desconhecido -> deve cair no pixel do produtor (token falso inserido)
  let r = await p("/api/capi/event",{eventName:"Lead",email:"qa10@teste.local",eventSourceUrl:"https://dominio-qualquer.com/x"},{});
  console.log("A) capi host desconhecido:", r[1], r[2]);
  // CAPI com host de afiliado sem pixel/token configurado? criamos nada; usamos host afiliado existente
  r = await p("/api/capi/event",{eventName:"Lead",email:"qa11@teste.local",eventSourceUrl:"https://cashlot.pro/x"},{});
  console.log("B) capi host afiliado cashlot.pro:", r[1], r[2]);
  // CAPI sem email/phone
  r = await p("/api/capi/event",{eventName:"Lead"},{});
  console.log("C) capi sem user_data:", r[1], r[2]);
  // webhook com evento em array/token no header (nao suportado?)
  r = await p("/api/webhooks/perfectpay",{code:"QA-HDR"},{Authorization:"Bearer 73518cc9a524e51654ada30129969a9529dd3d60ec92b5a7"});
  console.log("D) webhook token so no header:", r[1], r[2]);
})();
