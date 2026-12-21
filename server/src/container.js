import { EventEmitter } from 'node:events';
import { createUserRepository } from './repositories/userRepository.js';
import { createNoteRepository } from './repositories/noteRepository.js';
import { createAuthService } from './services/authService.js';
import { createNoteService } from './services/noteService.js';
import { createUserService } from './services/userService.js';

/** Composition root: wires repositories -> services with their dependencies. */
export const buildContainer = ({ db, logger, jwt }) => {
  const events = new EventEmitter();
  const userRepository = createUserRepository({ db });
  const noteRepository = createNoteRepository({ db });
  return {
    events,
    services: {
      authService: createAuthService({ userRepository, logger, jwtSecret: jwt.secret, jwtExpiresIn: jwt.expiresIn }),
      noteService: createNoteService({ noteRepository, logger, events }),
      userService: createUserService({ userRepository, noteRepository, logger }),
    },
  };
};
