import { request, toQuery, ApiError } from '../api/client';
import { jsonResponse } from './testUtils';

describe('api client', () => {
  afterEach(() => { delete global.fetch; });

  test('unwraps the data envelope and sends credentials + JSON', async () => {
    global.fetch = jest.fn(() => jsonResponse({ success: true, data: { ok: 1 } }));
    await expect(request('/x', { method: 'POST', body: { a: 1 } })).resolves.toEqual({ ok: 1 });
    expect(global.fetch).toHaveBeenCalledWith('/api/x', expect.objectContaining({
      method: 'POST', credentials: 'include', body: '{"a":1}', headers: { 'Content-Type': 'application/json' },
    }));
  });

  test('throws ApiError with the server message and details', async () => {
    global.fetch = jest.fn(() => jsonResponse({ success: false, error: { message: 'Validation failed', details: [{ field: 'title' }] } }, 422));
    await expect(request('/notes')).rejects.toMatchObject({ name: 'ApiError', status: 422, message: 'Validation failed', details: [{ field: 'title' }] });
  });

  test('returns null for 204 responses', async () => {
    global.fetch = jest.fn(() => Promise.resolve({ ok: true, status: 204 }));
    await expect(request('/notes/1', { method: 'DELETE' })).resolves.toBeNull();
  });

  test('reports network failures clearly', async () => {
    global.fetch = jest.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    const err = await request('/x').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toMatch(/Cannot reach the server/);
  });

  test('toQuery skips empty values and "all"', () => {
    expect(toQuery({ search: 'milk', tag: '', pinned: 'all', sort: 'title' })).toBe('?search=milk&sort=title');
    expect(toQuery({})).toBe('');
  });
});
