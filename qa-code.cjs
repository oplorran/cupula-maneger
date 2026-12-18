const T = "73518cc9a524e51654ada30129969a9529dd3d60ec92b5a7";
async function w(payload){ const r = await fetch("http://localhost:3005/api/webhooks/perfectpay",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}); return [r.status, (await r.text()).slice(0,200)]; }
(async()=>{
  const sem = {token:T,sale_status_enum:"2",sale_amount:33,customer:{email:"qa30@teste.local"}};
  console.log("A) sem code 1a:", await w(sem));
  console.log("B) sem code 2a (mesmo payload):", await w(sem));
  console.log("C) code numerico:", await w({token:T,code:987654321,sale_status_enum:"2",sale_amount:1,customer:{email:"qa31@teste.local"}}));
  console.log("D) code numerico repetido:", await w({token:T,code:987654321,sale_status_enum:"2",sale_amount:1,customer:{email:"qa31@teste.local"}}));
})();
