import { AccessibilityInfo, Text } from 'react-native';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { inScreen, renderScreen } from '../../testing/render';
import * as viewport from '../viewport';
import { Grow, GROW_CONTENT_ID, GROW_ID } from './Grow';
import { LEAVING_ROWS_ID, Rows } from './Rows';

jest.mock('../viewport', () => {
  const actual = jest.requireActual('../viewport');
  return { ...actual, useSeen: jest.fn(actual.useSeen) };
});

const measured = (height: number) =>
  fireEvent(screen.getByTestId(GROW_CONTENT_ID), 'layout', {
    nativeEvent: { layout: { height } },
  });
const box = () => screen.getByTestId(GROW_ID);
const open = (reduced: boolean) => {
  jest
    .mocked(AccessibilityInfo.isReduceMotionEnabled)
    .mockResolvedValue(reduced);
  return renderScreen(
    <Grow>
      <Text>linhas</Text>
    </Grow>,
  );
};

afterEach(() => {
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(true);
});

describe('Grow', () => {
  it('keeps the old height when the content changes and moves to the new one', async () => {
    await open(false);
    await measured(100);
    expect(box()).toHaveStyle({ height: 100 });

    await measured(300);
    expect(box()).not.toHaveStyle({ height: 300 });
    await waitFor(() => expect(box()).toHaveStyle({ height: 300 }));

    await measured(0);
    await waitFor(() => expect(box()).toHaveStyle({ height: 0 }));
  });

  it('follows the content at once when the system asks for less motion', async () => {
    await open(true);
    await measured(100);
    await measured(300);
    expect(box()).not.toHaveStyle({ height: 100 });
  });

  it('takes the new height at once when it is off the screen', async () => {
    const seen = jest.mocked(viewport.useSeen).mockReturnValue({
      seen: false,
      ref: { current: null },
      look: jest.fn(),
    });
    jest
      .mocked(AccessibilityInfo.isReduceMotionEnabled)
      .mockResolvedValue(false);
    const page = (names: string[]) =>
      inScreen(
        <Grow>
          <Rows>
            {names.map((name) => (
              <Text key={name}>{name}</Text>
            ))}
          </Rows>
        </Grow>,
      );
    await render(page(['luz']));
    await measured(100);
    await screen.rerender(page([]));
    expect(
      screen.queryByTestId(LEAVING_ROWS_ID, { includeHiddenElements: true }),
    ).toBeNull();
    await measured(20);
    expect(box()).toHaveStyle({ height: 20 });
    seen.mockRestore();
  });
});
