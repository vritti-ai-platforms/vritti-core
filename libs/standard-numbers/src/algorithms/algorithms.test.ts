import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isValidMod11_10, isValidMod97_10, mod97_10CheckDigits } from './iso7064.ts';
import { DIGITS, isValidLuhnModN, luhnModNCheckCharacter } from './luhn-mod-n.ts';
import { isValidVerhoeff, verhoeffCheckDigit } from './verhoeff.ts';

describe('Luhn mod N', () => {
  it('matches Luhn over digits (the ISO/IEC 7812 example 7992739871 → 3)', () => {
    assert.equal(luhnModNCheckCharacter('7992739871', DIGITS), '3');
    assert.equal(isValidLuhnModN('79927398713', DIGITS), true);
    assert.equal(isValidLuhnModN('79927398714', DIGITS), false);
  });

  it('refuses a character outside the alphabet', () => {
    assert.throws(() => isValidLuhnModN('12A4', DIGITS), RangeError);
  });
});

describe('Verhoeff', () => {
  it('matches the published examples (236 → 3, 12345 → 1)', () => {
    assert.equal(verhoeffCheckDigit('236'), '3');
    assert.equal(verhoeffCheckDigit('12345'), '1');
    assert.equal(isValidVerhoeff('2363'), true);
    assert.equal(isValidVerhoeff('123451'), true);
  });

  it('catches a changed digit and swapped neighbours', () => {
    assert.equal(isValidVerhoeff('2364'), false);
    assert.equal(isValidVerhoeff('2633'), false);
  });
});

describe('ISO 7064', () => {
  it('Mod 11, 10 matches the standard examples (79462 → 3, 00200667308 → 5)', () => {
    assert.equal(isValidMod11_10('794623'), true);
    assert.equal(isValidMod11_10('002006673085'), true);
    assert.equal(isValidMod11_10('794624'), false);
  });

  it('Mod 97, 10 matches the standard examples', () => {
    assert.equal(mod97_10CheckDigits('99991234567890121414'), '90');
    assert.equal(isValidMod97_10('9999123456789012141490'), true);
    assert.equal(isValidMod97_10('9999123456789012141491'), false);
  });
});
