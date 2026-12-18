import fs from "node:fs";
import { execFileSync } from "node:child_process";
for (const l of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const q = (s: string) =>
  execFileSync("psql", ["-h", process.env.PGHOSTS!, "-p", process.env.PGPORT || "5432", "-U", process.env.PGUSER!, "-d", process.env.PGDATABASE!, "-t", "-A", "-c", s], { env: process.env, encoding: "utf8" }).trim();
console.log("schemas de teste restantes:", q("select nspname from pg_namespace where nspname like 'fase%'") || "(nenhum)");
