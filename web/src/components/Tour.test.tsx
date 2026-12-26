import { MantineProvider } from '@mantine/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TOUR_STEPS, TOUR_TEXTS, tourProgress } from '@dunari/core/lib/tour';
import { Tour, tourTarget } from './Tour';

const [SCREENS, PERIOD, , , , , ACCOUNT] = TOUR_STEPS;

function show(open = true) {
  const onClose = vi.fn();
  render(
    <MantineProvider>
      <nav {...tourTarget('screens')} />
      <div {...tourTarget('period')} />
      <button type="button" {...tourTarget('account')}>
        Conta
      </button>
      <Tour open={open} onClose={onClose} />
    </MantineProvider>,
  );
  return onClose;
}

const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

describe('Tour', () => {
  it('stays out of the way while closed', () => {
    show(false);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('walks only the steps that have something to point at', () => {
    const onClose = show();
    expect(screen.getByRole('dialog', { name: SCREENS.title })).toBeVisible();
    expect(screen.getByText(tourProgress(0, 3))).toBeVisible();
    expect(screen.queryByRole('button', { name: TOUR_TEXTS.back })).toBeNull();

    press(TOUR_TEXTS.next);
    expect(screen.getByRole('dialog', { name: PERIOD.title })).toBeVisible();
    expect(screen.getByText(PERIOD.body)).toBeVisible();

    press(TOUR_TEXTS.back);
    expect(screen.getByRole('dialog', { name: SCREENS.title })).toBeVisible();

    press(TOUR_TEXTS.next);
    press(TOUR_TEXTS.next);
    expect(screen.getByRole('dialog', { name: ACCOUNT.title })).toBeVisible();
    expect(screen.queryByRole('button', { name: TOUR_TEXTS.skip })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    press(TOUR_TEXTS.done);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ends on skip and on Escape', () => {
    const onClose = show();
    press(TOUR_TEXTS.skip);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('takes the focus back from the page behind it', () => {
    show();
    screen.getByRole('button', { name: 'Conta' }).focus();
    expect(screen.getByRole('button', { name: TOUR_TEXTS.next })).toHaveFocus();
  });

  it('moves with the arrow keys', () => {
    show();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowRight' });
    expect(screen.getByRole('dialog', { name: PERIOD.title })).toBeVisible();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowLeft' });
    expect(screen.getByRole('dialog', { name: SCREENS.title })).toBeVisible();
  });
});
