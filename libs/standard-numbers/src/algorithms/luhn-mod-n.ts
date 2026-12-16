export const DIGITS = '0123456789';
export const DIGITS_AND_LETTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// Weighted sum of the Luhn mod N algorithm: from the right, every other character doubled, the product's base-N
// digits added
function luhnSum(value: string, alphabet: string, doubleFirst: boolean): number {
  const n = alphabet.length;
  let double = doubleFirst;
  let sum = 0;
  for (let i = value.length - 1; i >= 0; i--) {
    const codePoint = alphabet.indexOf(value[i]);
    if (codePoint < 0) throw new RangeError(`'${value[i]}' is not one of ${alphabet}`);
    const addend = double ? codePoint * 2 : codePoint;
    sum += Math.floor(addend / n) + (addend % n);
    double = !double;
  }
  return sum;
}

// Returns the Luhn mod N checksum of a value that ends in its check character: 0 when it is valid
export function luhnModNChecksum(value: string, alphabet: string): number {
  return luhnSum(value, alphabet, false) % alphabet.length;
}

// Returns the character that completes a payload under Luhn mod N (Luhn itself when the alphabet is the digits)
export function luhnModNCheckCharacter(payload: string, alphabet: string): string {
  const n = alphabet.length;
  return alphabet[(n - (luhnSum(payload, alphabet, true) % n)) % n];
}

// Checks a value whose last character is its Luhn mod N check character
export function isValidLuhnModN(value: string, alphabet: string): boolean {
  return value.length > 1 && luhnModNChecksum(value, alphabet) === 0;
}

// Checks a run of digits whose last digit is its Luhn check digit
export function isValidLuhn(value: string): boolean {
  return isValidLuhnModN(value, DIGITS);
}
