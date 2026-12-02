import { build } from 'esbuild';
import { rm } from 'node:fs/promises';

const routes = [
  { in: 'server/routes/news.ts', out: 'news' },
  { in: 'server/routes/summarise.ts', out: 'summarise' },
  { in: 'server/routes/deep-dive.ts', out: 'deep-dive' },
  { in: 'server/routes/health.ts', out: 'health' },
  { in: 'server/routes/shelf.ts', out: 'shelf' },
  { in: 'server/routes/auth/[...all].ts', out: 'auth/[...all]' },
];

await rm('api', { recursive: true, force: true });

await build({
  entryPoints: routes.map((route) => ({
    in: route.in,
    out: route.out,
  })),
  bundle: true,
  platform: 'node',
  format: 'esm',
  outdir: 'api',
  outExtension: { '.js': '.js' },
  external: [
    '@google/generative-ai',
    'better-auth',
    '@neondatabase/serverless',
    'ws',
  ],
  logLevel: 'info',
});
