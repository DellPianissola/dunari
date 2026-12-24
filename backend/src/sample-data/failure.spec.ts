import { describeFailure, SampleDataError } from './failure';

describe('describeFailure', () => {
  it('repeats the message of an error of the sample data', () => {
    expect(describeFailure(new SampleDataError('Falta a categoria.'))).toBe(
      'Falta a categoria.',
    );
  });

  it('gives only the kind and the code of any other, which may carry an e-mail', () => {
    const error = Object.assign(new TypeError('revisor@dunari.test'), {
      code: 'P2002',
    });
    expect(describeFailure(error)).toBe('TypeError, P2002');
    expect(describeFailure('revisor@dunari.test')).toBe('string, unknown');
  });
});
