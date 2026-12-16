const ONLY_DIGITS = /^\d+$/;
const DIGITS_AND_LETTERS = /^[0-9A-Z]+$/;

// Checks digits whose last digit completes them under ISO 7064 Mod 11, 10
export function isValidMod11_10(digits: string): boolean {
  if (!ONLY_DIGITS.test(digits)) return false;
  let check = 5;
  for (const digit of digits) check = ((((check || 10) * 2) % 11) + Number(digit)) % 10;
  return check === 1;
}

// Returns a value's remainder modulo 97 with each letter read as its two-digit number (A = 10 … Z = 35)
function mod97(value: string): number {
  let remainder = 0;
  for (const character of value) {
    const code = Number.parseInt(character, 36);
    remainder = code >= 10 ? (remainder * 100 + code) % 97 : (remainder * 10 + code) % 97;
  }
  return remainder;
}

// Checks a value whose last two digits complete it under ISO 7064 Mod 97, 10
export function isValidMod97_10(value: string): boolean {
  return DIGITS_AND_LETTERS.test(value) && mod97(value) === 1;
}

// Returns the two check digits that complete a value under ISO 7064 Mod 97, 10
export function mod97_10CheckDigits(value: string): string {
  return String(98 - mod97(`${value}00`)).padStart(2, '0');
}
