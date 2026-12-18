const B="http://localhost:3005";
async function c(host,body){const r=await fetch(B+"/api/capi/event",{method:"POST",headers:{"Content-Type":"application/json","x-forwarded-host":host},body:JSON.stringify(body)}); return [r.status,(await r.text()).slice(0,300)];}
(async()=>{
  console.log("A host inexistente -> cai no pixel do produtor?", await c("dominio-que-nao-existe-qa.com",{eventName:"Lead",email:"q1@x.com"}));
  console.log("B host afiliado (infidelit) -> pixel do afiliado:", await c("infidelit.com",{eventName:"Lead",email:"q2@x.com"}));
  console.log("C caller injeta pixelIds+accessToken:", await c("dominio-que-nao-existe-qa.com",{eventName:"Lead",email:"q3@x.com",pixelIds:["9998887776665554"],accessToken:"token-injetado-pelo-cliente"}));
  console.log("D evento ruidoso:", await c("infidelit.com",{eventName:"PageView",email:"q4@x.com"}));
  console.log("E eventName snake:", await c("infidelit.com",{event_name:"InitiateCheckout"}));
})();
