import { describe, expect, it } from '@jest/globals';
import { listingFiltersFromSearchParams, listingFiltersToSearchParams } from './catalog-filters.js';

describe('listing filters in a page address', () => {
  it('reads picked values, a number range and a date range, leaving the page keys alone', () => {
    const params = new URLSearchParams(
      'brand=desi-taakat,other&pack-size=0.25..1&best-before=2027-01-01..2027-06-30&vegetarian=true&page=2&sort=NEWEST',
    );
    expect(listingFiltersFromSearchParams(params)).toEqual([
      { code: 'brand', values: ['desi-taakat', 'other'] },
      { code: 'pack-size', min: '0.25', max: '1' },
      { code: 'best-before', from: '2027-01-01', to: '2027-06-30' },
      { code: 'vegetarian', values: ['true'] },
    ]);
  });

  it('keeps an open end open', () => {
    expect(listingFiltersFromSearchParams({ 'pack-size': '..0.5', 'best-before': '2027-01-01..' })).toEqual([
      { code: 'pack-size', max: '0.5' },
      { code: 'best-before', from: '2027-01-01' },
    ]);
  });

  it('writes what it reads back', () => {
    const selections = [
      { code: 'brand', values: ['desi-taakat', 'other'] },
      { code: 'pack-size', min: '0.25', max: '1' },
      { code: 'best-before', from: '2027-01-01' },
    ];
    expect(listingFiltersFromSearchParams(listingFiltersToSearchParams(selections))).toEqual(selections);
  });

  it('writes yes or no as the value key the server matches', () => {
    expect(listingFiltersToSearchParams([{ code: 'vegetarian', is: true }]).toString()).toBe('vegetarian=true');
  });
});
