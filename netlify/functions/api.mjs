import serverless from 'serverless-http';
import app from '../../server/src/app.js';

const handler = serverless(app, { binary: ['image/*', 'application/octet-stream'] });

export const config = { path: '/api/*' };

export default async (req, context) => {
  const url = new URL(req.url);
  const headers = Object.fromEntries(req.headers.entries());
  const multiValueHeaders = {};
  for (const [k, v] of req.headers.entries()) {
    multiValueHeaders[k] = [v];
  }

  let body = undefined;
  let isBase64Encoded = false;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const buf = Buffer.from(await req.arrayBuffer());
    body = buf.toString('base64');
    isBase64Encoded = true;
  }

  const event = {
    httpMethod: req.method,
    path: url.pathname,
    rawUrl: req.url,
    rawQuery: url.search.replace(/^\?/, ''),
    queryStringParameters: Object.fromEntries(url.searchParams.entries()),
    headers,
    multiValueHeaders,
    body,
    isBase64Encoded,
    requestContext: {
      http: { method: req.method, path: url.pathname },
    },
  };

  const result = await handler(event, context);

  const responseHeaders = new Headers();
  if (result.headers) {
    for (const [k, v] of Object.entries(result.headers)) {
      if (v !== undefined) responseHeaders.set(k, String(v));
    }
  }
  if (result.multiValueHeaders) {
    for (const [k, vals] of Object.entries(result.multiValueHeaders)) {
      if (Array.isArray(vals)) {
        responseHeaders.delete(k);
        for (const v of vals) responseHeaders.append(k, String(v));
      }
    }
  }

  const responseBody = result.isBase64Encoded
    ? Buffer.from(result.body || '', 'base64')
    : result.body;

  return new Response(responseBody, {
    status: result.statusCode || 200,
    headers: responseHeaders,
  });
};
