import 'reflect-metadata';
import type { TransferSiteContextDto } from '@domain/stock-transfers/dto/request/transfer-site-context.dto';
import type { StockTransferRow } from '@domain/stock-transfers/repositories/stock-transfers.repository';
import { StockTransfersDomainService } from '@domain/stock-transfers/services/stock-transfers.service';
import { Logger } from '@nestjs/common';
import { StockTransferStatusValues } from '@/db/schema';
import { PoStockTransfersRootService, type PurchasingOrgTransferContext } from './po-stock-transfers-root.service';

beforeAll(() => Logger.overrideLogger(false));

const context: PurchasingOrgTransferContext = {
  purchasingOrganizationId: 'po-1',
  purchasingGroupIds: undefined,
  userId: 'user-1',
};

const progress = { requestedQty: 10, issuedQty: 0, receivedQty: 0, writtenOffQty: 0, cancelledQty: 0 };

const transferRow = (overrides: Partial<StockTransferRow> = {}): StockTransferRow =>
  ({
    id: 'st-1',
    transferNumber: 'ST-202612-0001',
    status: StockTransferStatusValues.DRAFT,
    siteId: 'site-receive',
    supplyingSiteId: 'site-supply',
    purchasingOrganizationId: 'po-1',
    purchasingGroupId: 'group-1',
    itemCount: 1,
    progress,
    ...overrides,
  }) as StockTransferRow;

const siteContext = (siteId: string, registrationId: string | null): TransferSiteContextDto => ({
  siteId,
  legalEntityId: 'le-1',
  currencyCode: 'INR',
  countryCode: 'IN',
  fiscalYearStartMonth: 4,
  registrationId,
  address: { address: null, city: null, state: null, postalCode: null, country: null },
  stateJurisdictionId: null,
});

const requestDto = {
  id: 'st-1',
  supplyingSite: siteContext('site-supply', 'reg-supply'),
  receivingSite: siteContext('site-receive', 'reg-receive'),
};

// The service over the real transfer rules, with the repositories stubbed
function setup({ transfer = transferRow() }: { transfer?: StockTransferRow } = {}) {
  const repository = {
    findDetail: jest.fn().mockResolvedValue(transfer),
    updateInStatus: jest.fn().mockResolvedValue(true),
    findForTable: jest.fn().mockResolvedValue({ result: [], count: 0 }),
  };
  const transfersService = new StockTransfersDomainService(repository as never, {} as never);
  const service = new PoStockTransfersRootService(transfersService, {} as never, {} as never);
  return { service, repository };
}

describe('PoStockTransfersRootService.request', () => {
  it("requests the purchasing organization's draft, snapshotting both registrations", async () => {
    const { service, repository } = setup();
    await service.request(requestDto, context);
    expect(repository.updateInStatus).toHaveBeenCalledWith(
      'st-1',
      [StockTransferStatusValues.DRAFT],
      expect.objectContaining({
        status: StockTransferStatusValues.REQUESTED,
        supplyingRegistrationId: 'reg-supply',
        receivingRegistrationId: 'reg-receive',
        requestedBy: 'user-1',
      }),
    );
  });

  it('refuses a transfer that is no longer a draft (409)', async () => {
    const { service, repository } = setup({ transfer: transferRow({ status: StockTransferStatusValues.REQUESTED }) });
    await expect(service.request(requestDto, context)).rejects.toMatchObject({
      status: 409,
      response: { label: 'Cannot Request Transfer' },
    });
    expect(repository.updateInStatus).not.toHaveBeenCalled();
  });

  it("refuses another purchasing organization's transfer (409)", async () => {
    const { service } = setup({ transfer: transferRow({ purchasingOrganizationId: 'po-2' }) });
    await expect(service.request(requestDto, context)).rejects.toMatchObject({
      status: 409,
      response: { detail: 'Another purchasing organization raised this transfer.' },
    });
  });

  it("refuses a transfer outside the caller's purchasing groups (409)", async () => {
    const { service } = setup();
    await expect(
      service.request(requestDto, { ...context, purchasingGroupIds: 'group-2,group-3' }),
    ).rejects.toMatchObject({ status: 409, response: { detail: 'Its purchasing group is not one of yours.' } });
  });
});

describe('PoStockTransfersRootService.cancel', () => {
  it('cancels a transfer nothing of which is issued, with its reason', async () => {
    const { service, repository } = setup();
    const response = await service.cancel({ id: 'st-1', reason: 'Bought locally' }, context);
    expect(repository.updateInStatus).toHaveBeenCalledWith(
      'st-1',
      [StockTransferStatusValues.DRAFT, StockTransferStatusValues.REQUESTED],
      expect.objectContaining({ status: StockTransferStatusValues.CANCELLED, cancelReason: 'Bought locally' }),
    );
    expect(response.message).toBe('Transfer "ST-202612-0001" cancelled.');
  });

  it('refuses once something is issued (409), touching nothing', async () => {
    const { service, repository } = setup({
      transfer: transferRow({ status: StockTransferStatusValues.REQUESTED, progress: { ...progress, issuedQty: 4 } }),
    });
    await expect(service.cancel({ id: 'st-1', reason: 'Too late' }, context)).rejects.toMatchObject({
      status: 409,
      response: { label: 'Cannot Cancel Transfer' },
    });
    expect(repository.updateInStatus).not.toHaveBeenCalled();
  });
});

describe('PoStockTransfersRootService.findForTable', () => {
  it("reads only the purchasing organization's transfers in the caller's groups", async () => {
    const { service, repository } = setup();
    await service.findForTable({ purchasingOrganizationId: 'po-1', purchasingGroupIds: 'group-1' }, {
      filters: [],
      sort: [],
      search: undefined,
      pagination: { limit: 20, offset: 0 },
    } as never);
    const { where } = repository.findForTable.mock.calls[0][0];
    const { PgDialect } = jest.requireActual('@vritti/api-sdk/drizzle-pg-core');
    const query = new PgDialect().sqlToQuery(where);
    expect(query.sql).toContain('"purchasing_organization_id" = $1');
    expect(query.sql).toContain('"purchasing_group_id" in ($2)');
    expect(query.params).toEqual(['po-1', 'group-1']);
  });
});
