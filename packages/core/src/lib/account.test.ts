import {
  emailLooksValid,
  firstName,
  initials,
  signOutWarning,
} from './account';

describe('account', () => {
  it.each([
    ['paul@dunari.app', true],
    ['  paul@dunari.app  ', true],
    ['paul@dunari', false],
    ['paul dunari@app.com', false],
    ['@dunari.app', false],
    ['', false],
  ])('judges the e-mail %p', (email, valid) => {
    expect(emailLooksValid(email)).toBe(valid);
  });

  it('reads the first name', () => {
    expect(firstName('  Paul Atreides ')).toBe('Paul');
    expect(firstName('Chani')).toBe('Chani');
    expect(firstName('')).toBe('');
  });

  it('draws initials from the first and the last name', () => {
    expect(initials('Paul Atreides')).toBe('PA');
    expect(initials('paul muad dib atreides')).toBe('PA');
    expect(initials('Chani')).toBe('C');
    expect(initials('  ')).toBe('');
  });

  it('warns before signing out only with changes not sent', () => {
    expect(signOutWarning(0)).toBeNull();
    expect(signOutWarning(1)).toBe(
      'Há 1 mudança não enviada. Sair agora descarta o que não foi enviado.',
    );
    expect(signOutWarning(3)).toBe(
      'Há 3 mudanças não enviadas. Sair agora descarta o que não foi enviado.',
    );
  });
});
