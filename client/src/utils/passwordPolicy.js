const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

const COMMON_WEAK_PASSWORDS = new Set([
  'password',
  'password123',
  'password@123',
  '12345678',
  'qwerty123',
  'welcome@123',
  'changeme@123',
]);

/**
 * Evaluate password strength against Campus Nexus password policy.
 * Returns rule checklist, 0..4 strength score, validity flag, common-password flag, and guidance message.
 */
export const evaluatePassword = (password) => {
  const value = typeof password === 'string' ? password : '';
  const lengthMet =
    value.length >= MIN_PASSWORD_LENGTH && value.length <= MAX_PASSWORD_LENGTH;
  const caseMet = /[a-z]/.test(value) && /[A-Z]/.test(value);
  const numberMet = /\d/.test(value);
  const symbolMet = /[^A-Za-z0-9\s]/.test(value);

  const normalized = value.trim().toLowerCase();
  const isCommon = normalized.length > 0 && COMMON_WEAK_PASSWORDS.has(normalized);

  const rules = [
    { id: 'length', label: '8–128 characters', met: lengthMet },
    { id: 'case', label: 'Uppercase & lowercase letters', met: caseMet },
    { id: 'number', label: 'At least one number', met: numberMet },
    { id: 'symbol', label: 'At least one symbol (!@#$...)', met: symbolMet },
  ];

  const metCount = rules.filter((rule) => rule.met).length;

  let score = 0;
  if (value.length > 0) {
    if (isCommon) {
      score = 1;
    } else if (!lengthMet) {
      score = Math.min(metCount, 2);
    } else {
      score = metCount;
    }
  }

  const isValid = lengthMet && caseMet && numberMet && symbolMet && !isCommon;

  let message = '';
  if (!isValid) {
    if (value.length === 0) {
      message = 'Please enter a password.';
    } else if (isCommon) {
      message =
        'This password is too common and easily guessed. Please choose a more unique password.';
    } else if (value.length < MIN_PASSWORD_LENGTH) {
      message = `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
    } else if (value.length > MAX_PASSWORD_LENGTH) {
      message = `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`;
    } else if (!caseMet) {
      message = 'Password must include both uppercase and lowercase letters.';
    } else if (!numberMet) {
      message = 'Password must include at least one number.';
    } else if (!symbolMet) {
      message = 'Password must include at least one symbol (such as !@#$%).';
    }
  }

  return {
    rules,
    score,
    isValid,
    isCommon,
    message,
  };
};

export const validatePasswordStrength = evaluatePassword;

export default evaluatePassword;
