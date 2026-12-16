import 'reflect-metadata';
import type { TransferSiteContextDto } from '@domain/stock-transfers/dto/request/transfer-site-context.dto';
import type { StockTransferRow } from '@domain/stock-transfers/repositories/stock-transfers.repository';
import { StockTransfersDomainService } from '@domain/stock-transfers/services/stock-transfers.service';
import { Logger } from '@nestjs/common';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { PurchaseTypeValues, StockTransferStatusValues } from '@/db/schema';
import { StockTransfersRootService } from './stock-transfers-root.service';

beforeAll(() => Logger.overrideLogger(false));

const headers = {
  siteId: 'site-receive',
  legalEntityId: 'le-1',
  userId: 'user-1',
  purchasingOrgIds: 'po-1',
} as NatsHeaders;

const progress = { requestedQty: 0, issuedQty: 0, receivedQty: 0, writtenOffQty: 0, cancelledQty: 0 };

const transferRow = (overrides: Partial<StockTransferRow> = {}): StockTransferRow =>
  ({
    id: 'st-1',
    transferNumber: 'ST-202612-0001',
    status: StockTransferStatusValues.DRAFT,
    siteId: 'site-receive',
    supplyingSiteId: 'site-supply',
    itemCount: 1,
    progress,
    ...overrides,
  }) as StockTransferRow;

const context = (siteId: string, registrationId: string | null): TransferSiteContextDto => ({
  siteId,
  legalEntityId: 'le-1',
  currencyCode: 'INR',
  countryCode: 'IN',
  fiscalYearStartMonth: 4,
  registrationId,
  address: { address: null, city: null, state: null, postalCode: null, country: null },
  stateJurisdictionId: null,
});

// The service over the real transfer rules, with the repositories stubbed
function setup({
  transfer = transferRow(),
  internal = { siteId: 'site-supply', legalEntityId: 'le-1' },
  enrollment = { purchaseType: PurchaseTypeValues.STOCK_TRANSFER, isActive: true, purchasingBlocked: false },
  updated = true,
}: {
  transfer?: StockTransferRow;
  internal?: { siteId: string; legalEntityId: string } | null;
  enrollment?: { purchaseType: string; isActive: boolean; purchasingBlocked: boolean };
  updated?: boolean;
} = {}) {
  const repository = {
    findOpenDraft: jest.fn().mockResolvedValue(undefined),
    generateTransferNumber: jest.fn().mockResolvedValue('ST-202612-0002'),
    create: jest.fn().mockImplementation(async (input) => ({ id: 'st-new', ...input })),
    findEnrollment: jest.fn().mockResolvedValue(enrollment),
    findDetail: jest.fn().mockResolvedValue(transfer),
    updateInStatus: jest.fn().mockResolvedValue(updated),
  };
  const transfersService = new StockTransfersDomainService(repository as never, {} as never);
  const suppliersService = {
    findInternal: jest.fn().mockResolvedValue(internal === null ? undefined : internal),
    assertSuppliesLegalEntity: jest.fn().mockResolvedValue(undefined),
  };
  const service = new StockTransfersRootService(transfersService, {} as never, {} as never, suppliersService as never);
  return { service, repository, suppliersService };
}

describe('StockTransfersRootService.create', () => {
  it('raises a draft from another site of the legal entity enrolled for stock transfers', async () => {
    const { service, repository } = setup();
    const response = await service.create({ supplierId: 'sup-int', purchasingOrganizationId: 'po-1' }, headers);
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        siteId: 'site-receive',
        supplierId: 'sup-int',
        supplyingSiteId: 'site-supply',
        purchasingOrganizationId: 'po-1',
        transferNumber: 'ST-202612-0002',
      }),
    );
    expect(response.data).toEqual({ id: 'st-new', transferNumber: 'ST-202612-0002' });
  });

  it('refuses an outside supplier (400)', async () => {
    const { service } = setup({ internal: null });
    await expect(
      service.create({ supplierId: 'sup-ext', purchasingOrganizationId: 'po-1' }, headers),
    ).rejects.toMatchObject({ status: 400, response: { label: 'Not One of Our Sites' } });
  });

  it('refuses the site supplying itself (400)', async () => {
    const { service } = setup({ internal: { siteId: 'site-receive', legalEntityId: 'le-1' } });
    await expect(
      service.create({ supplierId: 'sup-int', purchasingOrganizationId: 'po-1' }, headers),
    ).rejects.toMatchObject({ status: 400, response: { errors: [{ field: 'supplierId' }] } });
  });

  it('checks a site of another legal entity is enrolled in this one', async () => {
    const { service, suppliersService } = setup({ internal: { siteId: 'site-other', legalEntityId: 'le-2' } });
    await service.create({ supplierId: 'sup-int', purchasingOrganizationId: 'po-1' }, headers);
    expect(suppliersService.assertSuppliesLegalEntity).toHaveBeenCalledWith(
      expect.objectContaining({ siteId: 'site-other', legalEntityId: 'le-2' }),
      'le-1',
      'supplierId',
    );
  });

  it("doesn't check a site of its own legal entity for an enrollment", async () => {
    const { service, suppliersService } = setup();
    await service.create({ supplierId: 'sup-int', purchasingOrganizationId: 'po-1' }, headers);
    expect(suppliersService.assertSuppliesLegalEntity).not.toHaveBeenCalled();
  });

  it('refuses a supplier not enrolled for stock transfers in the purchasing organization (400)', async () => {
    const { service } = setup({
      enrollment: { purchaseType: PurchaseTypeValues.STANDARD, isActive: true, purchasingBlocked: false },
    });
    await expect(
      service.create({ supplierId: 'sup-int', purchasingOrganizationId: 'po-1' }, headers),
    ).rejects.toMatchObject({ status: 400, response: { label: 'Supplier Not Enrolled' } });
  });

  it('refuses a purchasing organization not serving the site (400)', async () => {
    const { service } = setup();
    await expect(
      service.create({ supplierId: 'sup-int', purchasingOrganizationId: 'po-9' }, headers),
    ).rejects.toMatchObject({ status: 400 });
  });
});

describe('StockTransfersRootService.request', () => {
  it('requests a draft with items, taking both sites’ registrations as they are now', async () => {
    const { service, repository } = setup();
    await service.request(
      { id: 'st-1', supplyingSite: context('site-supply', 'reg-ts'), receivingSite: context('site-receive', 'reg-ka') },
      headers,
    );
    expect(repository.updateInStatus).toHaveBeenCalledWith(
      'st-1',
      [StockTransferStatusValues.DRAFT],
      expect.objectContaining({
        status: StockTransferStatusValues.REQUESTED,
        supplyingRegistrationId: 'reg-ts',
        receivingRegistrationId: 'reg-ka',
        requestedBy: 'user-1',
      }),
    );
  });

  it('refuses a draft without items (409)', async () => {
    const { service, repository } = setup({ transfer: transferRow({ itemCount: 0 }) });
    await expect(
      service.request(
        { id: 'st-1', supplyingSite: context('site-supply', null), receivingSite: context('site-receive', null) },
        headers,
      ),
    ).rejects.toMatchObject({ status: 409, response: { detail: 'Add an item first.' } });
    expect(repository.updateInStatus).not.toHaveBeenCalled();
  });

  it('refuses sites that are not the transfer’s (400)', async () => {
    const { service } = setup();
    await expect(
      service.request(
        { id: 'st-1', supplyingSite: context('site-x', null), receivingSite: context('site-receive', null) },
        headers,
      ),
    ).rejects.toMatchObject({ status: 400, response: { label: 'Wrong Sites' } });
  });

  it('refuses the supplying site (409)', async () => {
    const { service } = setup();
    await expect(
      service.request(
        { id: 'st-1', supplyingSite: context('site-supply', null), receivingSite: context('site-receive', null) },
        { ...headers, siteId: 'site-supply' } as NatsHeaders,
      ),
    ).rejects.toMatchObject({ status: 409, response: { detail: 'Only the receiving site does this.' } });
  });
});

describe('StockTransfersRootService.cancel', () => {
  it('cancels a requested transfer nothing of which is issued, saving why', async () => {
    const { service, repository } = setup({
      transfer: transferRow({
        status: StockTransferStatusValues.REQUESTED,
        progress: { ...progress, requestedQty: 10 },
      }),
    });
    await service.cancel({ id: 'st-1', reason: 'Bought locally' }, headers);
    expect(repository.updateInStatus).toHaveBeenCalledWith(
      'st-1',
      [StockTransferStatusValues.DRAFT, StockTransferStatusValues.REQUESTED],
      expect.objectContaining({ status: StockTransferStatusValues.CANCELLED, cancelReason: 'Bought locally' }),
    );
  });

  it('refuses once stock is issued (409)', async () => {
    const { service, repository } = setup({
      transfer: transferRow({
        status: StockTransferStatusValues.REQUESTED,
        progress: { ...progress, requestedQty: 10, issuedQty: 4 },
      }),
    });
    await expect(service.cancel({ id: 'st-1', reason: 'Bought locally' }, headers)).rejects.toMatchObject({
      status: 409,
      response: { label: 'Cannot Cancel Transfer' },
    });
    expect(repository.updateInStatus).not.toHaveBeenCalled();
  });

  it('refuses when another request moved it on meanwhile (409)', async () => {
    const { service } = setup({ updated: false });
    await expect(service.cancel({ id: 'st-1', reason: 'Not needed' }, headers)).rejects.toMatchObject({
      status: 409,
      response: { label: 'Transfer Changed' },
    });
  });
});

describe('StockTransfersRootService.findActions', () => {
  it('offers the receiving site its draft actions and the supplying site nothing on a draft', async () => {
    const { service } = setup();
    expect((await service.findActions('st-1', 'site-receive')).availableActions).toEqual([
      'EDIT',
      'REQUEST',
      'CANCEL',
      'DELETE',
    ]);
    expect((await service.findActions('st-1', 'site-supply')).availableActions).toEqual([]);
  });

  it('offers the supplying site ISSUE on a requested transfer with something left to issue', async () => {
    const { service } = setup({
      transfer: transferRow({
        status: StockTransferStatusValues.REQUESTED,
        progress: { ...progress, requestedQty: 10 },
      }),
    });
    expect((await service.findActions('st-1', 'site-supply')).availableActions).toEqual(['ISSUE']);
  });
});
