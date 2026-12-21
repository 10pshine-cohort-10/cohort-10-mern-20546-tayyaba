import { expect } from 'chai';
import sinon from 'sinon';
import bcrypt from 'bcryptjs';
import { createAuthService, toPublicUser } from '../../../src/services/authService.js';
import { silentLogger } from '../../helpers.js';

describe('authService', () => {
  let userRepository;
  let service;
  const user = { id: 1, name: 'Sara', email: 'sara@test.dev', passwordHash: bcrypt.hashSync('secret123', 4) };

  beforeEach(() => {
    userRepository = { findByEmail: sinon.stub(), findById: sinon.stub(), create: sinon.stub(), touchLastLogin: sinon.stub() };
    service = createAuthService({ userRepository, logger: silentLogger(), jwtSecret: 'test', saltRounds: 4 });
  });

  it('removes the password hash from public users', () => {
    expect(toPublicUser(user)).not.to.have.property('passwordHash');
  });

  describe('register', () => {
    it('hashes the password and returns a token', async () => {
      userRepository.findByEmail.resolves(null);
      userRepository.create.callsFake(async (data) => ({ id: 2, ...data }));
      const { user: created, token } = await service.register({ name: 'New', email: 'n@test.dev', password: 'secret123' });
      const stored = userRepository.create.firstCall.args[0];
      expect(stored.passwordHash).to.not.equal('secret123');
      expect(await bcrypt.compare('secret123', stored.passwordHash)).to.equal(true);
      expect(created).not.to.have.property('passwordHash');
      expect(service.verifyToken(token).sub).to.equal(2);
    });

    it('rejects duplicate emails with 409', async () => {
      userRepository.findByEmail.resolves(user);
      try {
        await service.register({ name: 'X', email: user.email, password: 'secret123' });
        expect.fail('should throw');
      } catch (err) {
        expect(err.statusCode).to.equal(409);
      }
      expect(userRepository.create.called).to.equal(false);
    });
  });

  describe('login', () => {
    it('returns a token for valid credentials and records the login', async () => {
      userRepository.findByEmail.resolves(user);
      const { token } = await service.login({ email: user.email, password: 'secret123' });
      expect(service.verifyToken(token).email).to.equal(user.email);
      expect(userRepository.touchLastLogin.calledWith(1)).to.equal(true);
    });

    it('rejects a wrong password with a generic message', async () => {
      userRepository.findByEmail.resolves(user);
      try {
        await service.login({ email: user.email, password: 'wrong' });
        expect.fail('should throw');
      } catch (err) {
        expect(err.statusCode).to.equal(401);
        expect(err.message).to.equal('Incorrect email or password');
      }
    });

    it('rejects unknown emails with the same message', async () => {
      userRepository.findByEmail.resolves(null);
      try {
        await service.login({ email: 'ghost@test.dev', password: 'x' });
        expect.fail('should throw');
      } catch (err) {
        expect(err.message).to.equal('Incorrect email or password');
      }
    });
  });

  it('throws 401 when the current user no longer exists', async () => {
    userRepository.findById.resolves(null);
    try {
      await service.getCurrentUser(9);
      expect.fail('should throw');
    } catch (err) {
      expect(err.statusCode).to.equal(401);
    }
  });

  it('rejects tampered tokens', () => {
    const token = service.signToken(user);
    expect(() => service.verifyToken(`${token}x`)).to.throw();
  });
});
