import 'reflect-metadata';
import { SupplierEnrollmentSelectModeValues } from '@domain/supplier-enrollments/dto/request/supplier-enrollment-select-query.dto';
import type { SupplierEnrollmentsDomainService } from '@domain/supplier-enrollments/services/supplier-enrollments.service';
import type { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import type { SupplierPickerPricesService } from '@/modules/site/purchasing-rules/services/supplier-picker-prices.service';
import { SiteSuppliersService } from './site-suppliers.service';

const page = { options: [{ value: 'sup-1', label: 'Acme' }], hasMore: false };

function setup() {
  const enrollments = {
    findSuppliersForSelect: jest.fn().mockResolvedValue(page),
    findPricedSuppliersForSelect: jest.fn().mockResolvedValue(page),
  };
  const rules = { findSupplierPicker: jest.fn().mockResolvedValue({ itemIds: ['item-1'], onlySupplying: true }) };
  const prices = { withItemPrice: jest.fn().mockResolvedValue({ ...page, priced: true }) };
  const service = new SiteSuppliersService(
    enrollments as unknown as SupplierEnrollmentsDomainService,
    rules as unknown as PurchasingRulesService,
    prices as unknown as SupplierPickerPricesService,
  );
  return { service, enrollments, rules, prices };
}

describe('SiteSuppliersService.findForSelect', () => {
  it('lists the suppliers by the site rules in plain mode', async () => {
    const { service, enrollments } = setup();
    await service.findForSelect('le-1', 'site-1', {
      mode: SupplierEnrollmentSelectModeValues.PLAIN,
      enrollmentStatus: 'ENROLLED',
      supplyingInventoryItemIds: ['item-1'],
    });
    expect(enrollments.findSuppliersForSelect).toHaveBeenCalledWith('le-1', expect.anything(), {
      enrollmentStatus: 'ENROLLED',
      activeOnly: undefined,
      supplyingInventoryItemIds: ['item-1'],
      onlySupplying: true,
    });
  });

  it('prices the suppliers in priced mode only when itemPrice is asked for', async () => {
    const { service, enrollments, prices } = setup();
    const priced = {
      mode: SupplierEnrollmentSelectModeValues.PRICED,
      pricedItemId: 'item-1',
      pricedUomId: 'uom-1',
    } as const;
    await service.findForSelect('le-1', 'site-1', priced);
    expect(enrollments.findPricedSuppliersForSelect).toHaveBeenCalledWith(
      'le-1',
      expect.anything(),
      expect.objectContaining({ pricedItemId: 'item-1' }),
    );
    expect(prices.withItemPrice).not.toHaveBeenCalled();
    await service.findForSelect('le-1', 'site-1', { ...priced, additionalKeys: 'code,itemPrice' });
    expect(prices.withItemPrice).toHaveBeenCalledWith(page, 'item-1', 'uom-1', 'site-1');
  });
});
