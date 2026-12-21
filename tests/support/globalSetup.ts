import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { REPO_ROOT, stack } from './stack';

/** Brings the local database up to the latest goose migration before the journeys run. */
export default function globalSetup(): void {
  execFileSync('go', ['tool', 'goose', '-dir', 'migrations', 'postgres', stack().DB_URL, 'up'], {
    cwd: path.join(REPO_ROOT, 'api'),
    stdio: 'inherit',
  });
}
