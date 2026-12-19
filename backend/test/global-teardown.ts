import { stopContainer } from './pg-container';

export default async function globalTeardown(): Promise<void> {
  await stopContainer();
}
