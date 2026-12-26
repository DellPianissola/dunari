import { act, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { type EntryTarget, Targeted, useEntryTarget } from './entryTarget';

it('opens what it targets without rendering the page again', () => {
  let renders = 0;
  let target!: EntryTarget<string>;
  function Page() {
    renders += 1;
    target = useEntryTarget<string>();
    return (
      <Targeted target={target}>
        {({ opened, item, turn }) => (
          <p>{`${opened ? 'open' : 'closed'} ${item} ${turn}`}</p>
        )}
      </Targeted>
    );
  }
  render(<Page />);

  act(() => target.open('goal'));
  expect(screen.getByText('open goal 1')).toBeVisible();
  act(() => target.close());
  expect(screen.getByText('closed goal 1')).toBeVisible();
  act(() => target.open());
  expect(screen.getByText('open null 2')).toBeVisible();
  expect(renders).toBe(1);
});
