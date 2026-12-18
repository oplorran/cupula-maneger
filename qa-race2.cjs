const ck="cm_admin=t461DRUJ1TseHPN9j4A6Bq-ccewIc36Af9hTRmxD5qo";
async function p(body){const r=await fetch("http://localhost:3005/api/admin/afiliados/atribuicao",{method:"POST",headers:{Cookie:ck,"Content-Type":"application/json"},body:JSON.stringify(body)}); return [r.status,(await r.text()).slice(0,120)];}
(async()=>{
  const res = await Promise.all([
    p({afiliadoId:11,funil:"insta",liberado:true,codigos:[{idioma:"en",slot:"up1",codigo:"PPARACE02"}]}),
    p({afiliadoId:5,funil:"insta",liberado:true,codigos:[{idioma:"en",slot:"up1",codigo:"PPARACE02"}]}),
  ]);
  console.log("corrida MESMO codigo em 2 afiliados:", JSON.stringify(res));
})();
