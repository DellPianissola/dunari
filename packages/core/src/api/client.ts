import type { RefreshedTokens } from '@dunari/contracts/auth';
import { REQUEST_TIMEOUT_MS } from '../constants';
import { coreConfig } from '../runtime';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const isOffline = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 0;
export const isGone = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 404;
export const isSessionRejected = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 401;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  auth?: boolean;
}

const UNREACHABLE = 'Sem conexão com o servidor. Tente de novo.';
const TIMED_OUT = 'O servidor demorou para responder. Tente de novo.';
const UNEXPECTED = 'Algo deu errado. Tente de novo.';
const REFRESH_LOCK = 'dunari-refresh';

let accessToken: string | null = null;
let refreshing: Promise<void> | null = null;
let onSessionLost: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function listenSessionLost(listener: (() => void) | null): void {
  onSessionLost = listener;
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : UNEXPECTED;
}

function loseSession(): void {
  accessToken = null;
  onSessionLost?.();
}

function messageOf(body: unknown): string {
  const message = (body as { message?: unknown } | null)?.message;
  if (Array.isArray(message)) return String(message[0] ?? UNEXPECTED);
  return typeof message === 'string' ? message : UNEXPECTED;
}

function call(
  path: string,
  options: RequestOptions,
  signal: AbortSignal,
): Promise<Response> {
  const { apiUrl, session } = coreConfig();
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.auth !== false && accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  return fetch(`${apiUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    credentials: session === 'cookie' ? 'include' : 'omit',
    signal,
  });
}

function parsed(text: string): unknown {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

async function send<T>(path: string, options: RequestOptions): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: Response;
  let text: string;
  try {
    response = await call(path, options, controller.signal);
    text = await response.text();
  } catch {
    throw new ApiError(0, controller.signal.aborted ? TIMED_OUT : UNREACHABLE);
  } finally {
    clearTimeout(timer);
  }

  const body = parsed(text);
  if (!response.ok) throw new ApiError(response.status, messageOf(body));
  return body as T;
}

async function open(
  path: string,
  options: RequestOptions,
  signal: AbortSignal,
): Promise<Response> {
  let response: Response;
  try {
    response = await call(path, options, signal);
  } catch {
    throw new ApiError(0, UNREACHABLE);
  }
  if (response.ok) return response;
  const text = await response.text().catch(() => '');
  throw new ApiError(response.status, messageOf(parsed(text)));
}

async function rotate(): Promise<void> {
  const { session, tokenStorage } = coreConfig();
  const stored = session === 'body' ? await tokenStorage.get() : null;
  if (session === 'body' && !stored) throw new ApiError(401, UNEXPECTED);
  const tokens = await send<RefreshedTokens>('/auth/refresh', {
    method: 'POST',
    body: stored ? { refreshToken: stored } : {},
    auth: false,
  });
  accessToken = tokens.accessToken;
  if (tokens.refreshToken) await tokenStorage.set(tokens.refreshToken);
}

function acrossTabs(run: () => Promise<void>): Promise<void> {
  const locks = (globalThis.navigator as Navigator | undefined)?.locks;
  return locks ? locks.request(REFRESH_LOCK, run) : run();
}

export function refreshSession(): Promise<void> {
  refreshing ??= acrossTabs(rotate)
    .catch((error: unknown) => {
      if (isSessionRejected(error)) loseSession();
      throw error;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function withSession<T>(attempt: () => Promise<T>): Promise<T> {
  const used = accessToken;
  if (used) {
    try {
      return await attempt();
    } catch (error) {
      if (!isSessionRejected(error)) throw error;
    }
  }
  if (accessToken === used) await refreshSession();
  try {
    return await attempt();
  } catch (error) {
    if (isSessionRejected(error) && accessToken) loseSession();
    throw error;
  }
}

export function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (options.auth === false) return send<T>(path, options);
  return withSession(() => send<T>(path, options));
}

export function apiStream(
  path: string,
  body: unknown,
  signal: AbortSignal,
): Promise<Response> {
  return withSession(() => open(path, { method: 'POST', body }, signal));
}
