import sinon from 'sinon';
import pino from 'pino';

export const silentLogger = () => pino({ level: 'silent' });

export const mockRes = () => {
  const res = {};
  res.status = sinon.stub().returns(res);
  res.json = sinon.stub().returns(res);
  res.end = sinon.stub().returns(res);
  res.cookie = sinon.stub().returns(res);
  res.clearCookie = sinon.stub().returns(res);
  res.setHeader = sinon.stub().returns(res);
  return res;
};

export const sampleNote = (overrides = {}) => ({
  id: 1, userId: 7, title: 'Groceries', content: '<p>Milk</p>', excerpt: 'Milk', color: 'violet',
  isPinned: false, tags: ['home'], wordCount: 1, createdAt: new Date('2026-01-01'), updatedAt: new Date('2026-01-02'),
  ...overrides,
});
