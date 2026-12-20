import { isUuid } from './uuid';

describe('isUuid', () => {
  it('accepts a uuid in either case', () => {
    expect(isUuid('0d0e7f4a-6a0e-4a53-9a3e-0f2f3d6f8a11')).toBe(true);
    expect(isUuid('0D0E7F4A-6A0E-4A53-9A3E-0F2F3D6F8A11')).toBe(true);
  });

  it.each([
    undefined,
    null,
    42,
    '',
    'not-a-uuid',
    '0d0e7f4a6a0e4a539a3e0f2f3d6f8a11',
  ])('refuses %p', (value) => {
    expect(isUuid(value)).toBe(false);
  });
});
