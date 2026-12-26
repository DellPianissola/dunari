import { fireEvent, screen } from '@testing-library/react-native';
import { renderScreen } from '../../../testing/render';
import { LineChart } from './LineChart';

const circles = () =>
  screen.container.queryAll((node) => node.props.cx !== undefined);

describe('LineChart', () => {
  it('marks the highlighted month on the line', async () => {
    await renderScreen(
      <LineChart
        label="Acumulado"
        values={[0, 50, 100]}
        labels={['JAN', null, 'MAR']}
        highlight={2}
      />,
    );
    expect(circles()).toHaveLength(0);

    await fireEvent(screen.getByLabelText('Acumulado'), 'layout', {
      nativeEvent: { layout: { width: 300, height: 96 } },
    });
    const [marker] = circles();
    expect(Number(marker.props.cx)).toBeGreaterThan(150);
    expect(screen.getByText('MAR')).toBeOnTheScreen();
    expect(screen.queryByText('FEV')).toBeNull();
  });
});
