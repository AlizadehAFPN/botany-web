/** Answers /api on the development server with the same code that runs on Vercel (api/gateway.ts). */
import type { ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';

import type { Connect, Plugin, ViteDevServer } from 'vite';

type Gateway = { default: { fetch: (request: Request) => Promise<Response> } };

async function answer(server: ViteDevServer, req: Connect.IncomingMessage, res: ServerResponse) {
  const { default: gateway } = (await server.ssrLoadModule('/api/gateway.ts')) as Gateway;
  const closed = new AbortController();
  res.on('close', () => closed.abort());
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) if (typeof value === 'string') headers.set(name, value);
  const response = await gateway.fetch(
    new Request(`http://${req.headers.host}${req.originalUrl}`, {
      method: req.method,
      headers,
      signal: closed.signal,
      ...(hasBody ? { body: Readable.toWeb(req) as ReadableStream, duplex: 'half' } : {}),
    } as RequestInit),
  );
  res.statusCode = response.status;
  response.headers.forEach((value, name) => res.setHeader(name, value));
  if (response.body) Readable.fromWeb(response.body as NodeReadableStream).on('error', () => res.destroy()).pipe(res);
  else res.end();
}

export function gatewayDev(): Plugin {
  return {
    name: 'gateway-dev',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next();
        answer(server, req, res).catch(next);
      });
    },
  };
}
