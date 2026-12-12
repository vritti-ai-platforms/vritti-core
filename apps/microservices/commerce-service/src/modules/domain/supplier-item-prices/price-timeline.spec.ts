import { mostSpecificSpans, type RankedPeriod } from './price-timeline';

const price = (id: string, validFrom: string, validTo: string | null, rank = 1): RankedPeriod => ({
  id,
  validFrom,
  validTo,
  rank,
});

describe('mostSpecificSpans', () => {
  it('follows one price after another', () => {
    expect(mostSpecificSpans([price('a', '2027-01-01', '2027-03-31'), price('b', '2027-04-01', null)])).toEqual([
      { priceId: 'a', from: '2027-01-01', to: '2027-03-31' },
      { priceId: 'b', from: '2027-04-01', to: null },
    ]);
  });

  it("lets a site's own price take its days from the price for every site, which resumes after it", () => {
    expect(
      mostSpecificSpans([price('every', '2027-04-01', '2027-06-30', 1), price('site', '2027-05-01', '2027-05-31', 0)]),
    ).toEqual([
      { priceId: 'every', from: '2027-04-01', to: '2027-04-30' },
      { priceId: 'site', from: '2027-05-01', to: '2027-05-31' },
      { priceId: 'every', from: '2027-06-01', to: '2027-06-30' },
    ]);
  });

  it('leaves the days no price covers out', () => {
    expect(mostSpecificSpans([price('a', '2027-01-01', '2027-01-31'), price('b', '2027-03-01', '2027-03-31')])).toEqual(
      [
        { priceId: 'a', from: '2027-01-01', to: '2027-01-31' },
        { priceId: 'b', from: '2027-03-01', to: '2027-03-31' },
      ],
    );
  });

  it('takes the later start between equally specific prices', () => {
    expect(mostSpecificSpans([price('old', '2027-01-01', null), price('new', '2027-02-01', null)])).toEqual([
      { priceId: 'old', from: '2027-01-01', to: '2027-01-31' },
      { priceId: 'new', from: '2027-02-01', to: null },
    ]);
  });

  it("puts an MRP's own price before the site's own price for any MRP", () => {
    expect(
      mostSpecificSpans([
        price('site-any-mrp', '2027-01-01', null, 1),
        price('every-site-mrp', '2027-02-01', '2027-02-28', 0),
      ]),
    ).toEqual([
      { priceId: 'site-any-mrp', from: '2027-01-01', to: '2027-01-31' },
      { priceId: 'every-site-mrp', from: '2027-02-01', to: '2027-02-28' },
      { priceId: 'site-any-mrp', from: '2027-03-01', to: null },
    ]);
  });

  it('keeps an open price open after a closed more specific one inside it', () => {
    expect(
      mostSpecificSpans([price('every', '2027-01-01', null, 1), price('site', '2027-01-10', '2027-01-20', 0)]),
    ).toEqual([
      { priceId: 'every', from: '2027-01-01', to: '2027-01-09' },
      { priceId: 'site', from: '2027-01-10', to: '2027-01-20' },
      { priceId: 'every', from: '2027-01-21', to: null },
    ]);
  });
});
