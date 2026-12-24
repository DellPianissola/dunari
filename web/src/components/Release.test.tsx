import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { NO_NETWORK, serve } from '../../testing/render';
import { Release } from './Release';

const { version } = JSON.parse(readFileSync('package.json', 'utf-8')) as {
  version: string;
};

it('shows the web and the API versions', async () => {
  serve({ '/version': { status: 200, body: { version: '9.9.9' } } });
  render(<Release />);
  expect(
    await screen.findByText(`web ${version} · api 9.9.9`),
  ).toBeInTheDocument();
});

it('still shows its own when the API does not answer', async () => {
  serve({ '/version': NO_NETWORK });
  render(<Release />);
  expect(await screen.findByText(`web ${version} · api —`)).toBeInTheDocument();
});
