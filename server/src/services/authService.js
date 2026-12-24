import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppError } from '../utils/AppError.js';

const SALT_ROUNDS = 12;

/** Strips secrets before a user object leaves the service layer. */
export const toPublicUser = ({ passwordHash: _omit, ...user }) => user;

export const createAuthService = ({ userRepository, logger, jwtSecret, jwtExpiresIn = '7d', saltRounds = SALT_ROUNDS }) => {
  const signToken = (user) => jwt.sign({ sub: user.id, email: user.email }, jwtSecret, { expiresIn: jwtExpiresIn });

  return {
    signToken,

    verifyToken(token) {
      return jwt.verify(token, jwtSecret);
    },

    async register({ name, email, password }) {
      const existing = await userRepository.findByEmail(email);
      if (existing) {
        logger.warn({ email }, 'Registration attempt with existing email');
        throw AppError.conflict('An account with this email already exists');
      }
      const passwordHash = await bcrypt.hash(password, saltRounds);
      const user = await userRepository.create({ name, email, passwordHash });
      logger.info({ userId: user.id }, 'User registered');
      return { user: toPublicUser(user), token: signToken(user) };
    },

    async login({ email, password }) {
      const user = await userRepository.findByEmail(email);
      // Compare against a dummy hash when the user is missing so timing does not reveal which emails exist.
      const hash = user?.passwordHash || '$2a$12$C6UzMDM.H6dfI/f/IKcEeO7f3e1wL7q2bG3Zx0R3lQ8mZJ2lF7a5e';
      const valid = await bcrypt.compare(password, hash);
      if (!user || !valid) {
        logger.warn({ email }, 'Failed login attempt');
        throw AppError.unauthorized('Incorrect email or password');
      }
      await userRepository.touchLastLogin(user.id);
      logger.info({ userId: user.id }, 'User logged in');
      return { user: toPublicUser(user), token: signToken(user) };
    },

    async getCurrentUser(userId) {
      const user = await userRepository.findById(userId);
      if (!user) throw AppError.unauthorized('Account no longer exists');
      return toPublicUser(user);
    },
  };
};
