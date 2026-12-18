const ck = "cm_admin=t461DRUJ1TseHPN9j4A6Bq-ccewIc36Af9hTRmxD5qo";
async function p(pth,body){ const r = await fetch("http://localhost:3005"+pth,{method:"POST",headers:{Cookie:ck,"Content-Type":"application/json"},body:JSON.stringify(body)}); return [r.status, (await r.text()).slice(0,400)]; }
(async()=>{
  console.log("A) atribuir PPA269L5 ao afiliado 11 (ja e do 5):", await p("/api/admin/afiliados/atribuicao",{afiliadoId:11,funil:"insta",liberado:true,codigos:[{idioma:"pt",slot:"front",codigo:"PPA269L5"}]}));
  console.log("B) mesmo codigo no mesmo afiliado em outro slot (pt/basico):", await p("/api/admin/afiliados/atribuicao",{afiliadoId:11,funil:"insta",liberado:true,codigos:[{idioma:"pt",slot:"basico",codigo:"PPA269L5"}]}));
  const url = "http://localhost:3005/api/checkout/gateway?funil=insta&idioma=pt&slot=front";
  const a = await fetch(url+"&aff="+"PPA269L5"); const b = await fetch(url+"&aff="+"PPA269L5");
  console.log("C) gateway pt/front aff PPA269L5:", a.status, (await a.text()).slice(0,250));
})();
