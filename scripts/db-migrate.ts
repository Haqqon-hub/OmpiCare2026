import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const val = trimmed.slice(idx + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function connectSupabasePg(): Promise<Client> {
  loadEnvLocal();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const password = process.env.SUPABASE_DB_PASSWORD;
  if (!supabaseUrl || !password) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_DB_PASSWORD in .env.local");
  }

  const ref = new URL(supabaseUrl).hostname.split(".")[0];
  const regions = [
    "ap-southeast-1",
    "ap-southeast-2",
    "ap-northeast-1",
    "ap-northeast-2",
    "ap-south-1",
    "us-east-1",
    "us-east-2",
    "us-west-1",
    "us-west-2",
    "eu-central-1",
    "eu-central-2",
    "eu-west-1",
    "eu-west-2",
    "eu-west-3",
    "eu-north-1",
    "ca-central-1",
    "sa-east-1",
  ];

  const candidates: Array<{ host: string; port: number; user: string }> = [
    { host: `db.${ref}.supabase.co`, port: 5432, user: "postgres" },
  ];
  for (const r of regions) {
    for (const cluster of ["aws-0", "aws-1", "aws-2"]) {
      candidates.push({
        host: `${cluster}-${r}.pooler.supabase.com`,
        port: 5432,
        user: `postgres.${ref}`,
      });
    }
  }

  const tryConnect = async (c: { host: string; port: number; user: string }) => {
    const client = new Client({
      host: c.host,
      port: c.port,
      user: c.user,
      password,
      database: "postgres",
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 7000,
    });
    try {
      await client.connect();
      return { client, host: c.host, port: c.port };
    } catch (err) {
      try {
        await client.end();
      } catch {
        // ignore
      }
      throw err;
    }
  };

  // Uji dalam batch paralel supaya cepat menemukan region yang tepat
  let lastErr: unknown;
  const batchSize = 12;
  for (let i = 0; i < candidates.length; i += batchSize) {
    const batch = candidates.slice(i, i + batchSize);
    try {
      const winner = await Promise.any(batch.map(tryConnect));
      console.log(`Connected to Supabase Postgres via ${winner.host}:${winner.port}`);
      return winner.client;
    } catch (aggErr) {
      lastErr = aggErr;
    }
  }
  throw lastErr;
}

async function main() {
  const client = await connectSupabasePg();
  try {
    const migrationsDir = path.resolve(process.cwd(), "supabase/migrations");
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    for (const file of files) {
      const sqlPath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(sqlPath, "utf8");
      console.log(`Applying ${file}...`);
      await client.query(sql);
      console.log(`✓ Applied ${file}`);
    }

    const { rows } = await client.query(`
      select tablename, rowsecurity
      from pg_tables
      where schemaname = 'public'
      order by tablename;
    `);
    console.log("\nPublic tables & RLS status:");
    console.table(rows);

    // Tanpa ini, fungsi RPC baru (mis. rate_limit_hit) tetap "not found" dari PostgREST
    // karena cache skema Supabase masih lama.
    await client.query("notify pgrst, 'reload schema';");
    console.log("\n✓ Cache skema Supabase (PostgREST) diminta reload");
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
