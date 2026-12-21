import pg from 'pg';
import bcrypt from 'bcryptjs';
import { readFile } from 'node:fs/promises';

export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });

export async function initDb() {
  const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  await db.query(schema);

  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    await db.query(
      `INSERT INTO users (email, name, password_hash, role)
       VALUES ($1, 'Admin', $2, 'admin')
       ON CONFLICT (email) DO NOTHING`,
      [ADMIN_EMAIL.toLowerCase(), await bcrypt.hash(ADMIN_PASSWORD, 10)]
    );
  }
}