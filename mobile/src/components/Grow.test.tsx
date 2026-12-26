import { AccessibilityInfo, Text } from 'react-native';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderScreen } from '../../testing/render';
import { Grow, GROW_CONTENT_ID, GROW_ID } from './Grow';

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

  it('lets a notice that comes later have its own height', async () => {
    await open(false);
    await measured(0);
    expect(box()).toHaveStyle({ height: 0 });
    expect(screen.getByTestId(GROW_CONTENT_ID)).toHaveStyle({
      position: 'absolute',
      left: 0,
      right: 0,
    });

    await measured(56);
    await waitFor(() => expect(box()).toHaveStyle({ height: 56 }));
  });

  it('follows the content at once when the system asks for less motion', async () => {
    await open(true);
    await measured(100);
    await measured(300);
    expect(box()).not.toHaveStyle({ height: 100 });
    expect(screen.getByTestId(GROW_CONTENT_ID)).not.toHaveStyle({
      position: 'absolute',
    });
  });
});
