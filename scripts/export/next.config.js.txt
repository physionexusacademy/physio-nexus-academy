const path = require('path');
const indexable = process.env.WR_INDEXABLE === '1';

/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack(config, { webpack, isServer, nextRuntime }) {
    if (!isServer) return config;
    const stub = (name) => path.resolve(__dirname, 'scripts/worker-stubs', name);
    config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^@supabase\/realtime-js$/, stub('realtime-js.mjs')));
    config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^\.\/lib\/webauthn$/, (resource) => {
      if (/@supabase[\\/]auth-js/.test(resource.context || '')) resource.request = stub('auth-webauthn.mjs');
    }));
    if (nextRuntime === 'edge') {
      config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^@supabase\/storage-js$/, stub('storage-js.mjs')));
      config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^@supabase\/functions-js$/, stub('functions-js.mjs')));
    }
    return config;
  },
  // The home page is the women's-health landing page.
  async rewrites() {
    return { beforeFiles: [{ source: '/', destination: '/healthacon' }], afterFiles: [], fallback: [] };
  },
  async redirects() {
    return [{ source: '/health-calculators/posture', destination: '/health-calculators/posture/scan', permanent: true }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          ...(indexable ? [] : [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]),
        ],
      },
      // Camera: off everywhere except the pages that use the optional camera check on the person's own device ('self' only; the microphone stays off).
      {
        source: '/((?!rehabverse/me(?:/|$)|health-calculators/posture(?:/|$)|rehab-games(?:/|$)|healthacon(?:/|$)).*)',
        headers: [{ key: 'Permissions-Policy', value: 'camera=(), microphone=()' }],
      },
      { source: '/rehabverse/me/:path*', headers: [{ key: 'Permissions-Policy', value: 'camera=(self), microphone=()' }] },
      { source: '/health-calculators/posture/:path*', headers: [{ key: 'Permissions-Policy', value: 'camera=(self), microphone=()' }] },
      { source: '/rehab-games/:path*', headers: [{ key: 'Permissions-Policy', value: 'camera=(self), microphone=()' }] },
      { source: '/healthacon/:path*', headers: [{ key: 'Permissions-Policy', value: 'camera=(self), microphone=()' }] },
    ];
  },
  images: { formats: ['image/avif', 'image/webp'], remotePatterns: [{ protocol: 'https', hostname: '*.supabase.co' }] },
  eslint: { ignoreDuringBuilds: true },
};

module.exports = nextConfig;

if (process.env.NODE_ENV === 'development' && process.env.WR_SKIP_CF_DEV !== '1') {
  import('@opennextjs/cloudflare').then((m) => m.initOpenNextCloudflareForDev());
}
