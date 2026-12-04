const v = require('../../src/utils/validate');

describe('Input checks', () => {
  test.each([1, 5, '3'])('stars(%p) is accepted', (x) => expect(v.stars(x)).toBe(Number(x)));
  test.each([0, 6, 2.5, '', null, undefined, true, [4], { $gt: 0 }, 'four'])('stars(%p) is refused', (x) => {
    expect(() => v.stars(x)).toThrow('Choose 1 to 5 stars.');
  });

  test('id accepts only a UUID', () => {
    expect(v.id('0f8fad5b-d9cb-469f-a165-70867728950e')).toBe('0f8fad5b-d9cb-469f-a165-70867728950e');
    for (const bad of [{ $ne: null }, 'abc', 123, '0f8fad5b-d9cb-469f-a165-70867728950z', "1' or '1'='1", '64d000000000000000000001']) expect(() => v.id(bad)).toThrow();
  });

  test('text trims, enforces the limit and refuses objects', () => {
    expect(v.text('  hi  ', 'Name')).toBe('hi');
    expect(v.text('', 'Name')).toBeUndefined();
    expect(() => v.text('', 'Name', { required: true })).toThrow('Name is required.');
    expect(() => v.text('x'.repeat(11), 'Name', { max: 10 })).toThrow('too long');
    expect(() => v.text({ $gt: '' }, 'Name')).toThrow('must be text');
  });

  test('email is lower-cased and checked', () => {
    expect(v.email(' Mark@Client.COM ')).toBe('mark@client.com');
    expect(() => v.email('not-an-email')).toThrow('not a valid email');
  });

  test('password needs 8 characters', () => {
    expect(() => v.password('short')).toThrow();
    expect(v.password('long enough')).toBe('long enough');
  });
});
