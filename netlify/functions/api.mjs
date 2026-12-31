import serverless from 'serverless-http';
import app from '../../server/src/app.js';

// Express API adapter for Netlify Functions. Keep all API routes on the same
// origin so session cookies work without a separate API host.
const handler = serverless(app, { binary: ['image/*', 'application/octet-stream'] });
export const config = { path: '/api/*' };
export default async (event, context) => handler(event, context);
