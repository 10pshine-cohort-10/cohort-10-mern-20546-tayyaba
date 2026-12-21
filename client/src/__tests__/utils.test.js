import { timeAgo, countWords, readingTime, initials, greeting, formatDate } from '../utils/format';
import { validateLogin, validateSignup, passwordStrength, detailsToErrors } from '../utils/validation';

describe('format utils', () => {
  const now = new Date('2026-06-01T12:00:00Z').getTime();
  test('timeAgo produces friendly relative times', () => {
    expect(timeAgo(now - 10_000, now)).toBe('just now');
    expect(timeAgo(now - 5 * 60_000, now)).toBe('5 minutes ago');
    expect(timeAgo(now - 2 * 86_400_000, now)).toBe('2 days ago');
    expect(timeAgo(null)).toBe('');
  });
  test('word counting and reading time', () => {
    expect(countWords('  hello   big world ')).toBe(3);
    expect(countWords('')).toBe(0);
    expect(readingTime(0)).toBe(0);
    expect(readingTime(50)).toBe(1);
    expect(readingTime(1000)).toBe(5);
  });
  test('initials, greeting and dates', () => {
    expect(initials('tayyaba rafique khan')).toBe('TR');
    expect(initials('')).toBe('?');
    expect(greeting(new Date('2026-01-01T09:00:00'))).toBe('Good morning');
    expect(greeting(new Date('2026-01-01T20:00:00'))).toBe('Good evening');
    expect(formatDate(undefined)).toBe('—');
  });
});

describe('validation utils', () => {
  test('login requires a valid email and a password', () => {
    expect(validateLogin({ email: 'bad', password: '' })).toEqual({ email: expect.any(String), password: expect.any(String) });
    expect(validateLogin({ email: 'a@b.co', password: 'x' })).toEqual({});
  });
  test('signup enforces name, password rules and matching confirmation', () => {
    const errors = validateSignup({ name: 'A', email: 'a@b.co', password: 'abcdefgh', confirm: 'nope' });
    expect(errors.name).toBeDefined();
    expect(errors.password).toMatch(/letter and one number/);
    expect(errors.confirm).toBe('Passwords do not match');
    expect(validateSignup({ name: 'Ali', email: 'a@b.co', password: 'abcdef12', confirm: 'abcdef12' })).toEqual({});
  });
  test('password strength scores 0-4', () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('abcdefgh')).toBe(1);
    expect(passwordStrength('Abcdefgh1!xyz')).toBe(4);
  });
  test('maps API details to field errors (first message wins)', () => {
    expect(detailsToErrors([{ field: 'email', message: 'taken' }, { field: 'email', message: 'second' }])).toEqual({ email: 'taken' });
  });
});
