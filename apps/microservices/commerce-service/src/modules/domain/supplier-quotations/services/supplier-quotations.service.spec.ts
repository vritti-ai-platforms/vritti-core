import { PgDialect } from '@vritti/api-sdk/drizzle-pg-core';
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreatePurchaseQuotationDraftDto } from '../dto/request/create-purchase-quotation-draft.dto';
import type { SupplierQuotationPostingChangesDomainRepository } from '../repositories/supplier-quotation-posting-changes.repository';
import type {
  PurchaseQuotationItemRow,
  SupplierQuotationsDomainRepository,
} from '../repositories/supplier-quotations.repository';
import { SupplierQuotationsDomainService } from './supplier-quotations.service';

const draft: CreatePurchaseQuotationDraftDto = {
  purchaseId: 'pur-1',
  purchaseNumber: 'PUR-0007',
  supplierId: 'sup-1',
  currencyCode: 'INR',
  validFrom: '2026-11-11',
  lines: [
    { purchaseItemId: 'pi-1', inventoryItemId: 'item-1', uomId: 'strip' },
    { purchaseItemId: 'pi-2', inventoryItemId: 'item-2', uomId: 'tablet' },
  ],
};

function itemRow(overrides: Partial<PurchaseQuotationItemRow> = {}): PurchaseQuotationItemRow {
  return {
    id: 'qi-1',
    quotationId: 'q-1',
    purchaseItemId: 'pi-1',
    inventoryItemId: 'item-1',
    inventoryItemName: 'Paracetamol 500',
    uomId: 'strip',
    uomSymbol: 'strip',
    unitPrice: 2500n,
    contentUomId: null,
    contentUnitPrice: null,
    contentUomSymbol: null,
    schemeBuyQty: null,
    schemeFreeQty: null,
    currencyCode: 'INR',
    ...overrides,
  };
}

function setup(takenNumbers: string[] = [], items: PurchaseQuotationItemRow[] = []) {
  const create = jest.fn().mockResolvedValue({ id: 'q-new', quotationNumber: 'PUR-0007' });
  const insertItems = jest.fn();
  const repository = {
    create,
    insertItems,
    transaction: jest.fn((run: () => Promise<unknown>) => run()),
    findDraftForPurchase: jest.fn().mockResolvedValue(undefined),
    findItems: jest.fn().mockResolvedValue([]),
    updateItem: jest.fn(),
    findNumbersStartingWith: jest.fn().mockResolvedValue(takenNumbers),
    findForPurchase: jest.fn().mockResolvedValue([
      {
        id: 'q-1',
        quotationNumber: 'PUR-0007',
        supplierId: 'sup-1',
        supplierName: 'Medline',
        isPosted: true,
        validFrom: '2026-11-11',
        validTo: null,
        currencyCode: 'INR',
      },
      {
        id: 'q-2',
        quotationNumber: 'PUR-0007',
        supplierId: 'sup-2',
        supplierName: 'Pharmax',
        isPosted: false,
        validFrom: '2026-11-11',
        validTo: null,
        currencyCode: 'INR',
      },
    ]),
    findItemsForPurchaseItems: jest.fn().mockResolvedValue(items),
    findPostedItemsForPurchase: jest.fn().mockResolvedValue([]),
  } as unknown as SupplierQuotationsDomainRepository;
  return {
    service: new SupplierQuotationsDomainService(repository, {} as SupplierQuotationPostingChangesDomainRepository),
    create,
    insertItems,
    repository,
  };
}

beforeAll(() => Logger.overrideLogger(false));

describe('SupplierQuotationsDomainService draft for a purchase', () => {
  it("records a draft of the request's purchasing organization, numbered after the purchase with one unpriced line per purchase item", async () => {
    const { service, create, insertItems } = setup();
    await expect(service.requestForPurchase(draft)).resolves.toEqual({
      quotationId: 'q-new',
      quotationNumber: 'PUR-0007',
      isNew: true,
    });
    expect(create).toHaveBeenCalledWith({
      supplierId: 'sup-1',
      purchaseId: 'pur-1',
      quotationNumber: 'PUR-0007',
      quotationDate: '2026-11-11',
      currencyCode: 'INR',
      validFrom: '2026-11-11',
    });
    expect(insertItems).toHaveBeenCalledWith([
      { quotationId: 'q-new', purchaseItemId: 'pi-1', inventoryItemId: 'item-1', uomId: 'strip', unitPrice: 0n },
      { quotationId: 'q-new', purchaseItemId: 'pi-2', inventoryItemId: 'item-2', uomId: 'tablet', unitPrice: 0n },
    ]);
  });

  it('suffixes the number when the supplier already has a quotation by it', async () => {
    const { service, create } = setup(['PUR-0007', 'PUR-0007-2', 'PUR-00071']);
    await service.requestForPurchase(draft);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ quotationNumber: 'PUR-0007-3' }));
  });

  it("adds the items to the supplier's open draft, taking over a line entered by hand for one of them", async () => {
    const { service, create, insertItems, repository } = setup();
    jest.mocked(repository.findDraftForPurchase).mockResolvedValue({ id: 'q-1', quotationNumber: 'PUR-0007' } as never);
    jest
      .mocked(repository.findItems)
      .mockResolvedValue([{ id: 'qi-9', purchaseItemId: null, inventoryItemId: 'item-1', uomId: 'strip' }] as never);
    await expect(service.requestForPurchase(draft)).resolves.toEqual({
      quotationId: 'q-1',
      quotationNumber: 'PUR-0007',
      isNew: false,
    });
    expect(create).not.toHaveBeenCalled();
    expect(repository.updateItem).toHaveBeenCalledWith('qi-9', { purchaseItemId: 'pi-1' });
    expect(insertItems).toHaveBeenCalledWith([expect.objectContaining({ quotationId: 'q-1', purchaseItemId: 'pi-2' })]);
  });

  it('refuses a second draft of a supplier for a purchase when a posting is removed', async () => {
    const { service, repository } = setup();
    const posted = { id: 'q-1', purchaseId: 'pur-1', supplierId: 'sup-1' } as never;
    await expect(service.assertCanBecomeDraft(posted)).resolves.toBeUndefined();
    jest.mocked(repository.findDraftForPurchase).mockResolvedValue({ quotationNumber: 'PUR-0007-2' } as never);
    await expect(service.assertCanBecomeDraft(posted)).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'Another Draft Open' }),
    });
  });

  it('rejects a request without purchase items', async () => {
    const { service, create } = setup();
    await expect(service.requestForPurchase({ ...draft, lines: [] })).rejects.toMatchObject({
      response: expect.objectContaining({ label: 'No Items' }),
    });
    expect(create).not.toHaveBeenCalled();
  });
});

describe('SupplierQuotationsDomainService quotations of a purchase', () => {
  it('groups the lines quoting the items under their quotation and counts the priced ones, each in its own unit', async () => {
    const { service } = setup(
      [],
      [
        itemRow(),
        itemRow({ id: 'qi-2', purchaseItemId: 'pi-2', unitPrice: 0n }),
        itemRow({ id: 'qi-3', quotationId: 'q-2', uomId: 'tablet', unitPrice: 333n }),
      ],
    );
    const [posted, draftQuotation] = await service.findForPurchaseItems('pur-1', ['pi-1', 'pi-2']);
    expect(posted).toMatchObject({ id: 'q-1', isPosted: true, itemCount: 2, pricedItemCount: 1 });
    expect(posted.items[0]).toEqual({
      id: 'qi-1',
      purchaseItemId: 'pi-1',
      inventoryItemId: 'item-1',
      inventoryItemName: 'Paracetamol 500',
      uomId: 'strip',
      uomSymbol: 'strip',
      unitPrice: { currency: 'INR', value: '25.00' },
      schemeBuyQty: null,
      schemeFreeQty: null,
    });
    expect(draftQuotation).toMatchObject({ id: 'q-2', isPosted: false, itemCount: 1, pricedItemCount: 1 });
    expect(draftQuotation.items[0]).toMatchObject({ uomId: 'tablet', unitPrice: { currency: 'INR', value: '3.33' } });
  });

  it('asks for the posted lines once each and skips the query for none', async () => {
    const { service, repository } = setup();
    await expect(service.findPostedItemsForPurchase('pur-1', [], '2026-11-11')).resolves.toEqual([]);
    expect(repository.findPostedItemsForPurchase).not.toHaveBeenCalled();
    await service.findPostedItemsForPurchase('pur-1', ['qi-1', 'qi-1', 'qi-2'], '2026-11-11');
    expect(repository.findPostedItemsForPurchase).toHaveBeenCalledWith('pur-1', ['qi-1', 'qi-2'], '2026-11-11');
  });
});

describe('SupplierQuotationsDomainService quotations of the purchasing organization', () => {
  const quotationRow = {
    id: 'q-1',
    organizationId: 'org-1',
    purchasingOrganizationId: 'po-1',
    supplierId: 'sup-1',
    supplierName: 'Medline',
    purchaseId: 'pur-1',
    purchaseNumber: 'PUR-0007',
    quotationNumber: 'MED-Q-11',
    currencyCode: 'INR',
    quotationDate: '2026-11-10',
    validFrom: '2026-11-11',
    validTo: null,
    note: null,
    postedAt: new Date('2026-11-12T09:00:00.000Z'),
    postedBy: 'user-1',
    createdAt: new Date('2026-11-10T09:00:00.000Z'),
    updatedAt: new Date('2026-11-12T09:00:00.000Z'),
  };

  function tableSetup() {
    const findForTable = jest.fn().mockResolvedValue({ result: [quotationRow], count: 1 });
    const repository = { findForTable } as unknown as SupplierQuotationsDomainRepository;
    return {
      service: new SupplierQuotationsDomainService(repository, {} as SupplierQuotationPostingChangesDomainRepository),
      findForTable,
    };
  }

  it("lists every supplier's quotations newest first, each with its supplier, purchase and status", async () => {
    const { service, findForTable } = tableSetup();
    const state = {
      filters: { panel: [], context: [] },
      search: null,
      sort: [],
      pagination: { limit: 20, offset: 0 },
    } as unknown as TableState;
    const { result, count } = await service.findForTable(state);
    expect(count).toBe(1);
    expect(result[0]).toMatchObject({
      supplierName: 'Medline',
      purchaseId: 'pur-1',
      purchaseNumber: 'PUR-0007',
      status: 'POSTED',
    });
    expect(result[0]).not.toHaveProperty('itemCount');
    expect(findForTable.mock.calls[0][0].orderBy).toHaveLength(2);
  });

  it('filters by the quotation date range, a date the validity covers, and validity against today', async () => {
    const dialect = new PgDialect();
    const whereOf = async (condition: object) => {
      const { service, findForTable } = tableSetup();
      await service.findForTable({
        filters: { panel: [condition], context: [] },
        search: null,
        sort: [],
        pagination: { limit: 20, offset: 0 },
      } as unknown as TableState);
      return dialect.sqlToQuery(findForTable.mock.calls[0][0].where);
    };

    const quoted = await whereOf({ field: 'quotationDate', operator: 'between', value: ['2026-11-01', '2026-11-30'] });
    expect(quoted.sql).toContain('"quotation_date"');
    expect(quoted.params).toEqual(['2026-11-01', '2026-11-30']);

    const validOn = await whereOf({ field: 'validOn', operator: 'equals', value: '2026-12-09' });
    expect(validOn.sql).toContain('"valid_from" <=');
    expect(validOn.sql).toContain('"valid_to" is null');
    expect(validOn.sql).toContain('"valid_to" >=');
    expect(validOn.params).toEqual(['2026-12-09', '2026-12-09']);

    const expired = await whereOf({ field: 'validity', operator: 'isAnyOf', value: ['EXPIRED'] });
    expect(expired.sql).toContain('"valid_to" <');
    expect(expired.sql).not.toContain('"valid_from"');
  });

  it('answers a new quotation with its id and number only', async () => {
    const create = jest.fn().mockResolvedValue({ ...quotationRow, postedAt: null });
    const repository = {
      create,
      findByNumber: jest.fn().mockResolvedValue(undefined),
    } as unknown as SupplierQuotationsDomainRepository;
    const service = new SupplierQuotationsDomainService(
      repository,
      {} as SupplierQuotationPostingChangesDomainRepository,
    );
    await expect(
      service.create(
        { supplierId: 'sup-1', quotationNumber: 'MED-Q-11', quotationDate: '2026-11-10', validFrom: '2026-11-11' },
        'INR',
      ),
    ).resolves.toEqual({ id: 'q-1', quotationNumber: 'MED-Q-11' });
  });
});
