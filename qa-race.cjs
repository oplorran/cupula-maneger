const ck="cm_admin=t461DRUJ1TseHPN9j4A6Bq-ccewIc36Af9hTRmxD5qo";
async function p(body){const r=await fetch("http://localhost:3005/api/admin/afiliados/atribuicao",{method:"POST",headers:{Cookie:ck,"Content-Type":"application/json"},body:JSON.stringify(body)}); return [r.status,(await r.text()).slice(0,120)];}
(async()=>{
  const A={afiliadoId:11,funil:"insta",liberado:true,codigos:[{idioma:"pt",slot:"up9",codigo:"PPARACE01"}]};
  const B={afiliadoId:5,funil:"insta",liberado:true,codigos:[{idioma:"pt",slot:"up9",codigo:"PPARACE01"}]};
  const res = await Promise.all([p(A),p(B)]);
  console.log("corrida mesmo codigo 2 afiliados:", JSON.stringify(res));
  const res2 = await Promise.all([p({afiliadoId:11,funil:"insta",liberado:true,codigos:[]}),p({afiliadoId:11,funil:"insta",liberado:true,codigos:[]})]);
  console.log("dois salvamentos simultaneos mesmo afiliado:", JSON.stringify(res2));
})();
