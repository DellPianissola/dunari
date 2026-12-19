import { closeGracefully } from './graceful-shutdown';

function fakeApp(settle: 'drains' | 'hangs') {
  const order: string[] = [];
  const server = {
    close: jest.fn((done: () => void) => {
      order.push('server.close');
      if (settle === 'drains') setImmediate(done);
    }),
    closeAllConnections: jest.fn(() => order.push('closeAllConnections')),
  };
  const app = {
    getHttpServer: () => server,
    close: jest.fn(() => {
      order.push('app.close');
      return Promise.resolve();
    }),
  };
  return { app, server, order };
}

describe('closeGracefully', () => {
  it('stops taking requests and lets the ones in flight finish before closing the app', async () => {
    const { app, order } = fakeApp('drains');

    await closeGracefully(app, 1000);

    expect(order).toEqual(['server.close', 'app.close']);
  });

  it('cuts the connections still open once the grace period ends', async () => {
    const { app, order } = fakeApp('hangs');

    await closeGracefully(app, 20);

    expect(order).toEqual(['server.close', 'closeAllConnections', 'app.close']);
  });
});
