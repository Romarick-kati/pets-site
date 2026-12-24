// Loads the project's .env no matter which folder a command is run from.
// Order: real environment variables win, then server/.env, then the root .env.
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
for (const rel of ['../.env', '../../.env']) dotenv.config({ path: fileURLToPath(new URL(rel, import.meta.url)) });
