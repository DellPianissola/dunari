import accountLinks from '../../shared/account-links.json';
import { MAIL_SENDER } from '../src/mail/mail-sender';
import { MemoryMailSender } from '../src/mail/memory-mail-sender';
import type { TestApp } from './e2e-app';

export const CONFIRM_PATH = accountLinks.confirmEmailPath;
export const RESET_PATH = accountLinks.resetPasswordPath;

export function linksTo(app: TestApp, address: string, path: string): URL[] {
  return app
    .get<MemoryMailSender>(MAIL_SENDER)
    .sentTo(address)
    .flatMap(({ text }) => text.match(/https?:\/\/\S+/g) ?? [])
    .map((link) => new URL(link))
    .filter((link) => link.pathname === path);
}

export function lastTokenTo(app: TestApp, address: string, path: string) {
  const link = linksTo(app, address, path).at(-1);
  const token =
    link &&
    new URLSearchParams(link.hash.slice(1)).get(accountLinks.tokenParam);
  if (!token) throw new Error(`Nenhum link ${path} com token foi enviado.`);
  return token;
}
