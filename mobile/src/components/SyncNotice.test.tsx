import { screen } from '@testing-library/react-native';
import { useSpace } from '@dunari/core/sync/SpaceContext';
import { renderScreen } from '../../testing/render';
import { spaceValue } from '../../testing/space';
import { SyncNotice } from './SyncNotice';

jest.mock('@dunari/core/sync/SpaceContext', () => ({
  useSpace: jest.fn(),
}));

const show = async (patch: Parameters<typeof spaceValue>[0]) => {
  jest.mocked(useSpace).mockReturnValue(spaceValue(patch));
  await renderScreen(<SyncNotice />);
};

describe('SyncNotice', () => {
  it('stays out of the way when everything was sent', async () => {
    await show({ status: 'idle', pending: 0 });
    expect(screen.queryByText(/./)).toBeNull();
  });

  it('says when the changes are waiting for a connection', async () => {
    await show({ status: 'offline', pending: 1 });
    expect(
      screen.getByText(
        'Sem conexão. As mudanças serão enviadas quando ela voltar.',
      ),
    ).toBeOnTheScreen();
  });

  it('counts what was left unsent after a failure', async () => {
    await show({ status: 'failed', pending: 2 });
    expect(
      screen.getByText(
        'Não foi possível sincronizar. Há 2 mudanças não enviadas.',
      ),
    ).toBeOnTheScreen();
  });

  it('counts the changes still in the queue', async () => {
    await show({ status: 'idle', pending: 1 });
    expect(screen.getByText('Há 1 mudança não enviada.')).toBeOnTheScreen();
  });
});
