import { expect } from 'chai';
import { AppError } from '../../../src/utils/AppError.js';
import { sanitizeRichText, toPlainText } from '../../../src/utils/html.js';
import { asyncHandler } from '../../../src/utils/asyncHandler.js';

describe('utils', () => {
  describe('AppError', () => {
    it('maps status codes to error codes', () => {
      expect(AppError.notFound().code).to.equal('NOT_FOUND');
      expect(AppError.conflict('x').statusCode).to.equal(409);
      expect(new AppError('boom').code).to.equal('INTERNAL_ERROR');
    });

    it('carries validation details', () => {
      const err = AppError.validation([{ field: 'title', message: 'Required' }]);
      expect(err.statusCode).to.equal(422);
      expect(err.details).to.have.length(1);
      expect(err.isOperational).to.equal(true);
    });
  });

  describe('sanitizeRichText', () => {
    it('strips scripts and inline event handlers', () => {
      const out = sanitizeRichText('<p onclick="x()">Hi<script>alert(1)</script></p><img src=x onerror=alert(1)>');
      expect(out).to.equal('<p>Hi</p>');
    });

    it('keeps formatting and hardens links', () => {
      const out = sanitizeRichText('<h2>T</h2><strong>b</strong><a href="https://x.dev">l</a><a href="javascript:alert(1)">bad</a>');
      expect(out).to.contain('<h2>T</h2><strong>b</strong>');
      expect(out).to.contain('rel="noopener noreferrer nofollow"');
      expect(out).not.to.contain('javascript:');
    });
  });

  describe('toPlainText', () => {
    it('flattens html into searchable text', () => {
      expect(toPlainText('<h1>Title</h1><p>Hello &amp; <b>world</b></p><ul><li>a</li><li>b</li></ul>')).to.equal('Title Hello & world a b');
    });
    it('handles empty input', () => {
      expect(toPlainText()).to.equal('');
    });
  });

  describe('asyncHandler', () => {
    it('forwards rejected promises to next()', async () => {
      const err = new Error('fail');
      let received;
      await asyncHandler(async () => { throw err; })({}, {}, (e) => { received = e; });
      expect(received).to.equal(err);
    });
  });
});
