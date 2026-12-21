// Settings for the local Supabase stack (Supabase CLI) that the end-to-end
// tests run against. Never the cloud project.
import { execFileSync } from 'node:child_process';
import path from 'node:path';

export const REPO_ROOT = path.resolve(__dirname, '..', '..');

export const ADMIN_EMAIL = 'tita.admin@example.test';
export const WEB_URL = 'http://localhost:3000';
export const API_PORT = 18080;
export const API_URL = `http://127.0.0.1:${API_PORT}`;

type Status = { API_URL: string; DB_URL: string; PUBLISHABLE_KEY: string; SECRET_KEY: string; MAILPIT_URL: string };

let cached: Status | undefined;

/** `supabase status` for the local stack; start it with `supabase start`. */
export function stack(): Status {
  if (!cached) {
    const out = execFileSync('supabase', ['status', '-o', 'json'], { cwd: REPO_ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    cached = JSON.parse(out.slice(out.indexOf('{'))) as Status;
  }
  return cached;
}
