import { lazy, Suspense } from 'react';
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderUi } from '../../testing/render';
import { ScreenBoundary } from './ScreenBoundary';

describe('ScreenBoundary', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the way out when a screen fails to download', async () => {
    vi.spyOn(console, 'error').mockReturnValue();
    const Missing = lazy(() => Promise.reject(new Error('chunk')));
    renderUi(
      <ScreenBoundary fallback={<p>saída</p>}>
        <Suspense fallback={null}>
          <Missing />
        </Suspense>
      </ScreenBoundary>,
    );
    expect(await screen.findByText('saída')).toBeVisible();
  });

  it('stays out of the way otherwise', () => {
    renderUi(<ScreenBoundary fallback={<p>saída</p>}>tela</ScreenBoundary>);
    expect(screen.getByText('tela')).toBeVisible();
    expect(screen.queryByText('saída')).toBeNull();
  });
});
