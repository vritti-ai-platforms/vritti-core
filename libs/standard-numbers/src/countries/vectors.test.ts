import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { numberFormat } from '../index.ts';

// Real numbers published as test data by the python-stdnum project: valid ones per country, invalid ones per error
interface Vectors {
  valid: Record<string, string[]>;
  invalid: Record<string, string[]>;
  invalidAny: string[];
  lei: string[];
  more: { country: string; code: string; numbers: string[] }[];
  identifiers: { country: string; code: string; valid: string[]; invalid: string[] }[];
}
const vectors = JSON.parse(readFileSync(join(process.cwd(), 'test/vectors.json'), 'utf8')) as Vectors;

// Invalid only by python-stdnum's separator rules: commas are dropped here like any other separator
const ACCEPTED_SEPARATOR_CASES = new Set(['BE 0220,764.971']);

// Country of a number written with its VAT prefix; Greece writes EL
function countryOf(number: string): string {
  const prefix = number.trim().slice(0, 2).toUpperCase();
  return prefix === 'EL' ? 'GR' : prefix;
}

// Returns the numbers a format refuses, with the reason
function refused(country: string, code: string, numbers: string[]): string[] {
  const format = numberFormat(country, code);
  assert.ok(format, `No ${code} format for ${country}`);
  return numbers.flatMap((number) => {
    const check = format.validate(number);
    return check.valid ? [] : [`${number}: ${check.error}`];
  });
}

describe('published test numbers', () => {
  for (const [country, numbers] of Object.entries(vectors.valid)) {
    it(`accepts every valid ${country} VAT number (${numbers.length})`, () => {
      assert.deepEqual(refused(country, 'VAT', numbers), []);
    });
  }

  for (const { country, code, numbers } of vectors.more) {
    it(`accepts every valid ${country} ${code} (${numbers.length})`, () => {
      assert.deepEqual(refused(country, code, numbers), []);
    });
  }

  it('accepts every valid LEI', () => {
    assert.deepEqual(refused('IN', 'LEI', vectors.lei), []);
  });

  it('stores each valid number in a form that validates to itself', () => {
    for (const [country, numbers] of Object.entries(vectors.valid)) {
      const format = numberFormat(country, 'VAT');
      for (const number of numbers) {
        const first = format?.validate(number);
        assert.ok(first?.valid);
        assert.deepEqual(format?.validate(first.value), first);
      }
    }
  });

  for (const [error, numbers] of Object.entries({ ...vectors.invalid, OTHER: vectors.invalidAny })) {
    it(`refuses every invalid EU number of the ${error} list`, () => {
      const accepted = numbers.filter((number) => {
        if (ACCEPTED_SEPARATOR_CASES.has(number)) return false;
        const format = numberFormat(countryOf(number), 'VAT');
        return format ? format.validate(number).valid : false;
      });
      assert.deepEqual(accepted, []);
    });
  }

  for (const { country, code, valid, invalid } of vectors.identifiers) {
    it(`accepts every valid ${country} ${code} (${valid.length}) and refuses every invalid one (${invalid.length})`, () => {
      const format = numberFormat(country, code);
      assert.ok(format, `No ${code} format for ${country}`);
      assert.deepEqual(refused(country, code, valid), []);
      assert.deepEqual(
        invalid.filter((number) => format.validate(number).valid),
        [],
      );
    });

    it(`displays every valid ${country} ${code} in a form that checks to the same number`, () => {
      const format = numberFormat(country, code);
      for (const number of valid) {
        const first = format?.validate(number);
        assert.ok(first?.valid);
        assert.deepEqual(format?.validate(format.format(first.value)), first);
      }
    });
  }
});
