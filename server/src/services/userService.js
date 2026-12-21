import { AppError } from '../utils/AppError.js';
import { toPublicUser } from './authService.js';

export const createUserService = ({ userRepository, noteRepository, logger }) => ({
  async getProfile(userId) {
    const user = await userRepository.findById(userId);
    if (!user) throw AppError.notFound('User not found');
    const [stats, tags] = await Promise.all([noteRepository.statsForUser(userId), noteRepository.listTags(userId)]);
    return { user: toPublicUser(user), stats: { ...stats, tags: tags.length }, topTags: tags.slice(0, 5) };
  },

  async updateProfile(userId, changes) {
    const user = await userRepository.update(userId, changes);
    if (!user) throw AppError.notFound('User not found');
    logger.info({ userId, fields: Object.keys(changes) }, 'Profile updated');
    return toPublicUser(user);
  },
});
