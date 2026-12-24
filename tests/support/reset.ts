import { Client } from 'pg';
import { stack } from './stack';

/** Empties the record, its activity events, the sign-in users and the mailbox before a test file runs. */
export async function resetStack(): Promise<void> {
  const s = stack();
  const db = new Client({ connectionString: s.DB_URL });
  await db.connect();
  try {
    await db.query('truncate app_admin, person, activity_event cascade');
  } finally {
    await db.end();
  }
  await deleteAuthUsers();
  await fetch(`${s.MAILPIT_URL}/api/v1/messages`, { method: 'DELETE' });
}

async function deleteAuthUsers(): Promise<void> {
  const s = stack();
  const headers = { apikey: s.SECRET_KEY };
  const reply = await fetch(`${s.API_URL}/auth/v1/admin/users?per_page=1000`, { headers });
  const { users } = (await reply.json()) as { users: { id: string }[] };
  for (const user of users) {
    await fetch(`${s.API_URL}/auth/v1/admin/users/${user.id}`, { method: 'DELETE', headers });
  }
}

/** Runs one SQL query against the local database. */
export async function query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  const db = new Client({ connectionString: stack().DB_URL });
  await db.connect();
  try {
    const result = await db.query(sql, params);
    return result.rows as T[];
  } finally {
    await db.end();
  }
}
