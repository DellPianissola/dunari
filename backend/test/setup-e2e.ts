import { config } from 'dotenv';
import { resolve } from 'node:path';

config({ path: resolve(__dirname, '../../.env') });

process.env.JWT_SECRET = 'e2e-secret';
process.env.SESSION_COOKIE_PATH = '/auth';
process.env.AUTH_THROTTLE_LIMIT = '10000';
process.env.AUTH_ACCOUNT_THROTTLE_LIMIT = '10000';
process.env.AUTH_MIN_RESPONSE_MS = '0';
process.env.MAIL_TRANSPORT = 'memory';
process.env.WEB_PUBLIC_URL = 'https://dunari.test';
