import 'reflect-metadata';
import type { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { OrgInternalSuppliersService } from './org-internal-suppliers.service';

const dto = {
  siteId: 'site-1',
  siteCode: 'mdl-wh',
  legalEntityId: 'le-1',
  partyId: 'party-le-1',
  notes: null,
  purchasingBlocked: false,
  postingBlocked: false,
  isActive: true,
};

function serviceWith(legalEntityPartyId: string) {
  const createInternal = jest.fn().mockResolvedValue({ id: 'sup-1', code: 'mdl-wh' });
  const service = new OrgInternalSuppliersService(
    { createInternal } as unknown as SuppliersDomainService,
    { requireLegalEntityPartyId: jest.fn().mockResolvedValue(legalEntityPartyId) } as unknown as PartiesDomainService,
  );
  return { service, createInternal };
}

describe('OrgInternalSuppliersService', () => {
  it("makes the site a supplier under its code, its party the legal entity's company picked", async () => {
    const { service, createInternal } = serviceWith('party-le-1');
    await service.createInternal(dto);
    expect(createInternal).toHaveBeenCalledWith({
      siteId: 'site-1',
      code: 'mdl-wh',
      partyId: 'party-le-1',
      notes: null,
      purchasingBlocked: false,
      postingBlocked: false,
      isActive: true,
    });
  });

  it("refuses a site of another legal entity than the company's", async () => {
    const { service, createInternal } = serviceWith('party-le-2');
    await expect(service.createInternal(dto)).rejects.toMatchObject({
      response: expect.objectContaining({ errors: [{ field: 'siteId', message: 'Not a site of this company' }] }),
    });
    expect(createInternal).not.toHaveBeenCalled();
  });
});
