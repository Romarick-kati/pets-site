import serverless from 'serverless-http';
import app from '../../server/src/app.js';

const handler = serverless(app, { binary: ['image/*', 'application/octet-stream'] });

export const config = { path: '/api/*' };

export default async (req, context) => {
  const url = new URL(req.url);
  const headers = Object.fromEntries(req.headers.entries());
  const isBase64 = Boolean(req.headers.get('content-type')?.match(/^(image|application\/octet-stream|multipart\/form-data)/i));

  let body = undefined;
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.body) {
    const buf = Buffer.from(await req.arrayBuffer());
    body = isBase64 ? buf.toString('base64') : buf.toString('utf8');
  }

  const event = {
    httpMethod: req.method,
    path: url.pathname,
    rawUrl: req.url,
    headers,
    multiValueHeaders: Object.fromEntries([...req.headers.entries()].map(([k, v]) => [k, [v]])),
    queryStringParameters: Object.fromEntries(url.searchParams.entries()),
    body,
    isBase64Encoded: isBase64,
  };

  const res = await handler(event, context);

  const responseHeaders = new Headers();
  if (res.headers) {
    for (const [key, value] of Object.entries(res.headers)) {
      if (value !== undefined) responseHeaders.set(key, String(value));
    }
  }
  if (res.multiValueHeaders) {
    for (const [key, values] of Object.entries(res.multiValueHeaders)) {
      if (Array.isArray(values)) {
        responseHeaders.delete(key);
        for (const v of values) responseHeaders.append(key, String(v));
      }
    }
  }

  const responseBody = res.isBase64Encoded && res.body
    ? Buffer.from(res.body, 'base64')
    : (res.body ?? null);

  return new Response(responseBody, {
    status: res.statusCode || 200,
    headers: responseHeaders,
  });
};