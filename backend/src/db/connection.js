import pg from "pg";
import dotenv from "dotenv";
import fs from "node:fs";

dotenv.config();

const { Pool } = pg;

const databaseUrl = new URL(process.env.DATABASE_URL);

const isSupabase =
    databaseUrl.hostname.endsWith(".supabase.co") ||
    databaseUrl.hostname.endsWith(".supabase.com");

if (isSupabase) {
    databaseUrl.searchParams.delete("sslmode");
}

const pool = new Pool({
    connectionString: databaseUrl.toString(),
    ...(isSupabase ? {
        ssl: {
            ca: fs.readFileSync(
                new URL("../../supabase-ca.crt", import.meta.url),
                "utf8"
            ),
            rejectUnauthorized: true
        }
    } : {}),
    connectionTimeoutMillis: 3000,
    statement_timeout: 5000,
    query_timeout: 6000
});

export default pool;
