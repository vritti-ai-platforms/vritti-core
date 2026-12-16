// Multiplication table of the dihedral group D5
const MULTIPLY = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

// Permutation applied to a digit by its position from the right
const PERMUTE = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

const INVERSE = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9];

const ONLY_DIGITS = /^\d+$/;

// Runs the Verhoeff checksum over digits, the first position from the right taking the given offset
function verhoeffChecksum(digits: string, offset: number): number {
  if (!ONLY_DIGITS.test(digits)) throw new RangeError('Digits only');
  let check = 0;
  for (let i = 0; i < digits.length; i++) {
    const digit = Number(digits[digits.length - 1 - i]);
    check = MULTIPLY[check][PERMUTE[(i + offset) % 8][digit]];
  }
  return check;
}

// Returns the digit that completes a payload under the Verhoeff algorithm
export function verhoeffCheckDigit(payload: string): string {
  return String(INVERSE[verhoeffChecksum(payload, 1)]);
}

// Checks a value whose last digit is its Verhoeff check digit
export function isValidVerhoeff(value: string): boolean {
  return value.length > 1 && verhoeffChecksum(value, 0) === 0;
}
