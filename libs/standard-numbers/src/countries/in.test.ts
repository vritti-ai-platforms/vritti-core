import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { aadhaar, gstin, pan, panOfGstin } from './in.ts';

describe('GSTIN', () => {
  it('accepts real GSTINs, typed loosely', () => {
    assert.deepEqual(gstin.validate('36AAZFP5239K1ZD'), { valid: true, value: '36AAZFP5239K1ZD' });
    assert.deepEqual(gstin.validate(' 36bpnpl2271k2zh '), { valid: true, value: '36BPNPL2271K2ZH' });
  });

  it('refuses a wrong length, a bad pattern, an unknown state and a typo', () => {
    const short = gstin.validate('36AAZFP5239K1Z');
    assert.equal(!short.valid && short.error, 'LENGTH');
    assert.deepEqual(gstin.validate('3XAAZFP5239K1ZD'), {
      valid: false,
      error: 'FORMAT',
      message: 'Enter a GSTIN like 36AAZFP5239K1ZD',
    });
    assert.deepEqual(gstin.validate('40AAZFP5239K1ZD'), {
      valid: false,
      error: 'COMPONENT',
      message: '40 is not a GST state code',
    });
    const typo = gstin.validate('36AAZFP5239K1ZE');
    assert.equal(!typo.valid && typo.error, 'CHECKSUM');
  });

  it('names its state and the PAN inside it', () => {
    assert.equal(gstin.regionOf('36AAZFP5239K1ZD'), '36');
    assert.equal(gstin.regionOf('36AAZFP5239K1ZE'), null);
    assert.equal(panOfGstin('36AAZFP5239K1ZD'), 'AAZFP5239K');
  });
});

describe('PAN', () => {
  it('accepts a PAN and refuses a wrong shape', () => {
    assert.deepEqual(pan.validate('aazfp5239k'), { valid: true, value: 'AAZFP5239K' });
    assert.equal(pan.validate('AAZFP5239').valid, false);
    assert.equal(pan.validate('AAZF15239K').valid, false);
  });
});

describe('Aadhaar', () => {
  it('accepts its example and displays it in groups of four', () => {
    assert.deepEqual(aadhaar.validate(aadhaar.example), { valid: true, value: '234123412346' });
    assert.equal(aadhaar.format('234123412346'), '2341 2341 2346');
  });

  it('refuses a leading 0 or 1 and a typo', () => {
    const leading = aadhaar.validate('134123412346');
    assert.equal(!leading.valid && leading.error, 'FORMAT');
    const typo = aadhaar.validate('234123412347');
    assert.equal(!typo.valid && typo.error, 'CHECKSUM');
  });
});
