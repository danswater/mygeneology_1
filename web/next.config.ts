import type { NextConfig } from 'next';

const ROOT = process.cwd();

// A photo may be 20 MB; the form sends it with the other fields.
const MAX_FORM_BODY = '22mb';

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  turbopack: { root: ROOT },
  experimental: {
    serverActions: { bodySizeLimit: MAX_FORM_BODY },
    proxyClientMaxBodySize: MAX_FORM_BODY,
  },
};

export default nextConfig;
