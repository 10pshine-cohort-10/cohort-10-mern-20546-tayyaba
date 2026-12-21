import { request, toQuery } from './client';

export const authApi = {
  me: () => request('/auth/me'),
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials }),
  register: (data) => request('/auth/register', { method: 'POST', body: data }),
  logout: () => request('/auth/logout', { method: 'POST' }),
};

export const notesApi = {
  list: (filters, signal) => request(`/notes${toQuery(filters)}`, { signal }),
  get: (id) => request(`/notes/${id}`),
  create: (note) => request('/notes', { method: 'POST', body: note }),
  update: (id, changes) => request(`/notes/${id}`, { method: 'PUT', body: changes }),
  togglePin: (id) => request(`/notes/${id}/pin`, { method: 'PATCH' }),
  remove: (id) => request(`/notes/${id}`, { method: 'DELETE' }),
  tags: () => request('/notes/tags'),
  exportAll: () => request('/notes/export'),
  importFile: (file) => {
    const form = new FormData();
    form.append('file', file);
    return request('/notes/import', { method: 'POST', body: form });
  },
};

export const userApi = {
  profile: () => request('/users/me'),
  update: (changes) => request('/users/me', { method: 'PATCH', body: changes }),
};
