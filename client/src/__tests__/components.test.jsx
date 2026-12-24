import { screen, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NoteCard from '../components/NoteCard';
import TagInput, { normaliseTag } from '../components/TagInput';
import ColorPicker from '../components/ColorPicker';
import EmptyState from '../components/EmptyState';
import { ProtectedRoute } from '../components/RouteGuards';
import { renderWithProviders, makeNote } from './testUtils';

const inRouter = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('NoteCard', () => {
  test('shows title, excerpt, tags and fires actions', () => {
    const onTogglePin = jest.fn();
    const onDelete = jest.fn();
    const onTagClick = jest.fn();
    const note = makeNote({ tags: ['home', 'food', 'weekly', 'extra'] });
    inRouter(<NoteCard note={note} onTogglePin={onTogglePin} onDelete={onDelete} onTagClick={onTagClick} />);

    expect(screen.getByRole('link', { name: 'Groceries' })).toHaveAttribute('href', '/notes/1');
    expect(screen.getByText('Milk')).toBeInTheDocument();
    expect(screen.getByText('+1')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Pin Groceries' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Groceries' }));
    fireEvent.click(screen.getByRole('button', { name: '#food' }));
    expect(onTogglePin).toHaveBeenCalledWith(note);
    expect(onDelete).toHaveBeenCalledWith(note);
    expect(onTagClick).toHaveBeenCalledWith('food');
  });

  test('shows a placeholder for empty notes and pinned state', () => {
    inRouter(<NoteCard note={makeNote({ excerpt: '', isPinned: true })} onTogglePin={jest.fn()} onDelete={jest.fn()} />);
    expect(screen.getByText(/Empty note/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unpin Groceries' })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('TagInput', () => {
  test('normalises tags', () => {
    expect(normaliseTag('  #Big Ideas ')).toBe('big-ideas');
  });

  test('adds on Enter, ignores duplicates and removes with Backspace', () => {
    const onChange = jest.fn();
    const { rerender } = render(<TagInput value={['work']} onChange={onChange} />);
    const input = screen.getByLabelText('Add tag');
    fireEvent.change(input, { target: { value: 'Ideas' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenLastCalledWith(['work', 'ideas']);

    onChange.mockClear();
    fireEvent.change(input, { target: { value: 'work' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).not.toHaveBeenCalled();

    rerender(<TagInput value={['work']} onChange={onChange} />);
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.keyDown(input, { key: 'Backspace' });
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  test('removes a tag with its button', () => {
    const onChange = jest.fn();
    render(<TagInput value={['a', 'b']} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove tag a' }));
    expect(onChange).toHaveBeenCalledWith(['b']);
  });
});

test('ColorPicker marks the selected colour and reports changes', () => {
  const onChange = jest.fn();
  render(<ColorPicker value="blue" onChange={onChange} />);
  expect(screen.getByRole('radio', { name: 'blue' })).toHaveAttribute('aria-checked', 'true');
  fireEvent.click(screen.getByRole('radio', { name: 'rose' }));
  expect(onChange).toHaveBeenCalledWith('rose');
});

test('EmptyState renders its message and action', () => {
  render(<EmptyState title="Nothing here" message="Write something" action={<button type="button">Go</button>} />);
  expect(screen.getByRole('heading', { name: 'Nothing here' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument();
});

describe('ProtectedRoute', () => {
  test('redirects guests to /login', () => {
    renderWithProviders(<ProtectedRoute />, { preloadedState: { auth: { user: null, status: 'guest', submitting: false, error: null } } });
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  test('shows a loader while the session is being checked', () => {
    renderWithProviders(<ProtectedRoute />, { preloadedState: { auth: { user: null, status: 'loading', submitting: false, error: null } } });
    expect(screen.getByRole('status')).toHaveTextContent(/Opening your notebook/);
  });
});
