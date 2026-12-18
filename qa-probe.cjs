const {Client}=require('pg');
const c=new Client({host:'100.108.96.8',port:5432,database:'s_cupula_manager',user:'s_cupula_manager',password:'90047d77c70adc020c5595f3e4bd67436a7f'});
(async()=>{await c.connect(); const r=await c.query("select afiliado_id,idioma,slot,codigo from afiliado_codigos where codigo='PPARACE02'"); console.table(r.rows); await c.end();})();
