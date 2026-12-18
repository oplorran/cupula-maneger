const { Pool } = require("pg");
const p = new Pool({
  host: (process.env.PGHOSTS || "127.0.0.1").split(",")[0],
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
});
p.query(
  "select c.funil, count(*)::int n from checkout_links c where not exists (select 1 from funis f where f.id = c.funil) group by c.funil",
)
  .then((r) => {
    console.log(JSON.stringify(r.rows));
    process.exit(0);
  })
  .catch((e) => {
    console.log("ERR", e.message);
    process.exit(1);
  });
