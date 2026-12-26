const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,253}\.[A-Za-z]{2,}$/;

export class ValidationError extends Error {
  constructor(message, field) {
    super(message);
    this.status = 400;
    this.field = field;
  }
}

export function requireString(value, field, { min = 1, max = 200 } = {}) {
  if (typeof value !== "string") throw new ValidationError(`${field} is required.`, field);
  const trimmed = value.trim();
  if (trimmed.length < min) throw new ValidationError(`${field} must be at least ${min} characters.`, field);
  if (trimmed.length > max) throw new ValidationError(`${field} must be at most ${max} characters.`, field);
  return trimmed;
}

export function requireEmail(value, field = "email") {
  const email = requireString(value, field, { min: 3, max: 254 });
  if (!EMAIL_RE.test(email)) throw new ValidationError("Enter a valid email address.", field);
  return email.toLowerCase();
}

export function requirePassword(value, field = "password") {
  if (typeof value !== "string") throw new ValidationError("Password is required.", field);
  if (value.length < 8) throw new ValidationError("Password must be at least 8 characters.", field);
  if (value.length > 128) throw new ValidationError("Password must be at most 128 characters.", field);
  return value;
}

export function requireEnum(value, field, allowed) {
  if (!allowed.includes(value)) {
    throw new ValidationError(`${field} must be one of: ${allowed.join(", ")}.`, field);
  }
  return value;
}

export function requireId(value, field = "id") {
  if (typeof value !== "string" || !/^[0-9a-f-]{36}$/i.test(value)) {
    throw new ValidationError(`${field} is not a valid identifier.`, field);
  }
  return value;
}
