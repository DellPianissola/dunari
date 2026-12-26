import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { renderScreen } from '../../testing/render';
import { Card } from './Card';

const HIDDEN = { includeHiddenElements: true };
const toggle = () => screen.getByRole('button', { name: 'Entradas' });

describe('Card', () => {
  it('folds what is under the title and opens it again', async () => {
    await renderScreen(
      <Card title="Entradas" aside="R$ 10,00" footer={<Text>rodapé</Text>}>
        <Text>conteúdo</Text>
      </Card>,
    );
    expect(toggle()).toBeExpanded();

    await fireEvent.press(toggle());
    expect(toggle()).toBeCollapsed();
    expect(screen.queryByText('conteúdo')).toBeNull();
    expect(screen.queryByText('rodapé')).toBeNull();
    expect(screen.getByText('conteúdo', HIDDEN)).toBeOnTheScreen();
    expect(screen.getByText('R$ 10,00')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('header', { name: 'Entradas' }));
    expect(toggle()).toBeExpanded();
    expect(screen.getByText('conteúdo')).toBeOnTheScreen();
  });

  it('has nothing to fold without a title', async () => {
    await renderScreen(
      <Card>
        <Text>conteúdo</Text>
      </Card>,
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
});
