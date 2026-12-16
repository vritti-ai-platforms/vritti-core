import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { SupplierLeEnrollmentsDomainService } from './supplier-le-enrollments.service';

beforeAll(() => Logger.overrideLogger(false));

const enrollment = {
  id: 'enr-1',
  supplierId: 'sup-1',
  legalEntityId: 'le-b',
  supplierCode: 'kompally-warehouse',
  supplierPartyId: 'party-a',
  preferredBankAccountId: null,
  preferredPaymentMethod: null,
};

// The enrollment rules over a stubbed repository; ownLegalEntityId is the supplier's site's legal entity, null for an
// outside supplier
function setup(ownLegalEntityId: string | null) {
  const repository = {
    findBySupplier: jest.fn().mockResolvedValue(enrollment),
    findInternalLegalEntityId: jest.fn().mockResolvedValue(ownLegalEntityId),
    update: jest.fn().mockResolvedValue(undefined),
  };
  const service = new SupplierLeEnrollmentsDomainService(repository as never);
  return { service, repository };
}

describe('SupplierLeEnrollmentsDomainService.update — transfer markup', () => {
  it('stores a markup on one of our sites supplying another legal entity', async () => {
    const { service, repository } = setup('le-a');
    await service.update({ supplierId: 'sup-1', transferMarkupPercent: 7.5 });
    expect(repository.update).toHaveBeenCalledWith('enr-1', { transferMarkupPercent: '7.50' });
  });

  it('refuses a markup on an outside supplier', async () => {
    const { service, repository } = setup(null);
    await expect(service.update({ supplierId: 'sup-1', transferMarkupPercent: 5 })).rejects.toMatchObject({
      status: 400,
      response: { label: 'Markup Not Allowed', errors: [{ field: 'transferMarkupPercent' }] },
    });
    expect(repository.update).not.toHaveBeenCalled();
  });

  it("refuses a markup at the site's own legal entity, whose transfers are at cost", async () => {
    const { service } = setup('le-b');
    await expect(service.update({ supplierId: 'sup-1', transferMarkupPercent: 5 })).rejects.toMatchObject({
      response: { label: 'Markup Not Allowed' },
    });
  });

  it('accepts no markup on any supplier without looking it up', async () => {
    const { service, repository } = setup(null);
    await service.update({ supplierId: 'sup-1', transferMarkupPercent: 0 });
    expect(repository.findInternalLegalEntityId).not.toHaveBeenCalled();
    expect(repository.update).toHaveBeenCalledWith('enr-1', { transferMarkupPercent: '0.00' });
  });
});
