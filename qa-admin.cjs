const ck = "cm_admin=t461DRUJ1TseHPN9j4A6Bq-ccewIc36Af9hTRmxD5qo";
async function g(p){ const r = await fetch("http://localhost:3005"+p,{headers:{Cookie:ck}}); const t = await r.text(); return [p,r.status,t.slice(0,500)]; }
async function p(pth,body){ const r = await fetch("http://localhost:3005"+pth,{method:"POST",headers:{Cookie:ck,"Content-Type":"application/json"},body:JSON.stringify(body)}); const t=await r.text(); return [pth,r.status,t.slice(0,500)]; }
(async()=>{
  for (const x of ["/api/admin/dominios","/api/admin/pixel-produtor","/api/admin/vendas","/api/admin/eventos","/api/admin/funis","/api/admin/afiliados","/api/admin/dashboard"]) {
    const r = await g(x); console.log(r[0], r[1], r[2]);
  }
  console.log("--- sem cookie ---");
  const r2 = await fetch("http://localhost:3005/api/admin/dominios"); console.log("dominios sem cookie:", r2.status, (await r2.text()).slice(0,200));
  console.log("--- pixel-produtor POST token ---");
  const r3 = await p("/api/admin/pixel-produtor",{funil:"insta",idioma:"en",pixelId:"1234567890123456",pixelToken:"TOKEN_QA_FALSO_ABCDEFGHI",nome:"QA"}); console.log(r3[0], r3[1], r3[2]);
  const r4 = await g("/api/admin/pixel-produtor"); console.log("apos gravar:", r4[2]);
})();
