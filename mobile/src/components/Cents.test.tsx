import { screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { inScreen, renderScreen } from '../../testing/render';
import { Cents } from './Cents';

describe('Cents', () => {
  afterEach(() =>
    jest
      .mocked(AccessibilityInfo.isReduceMotionEnabled)
      .mockResolvedValue(true),
  );

  it('shows the new amount at once, even with motion on', async () => {
    jest
      .mocked(AccessibilityInfo.isReduceMotionEnabled)
      .mockResolvedValue(false);
    const view = await renderScreen(<Cents value={10000} />);
    await view.rerender(inScreen(<Cents value={20000} />));
    expect(screen.getByText('R$ 200,00')).toBeOnTheScreen();
  });
});
