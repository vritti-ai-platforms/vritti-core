import { compactNumber } from './compact.ts';
import { type NumberCheck, type NumberError, NumberErrorValues, type NumberFormat, type NumberKind } from './types.ts';

export interface NumberRefusal {
  error: NumberError;
  message?: string;
}

export interface FormatSpec {
  code: string;
  country: string | null;
  name: string;
  localName?: string;
  kinds: readonly NumberKind[];
  example: string;
  // Allowed lengths of the number without its prefix, after normalizing
  lengths: readonly number[];
  // Country prefix written before the number on documents, kept on the stored value
  prefix?: string;
  // Other prefixes people type before the number, dropped
  droppedPrefixes?: readonly string[];
  // Characters dropped as separators when they mean nothing in this format (default: spaces, dashes, dots, slashes,
  // colons and commas); a global pattern
  separators?: RegExp;
  // Rewrites the typed number into its full form (restores dropped leading zeros)
  normalize?(number: string): string;
  // The format's own rules, run after the length check on the number without its prefix
  check(number: string): NumberRefusal | null;
  // Groups the number for display, without its prefix
  display?(number: string): string;
}

// Builds a refusal of the given kind
export function fail(error: NumberError, message?: string): NumberRefusal {
  return { error, message };
}

// Tells whether a value is all digits
export function isDigits(value: string): boolean {
  return /^\d+$/.test(value);
}

// Remainder that is never negative, as tax authorities define their checks
export function mod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

// Sums each digit times its weight, position by position from the left
export function weightedSum(digits: string, weights: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < weights.length && i < digits.length; i++) sum += weights[i] * Number(digits[i]);
  return sum;
}

// Tells whether a year, month and day form a real calendar date
export function isValidDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

// Splits a typed value into the number without its prefix, dropping a prefix only when the rest has a valid length
function withoutPrefix(spec: FormatSpec, value: string): string {
  const compact = compactNumber(value, spec.separators);
  const normalize = spec.normalize ?? ((number: string) => number);
  for (const prefix of [spec.prefix, ...(spec.droppedPrefixes ?? [])]) {
    if (!prefix || !compact.startsWith(prefix)) continue;
    const rest = normalize(compact.slice(prefix.length));
    if (spec.lengths.includes(rest.length)) return rest;
  }
  return normalize(compact);
}

// Default wording for a refusal that brings no message of its own
function messageFor(spec: FormatSpec, error: NumberError): string {
  if (error === NumberErrorValues.CHECKSUM) {
    return `This ${spec.name} has a typo: its check character does not match the rest`;
  }
  return `Enter a ${spec.name} like ${spec.example}`;
}

// Makes a number format from its rules
export function defineFormat<Extra extends object = object>(spec: FormatSpec, extra?: Extra): NumberFormat & Extra {
  const prefix = spec.prefix ?? '';
  const format: NumberFormat = {
    code: spec.code,
    country: spec.country,
    name: spec.name,
    localName: spec.localName,
    kinds: spec.kinds,
    example: spec.example,
    maxLength: prefix.length + Math.max(...spec.lengths),

    // Tidies a typed number into its stored form, without checking it
    compact(value: string): string {
      return prefix + withoutPrefix(spec, value);
    },

    // Checks a number's length, then the format's own rules
    validate(value: string): NumberCheck {
      const number = withoutPrefix(spec, value);
      if (!spec.lengths.includes(number.length)) {
        return { valid: false, error: NumberErrorValues.LENGTH, message: messageFor(spec, NumberErrorValues.LENGTH) };
      }
      const refusal = spec.check(number);
      if (refusal) {
        return { valid: false, error: refusal.error, message: refusal.message ?? messageFor(spec, refusal.error) };
      }
      return { valid: true, value: prefix + number };
    },

    // Displays a number with its prefix and the format's grouping
    format(value: string): string {
      const number = withoutPrefix(spec, value);
      return prefix + (spec.display ? spec.display(number) : number);
    },
  };
  return Object.assign(format, extra);
}
