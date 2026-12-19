/**
 * Crawlers that get page titles and meta tags in the <head> of the first HTML response
 * (Next.js otherwise streams them for pages rendered on request). Next's default list plus
 * Googlebot and the AI search crawlers, which do not wait for JavaScript.
 */
const DEFAULT_LIMITED_BOTS =
  '[\\w-]+-Google|Google-[\\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight';
const SEARCH_AND_AI_BOTS = 'Googlebot|GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-SearchBot|Claude-User|PerplexityBot|Perplexity-User|Amazonbot|CCBot';

const path = require('path');

/** The standalone RehabVerse product: built from this same code with REHABVERSE_ONLY=1 (see scripts/rehabverse-only.mjs and docs/rehabverse-standalone/PLAN.md). The PNA build never sets it. */
const REHABVERSE_ONLY = process.env.REHABVERSE_ONLY === '1';
const REHABVERSE_NOINDEX = REHABVERSE_ONLY && process.env.REHABVERSE_INDEXABLE !== '1';

/** @type {import('next').NextConfig} */
const nextConfig = {
  /**
   * Keeps the worker small: the server and edge builds swap the parts of the Supabase client we never use there (realtime,
   * passkeys, and in the middleware storage and edge functions) for tiny stand-ins. The browser build is not touched.
   * See scripts/worker-stubs/README.md.
   */
  webpack(config, { webpack, isServer, nextRuntime }) {
    if (!isServer) return config;
    const stub = (name) => path.resolve(__dirname, 'scripts/worker-stubs', name);
    config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^@supabase\/realtime-js$/, stub('realtime-js.mjs')));
    config.plugins.push(
      new webpack.NormalModuleReplacementPlugin(/^\.\/lib\/webauthn$/, (resource) => {
        if (/@supabase[\\/]auth-js/.test(resource.context || '')) resource.request = stub('auth-webauthn.mjs');
      }),
    );
    if (nextRuntime === 'edge') {
      config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^@supabase\/storage-js$/, stub('storage-js.mjs')));
      config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^@supabase\/functions-js$/, stub('functions-js.mjs')));
    }
    return config;
  },
  htmlLimitedBots: new RegExp(`${DEFAULT_LIMITED_BOTS}|${SEARCH_AND_AI_BOTS}`, 'i'),
  // A harmless build-time flag; the Preview password itself is a Worker secret.
  env: {
    PNA_PREVIEW_BUILD: process.env.PNA_PREVIEW_BUILD === 'true' ? 'true' : 'false',
  },
  // Standalone RehabVerse: its home page is the RehabVerse home (the address stays "/").
  async rewrites() {
    return REHABVERSE_ONLY ? { beforeFiles: [{ source: '/', destination: '/rehabverse' }], afterFiles: [], fallback: [] } : [];
  },
  async redirects() {
    // Standalone RehabVerse has none of the PNA pages the PNA redirects point at.
    if (REHABVERSE_ONLY) return [{ source: '/health-calculators/posture', destination: '/health-calculators/posture/scan', permanent: true }];
    return [
      // the camera exercise games moved from /games/move to their own section
      { source: '/games/move', destination: '/rehab-games', permanent: true },
      { source: '/games/move/:slug', destination: '/rehab-games/:slug', permanent: true },
      // The Anatomy Lens was retired (2026-12); the 3D Body Explorer covers the anatomy.
      { source: '/anatomy-lens', destination: '/anatomy-explorer', permanent: true },
      { source: '/notes-tutor', destination: '/learn', permanent: true },
      { source: '/notes-podcast', destination: '/learn', permanent: true },
      {
        source: '/manual-therapy/world-approaches',
        destination: '/manual-therapy',
        permanent: true,
      },
      {
        source: '/manual-therapy/world-approaches/:slug',
        destination: '/manual-therapy/:slug',
        permanent: true,
      },
      // Retired sections (2026-11): keep old links and bookmarks working.
      // One address per page: the www host and the apex are the same site, so the www copy must redirect (Google had indexed www.physionexusacademy.com/about).
      { source: '/:path*', has: [{ type: 'host', value: 'www.physionexusacademy.com' }], destination: 'https://physionexusacademy.com/:path*', permanent: true },
      { source: '/university', destination: '/academia', permanent: true },
      { source: '/university/:path*', destination: '/academia/:path*', permanent: true },
      { source: '/clinical-quiz', destination: '/daily-challenge', permanent: true },
      // Removed sections (2026-11-29): Stupid Intern Diaries, Faculty and Reviews.
      { source: '/stupid-intern-diaries', destination: '/daily-challenge', permanent: true },
      { source: '/faculty', destination: '/about', permanent: true },
      { source: '/faculty/:slug', destination: '/about', permanent: true },
      { source: '/reviews', destination: '/contact', permanent: true },
      // The one-picture posture screen was retired; the four-view Full Posture Scan replaced it.
      { source: '/health-calculators/posture', destination: '/health-calculators/posture/scan', permanent: true },
      // Retired Knowledge Hub articles go to the closest current page (not all to /conditions), so their search traffic and links keep their meaning (content/seo/knowledge-hub-redirects.json).
      ...Object.entries(require('./content/seo/knowledge-hub-redirects.json')).map(([source, destination]) => ({ source, destination, permanent: true })),
      // Conditions & Treatment Guide from the owner's book (2026-11-27): renamed or retired guide addresses (generated by npm run build:conditions-data).
      ...require('./src/lib/conditions/generated/redirects.json').map((r) => ({ ...r, permanent: true })),
      // Conditions & Treatment Guide (2026-11): MSK injuries + treatment plans merged; Knowledge Hub articles and the Clinical Arena retired.
      { source: '/treatment-plans/nonspecific-low-back-pain', destination: '/conditions/non-specific-low-back-pain', permanent: true },
      { source: '/treatment-plans/rotator-cuff-related-shoulder-pain', destination: '/conditions/rotator-cuff-tendinopathy', permanent: true },
      { source: '/treatment-plans/lateral-elbow-tendinopathy', destination: '/conditions/lateral-epicondylalgia', permanent: true },
      { source: '/treatment-plans/:slug', destination: '/conditions/:slug', permanent: true },
      { source: '/treatment-plans', destination: '/conditions', permanent: true },
      { source: '/msk-injuries/:slug', destination: '/conditions/:slug', permanent: true },
      { source: '/msk-injuries', destination: '/conditions', permanent: true },
      { source: '/knowledge-hub/:path*', destination: '/conditions', permanent: true },
      { source: '/knowledge-hub', destination: '/conditions', permanent: true },
      { source: '/clinical-arena', destination: '/virtual-patient', permanent: true },
      // Case Lab, research case reports and the Clinical Registry retired (2026-11): the closest live sections take over.
      { source: '/case-lab', destination: '/virtual-patient', permanent: true },
      { source: '/case-lab/:path*', destination: '/virtual-patient', permanent: true },
      { source: '/clinical-registry', destination: '/learn', permanent: true },
      { source: '/clinical-registry/:path*', destination: '/learn', permanent: true },
      { source: '/gallery', destination: '/workshops', permanent: true },
      { source: '/updates', destination: '/workshops', permanent: true },
      { source: '/visual-lab', destination: '/clinical-visual-atlas', permanent: true },
      { source: '/visual-lab/manual-therapy', destination: '/manual-therapy', permanent: true },
      { source: '/visual-lab/manual-therapy/:slug', destination: '/manual-therapy/regions/:slug', permanent: true },
      {
        source: '/homepage',
        destination: '/',
        permanent: true,
      },
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.physionexusacademy.com' }],
        destination: 'https://physionexusacademy.com/:path*',
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          ...(process.env.PNA_PREVIEW_BUILD === 'true' || REHABVERSE_NOINDEX
            ? [
                {
                  key: 'X-Robots-Tag',
                  value: 'noindex, nofollow',
                },
              ]
            : []),
        ],
      },
      // Camera: off everywhere except the signed-in patient pages of RehabVerse (/rehabverse/me/...), where the optional camera Form Check runs on the person's own device.
      // 'self' only: a page of another site embedded here can never use it. The microphone stays off everywhere.
      {
        source: '/((?!rehabverse/me(?:/|$)|health-calculators/posture(?:/|$)|body-lab(?:/|$)|rehab-games(?:/|$)|healthacon(?:/|$)).*)',
        headers: [{ key: 'Permissions-Policy', value: 'camera=(), microphone=()' }],
      },
      {
        source: '/rehabverse/me/:path*',
        headers: [{ key: 'Permissions-Policy', value: 'camera=(self), microphone=()' }],
      },
      // The posture screen (public) uses the camera on the person's own device, the same way: 'self' only, the microphone stays off.
      {
        source: '/health-calculators/posture/:path*',
        headers: [{ key: 'Permissions-Policy', value: 'camera=(self), microphone=()' }],
      },
      // Rehab Games (camera exercise games) read the camera on the person's own device the same way; no video leaves the device.
      {
        source: '/rehab-games/:path*',
        headers: [{ key: 'Permissions-Policy', value: 'camera=(self), microphone=()' }],
      },
      // The HealthaCon showcase (RehabVerse Home demo) runs the same optional camera check on the person's own device; no video leaves the device.
      {
        source: '/healthacon/:path*',
        headers: [{ key: 'Permissions-Policy', value: 'camera=(self), microphone=()' }],
      },
      // Body Lab (gait, movement, range of motion, special-test coach) reads the camera on the person's own device the same way.
      {
        source: '/body-lab/:path*',
        headers: [{ key: 'Permissions-Policy', value: 'camera=(self), microphone=()' }],
      },
    ];
  },
  images: {
    // Prefer modern, smaller formats for optimized Next/Image responses.
    formats: ['image/avif', 'image/webp'],
    // Keep transformed images warm between repeat visits without making
    // replaced images stale for an excessive period.
    minimumCacheTTL: 60 * 60 * 24 * 7,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'd2ol7oe51mr4n9.cloudfront.net',
      },
    ],
  },

  eslint: {
    ignoreDuringBuilds: true,
  },
  // The RehabVerse-only build has moved the PNA pages out; a few PNA files that nothing in it imports would fail the type check. The full type check (npm run typecheck) runs on the whole repository in CI.
  ...(REHABVERSE_ONLY ? { typescript: { ignoreBuildErrors: true } } : {}),
};

module.exports = nextConfig;

// OpenNext's dev-binding bridge is for local development, not CI/production builds.
// Set PNA_SKIP_CF_DEV=1 to run `next dev` without Cloudflare bindings (e.g. offline UI work).
if (process.env.NODE_ENV === 'development' && process.env.PNA_SKIP_CF_DEV !== '1') {
  import('@opennextjs/cloudflare').then(m => m.initOpenNextCloudflareForDev());
}
