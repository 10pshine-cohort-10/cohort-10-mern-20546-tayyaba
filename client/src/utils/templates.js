import { formatDate } from './format';

const task = (text = '') => `<li data-type="taskItem" data-checked="false"><p>${text}</p></li>`;
const tasks = (...items) => `<ul data-type="taskList">${items.map(task).join('')}</ul>`;

/** Starting points for a new note. Content is ordinary editor HTML, so it is saved like anything typed by hand. */
export const TEMPLATES = [
  {
    id: 'meeting',
    label: 'Meeting notes',
    description: 'Agenda, decisions, action items',
    color: 'blue',
    tags: ['meeting'],
    title: (date) => `Meeting notes: ${formatDate(date)}`,
    content: `<h2>Attendees</h2><ul><li><p></p></li></ul><h2>Agenda</h2><ol><li><p></p></li></ol><h2>Decisions</h2><ul><li><p></p></li></ul><h2>Action items</h2>${tasks('Owner: task, due date')}`,
  },
  {
    id: 'journal',
    label: 'Daily journal',
    description: 'Mood, highlights, tomorrow',
    color: 'amber',
    tags: ['journal'],
    title: (date) => `Journal: ${formatDate(date)}`,
    content: `<h2>How am I feeling?</h2><p></p><h2>Highlights of the day</h2><ul><li><p></p></li></ul><h2>Grateful for</h2><ul><li><p></p></li></ul><h2>Tomorrow I will</h2>${tasks('')}`,
  },
  {
    id: 'todo',
    label: 'To-do list',
    description: 'Top priorities and the rest',
    color: 'green',
    tags: ['todo'],
    title: (date) => `To-do: ${formatDate(date)}`,
    content: `<h2>Top priorities</h2>${tasks('', '', '')}<h2>If there is time</h2>${tasks('')}`,
  },
];

/** Fills a note from a template, keeping any title or tags the user has already entered. */
export const applyTemplate = (note, templateId, date = new Date()) => {
  const template = TEMPLATES.find((t) => t.id === templateId);
  if (!template) return note;
  return {
    ...note,
    title: note.title.trim() ? note.title : template.title(date),
    content: template.content,
    color: template.color,
    tags: note.tags.length ? note.tags : template.tags,
  };
};
