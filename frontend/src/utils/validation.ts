export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s\-()]/g, '');
  return /^\+?\d{10,13}$/.test(cleaned);
}

export function isValidEmailOrPhone(value: string): boolean {
  const trimmed = value.trim();
  return isValidEmail(trimmed) || isValidPhone(trimmed);
}

export function isStrongEnoughPassword(password: string): boolean {
  const length = password.trim().length;
  return length >= 8 && length <= 128;
}

export function isPositiveNumber(value: string | number): boolean {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) && num > 0;
}

export function isNonNegativeNumber(value: string | number): boolean {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) && num >= 0;
}

export function isFutureOrTodayDate(dateStr: string): boolean {
  if (!dateStr) return false;
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return target >= today;
}

export type ValidationErrors<T extends string> = Partial<Record<T, string>>;

