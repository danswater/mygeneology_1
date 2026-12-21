// The web service's only logger (docs/coding-standards.md, Logging). Entries
// carry ids and error codes only: never names, dates, addresses, emails or tokens.

type LogFields = {
  domain: string;
  context: string;
  code?: string;
  status?: number;
  personId?: string;
  requestId?: string;
};

type Level = 'info' | 'warn' | 'error';

function write(level: Level, fields: LogFields): void {
  const line = JSON.stringify({ time: new Date().toISOString(), level, ...pick(fields) });
  const stream = level === 'info' ? process.stdout : process.stderr;
  stream.write(`${line}\n`);
}

// Copies only the allowed keys, so a caller can't log a name by accident.
function pick(fields: LogFields): LogFields {
  const { domain, context, code, status, personId, requestId } = fields;
  return { domain, context, code, status, personId, requestId };
}

export const logger = {
  info: (fields: LogFields): void => write('info', fields),
  warn: (fields: LogFields): void => write('warn', fields),
  error: (fields: LogFields): void => write('error', fields),
};
