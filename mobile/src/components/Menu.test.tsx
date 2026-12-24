import { render, screen, waitFor } from '@testing-library/react-native';
import { createRef } from 'react';
import { Text } from 'react-native';
import { inScreen } from '../../testing/render';
import type { ViewRef } from './layer';
import { Menu } from './Menu';

describe('Menu', () => {
  it('goes away when less motion is asked for while it closes', async () => {
    const onGone = jest.fn();
    const ref = createRef<ViewRef>();
    const menu = (leaving: boolean) =>
      inScreen(
        <Menu
          label="Categoria"
          many={false}
          anchor={ref}
          room={ref}
          landing={ref}
          leaving={leaving}
          onDismiss={jest.fn()}
          onGone={onGone}
        >
          <Text>Mercado</Text>
        </Menu>,
      );
    await render(menu(false));
    expect(onGone).not.toHaveBeenCalled();
    await screen.rerender(menu(true));
    await waitFor(() => expect(onGone).toHaveBeenCalled());
  });
});
