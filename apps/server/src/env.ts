export interface AppEnv {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  databaseUrl: string;
  adminUsername?: string;
  adminPassword?: string;
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const databaseUrl = source.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  const nodeEnv = source.NODE_ENV ?? 'development';
  if (nodeEnv !== 'development' && nodeEnv !== 'test' && nodeEnv !== 'production') {
    throw new Error('Invalid NODE_ENV');
  }

  const portRaw = source.PORT?.trim();
  const port = portRaw ? Number(portRaw) : 3000;
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error('Invalid PORT');
  }

  const adminUsername = source.ADMIN_USERNAME?.trim() || undefined;
  const adminPassword = source.ADMIN_PASSWORD || undefined;

  return {
    nodeEnv,
    port,
    databaseUrl,
    ...(adminUsername ? { adminUsername } : {}),
    ...(adminPassword ? { adminPassword } : {}),
  };
}
