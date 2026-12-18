async function p(pth,body,h={}){ const r = await fetch("http://localhost:3005"+pth,{method:"POST",headers:{"Content-Type":"application/json",...h},body:JSON.stringify(body)}); const t=await r.text(); return [pth,r.status,t.slice(0,700)]; }
async function g(pth,h={}){ const r = await fetch("http://localhost:3005"+pth,{headers:h}); const t=await r.text(); return [pth,r.status,t.slice(0,400)]; }
(async()=>{
  let r = await p("/api/capi/event",{eventName:"Lead",email:"qa12@teste.local",funil:"insta"});
  console.log("A) capi com funil no body (fallback produtor):", r[1], r[2]);
  r = await g("/api/pixel?host=cashlot.pro");
  console.log("B) pixel cashlot:", r[2]);
  r = await p("/api/capi/event",{eventName:"Lead",email:"qa13@teste.local",eventSourceUrl:"https://cashlot.pro/x",funil:"insta"});
  console.log("C) capi host afiliado + funil no body:", r[1], r[2]);
})();
