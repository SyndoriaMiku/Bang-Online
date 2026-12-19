import pg from 'pg';

export function createPool(databaseUrl: string): pg.Pool {
  let hostname = '';
  try {
    hostname = new URL(databaseUrl).hostname;
  } catch {
    hostname = '';
  }
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1' || hostname === '';
  return new pg.Pool({
    connectionString: databaseUrl,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });
}
