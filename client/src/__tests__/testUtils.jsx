import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { createStore } from '../store';

/** Renders UI inside a fresh Redux store and an in-memory router. */
export function renderWithProviders(ui, { preloadedState, route = '/', path = '*' } = {}) {
  const store = createStore(preloadedState);
  const result = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={path} element={ui} />
          <Route path="/dashboard" element={<div>Dashboard page</div>} />
          <Route path="/login" element={<div>Login page</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  return { store, ...result };
}

export const makeNote = (overrides = {}) => ({
  id: 1, title: 'Groceries', content: '<p>Milk</p>', excerpt: 'Milk', color: 'violet', isPinned: false,
  tags: ['home'], wordCount: 1, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-02T00:00:00Z', ...overrides,
});

export const jsonResponse = (body, status = 200) => Promise.resolve({
  ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body),
});
