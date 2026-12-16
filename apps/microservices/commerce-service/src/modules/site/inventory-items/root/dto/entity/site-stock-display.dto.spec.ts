import type { DisplayUomQuantityDto } from '@domain/uom-conversions/dto/entity/display-uom-quantity.dto';
import { toSiteStockDisplay, upToMaxOf, withOrdersOf } from './site-stock-display.dto';

const toDisplay = (primaryUomQty: number): DisplayUomQuantityDto => ({
  primaryUomQty,
  displayUomQty: primaryUomQty / 10,
  wholeDisplayUomQty: Math.trunc(primaryUomQty / 10),
  remainderPrimaryUomQty: primaryUomQty % 10,
  displayUomSymbol: 'strip',
  primaryUomSymbol: 'tab',
  isPack: true,
  breakdown: [],
});

const noTransfers = { inTransit: 0, incomingTransferPrimaryQty: 0, committedPrimaryQty: 0 };

const location = (locationId: string, quantity: number) => ({
  locationId,
  locationName: locationId,
  locationPath: locationId,
  quantity,
  lotCount: 0,
  earliestExpiry: null,
});

describe('toSiteStockDisplay', () => {
  it('expresses the stock, the levels and how far the stock is from each level', () => {
    const display = toSiteStockDisplay(
      {
        onHand: 120,
        safetyStock: 50,
        reorderPoint: 200,
        maxStock: null,
        onPoPrimaryQty: 0,
        requestedPrimaryQty: 0,
        ...noTransfers,
      },
      toDisplay,
    );
    expect(display.onHand?.primaryUomQty).toBe(120);
    expect(display.safetyStockGap?.primaryUomQty).toBe(70);
    expect(display.reorderPointGap?.primaryUomQty).toBe(80);
    expect(display.maxStock).toBeNull();
    expect(display.maxStockGap).toBeNull();
    expect(display.locations).toEqual([]);
  });

  it('gives each location its stock alone and with the smaller locations after it', () => {
    const display = toSiteStockDisplay(
      {
        onHand: 0.6,
        safetyStock: null,
        reorderPoint: null,
        maxStock: null,
        onPoPrimaryQty: 0,
        requestedPrimaryQty: 0,
        ...noTransfers,
        locations: [location('a', 0.3), location('b', 0.2), location('c', 0.1)],
      },
      toDisplay,
    );
    expect(display.locations.map((entry) => entry.locationId)).toEqual(['a', 'b', 'c']);
    expect(display.locations.map((entry) => entry.quantity.primaryUomQty)).toEqual([0.3, 0.2, 0.1]);
    expect(display.locations.map((entry) => entry.withSmaller.primaryUomQty)).toEqual([0.6, 0.3, 0.1]);
  });

  it('expresses what is on order, where the stock lands with it and how much more reaches the maximum', () => {
    const display = toSiteStockDisplay(
      {
        onHand: 120,
        safetyStock: 50,
        reorderPoint: 200,
        maxStock: 500,
        onPoPrimaryQty: 100,
        requestedPrimaryQty: 30,
        ...noTransfers,
      },
      toDisplay,
    );
    expect(display.onPo.primaryUomQty).toBe(100);
    expect(display.requested.primaryUomQty).toBe(30);
    expect(display.onOrder.primaryUomQty).toBe(130);
    expect(display.withOrders.primaryUomQty).toBe(250);
    expect(display.upToMax?.primaryUomQty).toBe(250);
  });

  it('never lets the quantity up to the maximum fall below 0, and leaves it out without a maximum', () => {
    const over = {
      onHand: 400,
      safetyStock: null,
      reorderPoint: 200,
      maxStock: 500,
      onPoPrimaryQty: 200,
      ...noTransfers,
    };
    expect(toSiteStockDisplay({ ...over, requestedPrimaryQty: 0 }, toDisplay).upToMax?.primaryUomQty).toBe(0);
    const manual = {
      onHand: 10,
      safetyStock: null,
      reorderPoint: null,
      maxStock: null,
      onPoPrimaryQty: 5,
      ...noTransfers,
    };
    expect(toSiteStockDisplay({ ...manual, requestedPrimaryQty: 0 }, toDisplay).upToMax).toBeNull();
  });

  it('nets what the site committed on transfers it supplies off where its stock lands', () => {
    const stock = {
      onHand: 30,
      safetyStock: 10,
      reorderPoint: 40,
      maxStock: 100,
      onPoPrimaryQty: 20,
      requestedPrimaryQty: 0,
      ...noTransfers,
      committedPrimaryQty: 25,
    };
    expect(withOrdersOf(stock).toNumber()).toBe(25);
    expect(upToMaxOf(stock)).toBe(75);
    const display = toSiteStockDisplay(stock, toDisplay);
    expect(display.committed.primaryUomQty).toBe(25);
    expect(display.onOrder.primaryUomQty).toBe(20);
    expect(display.upToMax?.primaryUomQty).toBe(75);
  });

  it('counts what is still coming on transfers as on order, transit included, without adding transit again', () => {
    const display = toSiteStockDisplay(
      {
        onHand: 30,
        safetyStock: null,
        reorderPoint: 40,
        maxStock: 100,
        onPoPrimaryQty: 20,
        requestedPrimaryQty: 5,
        inTransit: 15,
        incomingTransferPrimaryQty: 40,
        committedPrimaryQty: 0,
      },
      toDisplay,
    );
    expect(display.inTransit.primaryUomQty).toBe(15);
    expect(display.incomingTransfer.primaryUomQty).toBe(40);
    expect(display.onOrder.primaryUomQty).toBe(65);
    expect(display.withOrders.primaryUomQty).toBe(95);
    expect(display.upToMax?.primaryUomQty).toBe(5);
  });
});
