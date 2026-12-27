import { beforeEach, describe, expect, it } from 'vitest';
import { keepInviteLink, takeInvite } from './invite';

const arrive = (address: string) => {
  window.history.replaceState(null, '', address);
  keepInviteLink();
};

describe('invite link', () => {
  beforeEach(() => void takeInvite());

  it('hands the code over once', () => {
    arrive('/convite/#codigo=k7mq-2xhb');

    expect(takeInvite()).toBe('K7MQ2XHB');
    expect(takeInvite()).toBeNull();
  });

  it.each(['/convite', '/convite#codigo=K7MQ2XH0', '/ano#codigo=K7MQ2XHB'])(
    'finds no invite in %s',
    (address) => {
      arrive(address);

      expect(takeInvite()).toBeNull();
    },
  );
});
