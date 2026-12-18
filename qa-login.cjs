const url = "http://localhost:3005/api/admin/login";
(async()=>{
  const r = await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:"admin@cupula.local",senha:"CupulaManager#2026"})});
  console.log(r.status, await r.text());
  const c = r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get("set-cookie")];
  console.log("COOKIE:", JSON.stringify(c));
})();
