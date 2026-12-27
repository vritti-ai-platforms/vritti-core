import 'reflect-metadata';
import type { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { SupplierSelectModeValues } from '../dto/request/suppliers-select-query.dto';
import { PurchasingPickersService } from './purchasing-pickers.service';

function setup() {
  const findForSelect = jest.fn().mockResolvedValue({ options: [], hasMore: false });
  const none = {} as never;
  const service = new PurchasingPickersService(
    none,
    none,
    { findForSelect } as unknown as SuppliersDomainService,
    none,
    none,
    none,
    none,
    none,
    none,
  );
  return { service, findForSelect };
}

const query = { mode: SupplierSelectModeValues.ENROLLABLE } as never;

describe('PurchasingPickersService.findSuppliers, enrollable', () => {
  it('leaves out what a purchasing organization has enrolled', async () => {
    const { service, findForSelect } = setup();
    await service.findSuppliers(query, [], { purchasingOrgId: 'porg-1', legalEntityId: '', siteId: '' });
    expect(findForSelect).toHaveBeenCalledWith(query, {
      activeOnly: true,
      notEnrolledIn: { purchasingOrganizationId: 'porg-1' },
    });
  });

  it("leaves out what a legal entity has enrolled, in the legal entity's own workspace", async () => {
    const { service, findForSelect } = setup();
    await service.findSuppliers(query, [], { purchasingOrgId: '', legalEntityId: 'le-1', siteId: '' });
    expect(findForSelect).toHaveBeenCalledWith(query, { activeOnly: true, notEnrolledIn: { legalEntityId: 'le-1' } });
  });

  it('refuses a site workspace, where no supplier is enrolled', () => {
    const { service } = setup();
    expect(() =>
      service.findSuppliers(query, [], { purchasingOrgId: '', legalEntityId: 'le-1', siteId: 'site-1' }),
    ).toThrow(expect.objectContaining({ response: expect.objectContaining({ label: 'Not an Enrolling Workspace' }) }));
  });
});
