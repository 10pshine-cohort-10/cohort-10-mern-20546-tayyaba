const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Client-side checks that mirror the API's Zod rules, so users get instant feedback. */
export const validateLogin = ({ email = '', password = '' }) => {
  const errors = {};
  if (!EMAIL.test(email.trim())) errors.email = 'Please enter a valid email address';
  if (!password) errors.password = 'Password is required';
  return errors;
};

export const validateSignup = ({ name = '', email = '', password = '', confirm = '' }) => {
  const errors = {};
  if (name.trim().length < 2) errors.name = 'Name must be at least 2 characters';
  if (!EMAIL.test(email.trim())) errors.email = 'Please enter a valid email address';
  if (password.length < 8) errors.password = 'Password must be at least 8 characters';
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.password = 'Use at least one letter and one number';
  if (confirm !== password) errors.confirm = 'Passwords do not match';
  return errors;
};

/** 0-4 score used by the password strength meter. */
export const passwordStrength = (password = '') => {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;
  return score;
};

/** Turns API field details `[{ field, message }]` into `{ field: message }`. */
export const detailsToErrors = (details = []) =>
  details.reduce((acc, { field, message }) => ({ ...acc, [field]: acc[field] || message }), {});
