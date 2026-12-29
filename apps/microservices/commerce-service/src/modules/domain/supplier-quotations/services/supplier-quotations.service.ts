import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterOperators, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  isNotNull,
  isNull,
  lt,
  lte,
  not,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { majorToMinor } from '@vritti/api-sdk/money';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { formatISO } from 'date-fns';
import {
  type ContentPrice,
  inventoryItems,
  type NewSupplierQuotationPostingChange,
  parties,
  type SupplierPriceScale,
  type SupplierQuotation,
  type SupplierQuotationItem,
  type SupplierQuotationPostingChange,
  supplierQuotationPostingChanges,
  supplierQuotations,
  uom,
} from '@/db/schema';
import {
  PurchaseItemQuotationLineDto,
  PurchaseQuotationDto,
  PurchaseQuotationTableRowDto,
} from '../dto/entity/purchase-quotation.dto';
import { PurchaseQuotationItemTermsDto } from '../dto/entity/purchase-quotation-item-terms.dto';
import {
  SupplierQuotationDetailDto,
  SupplierQuotationDto,
  SupplierQuotationStatusValues,
  SupplierQuotationValidityValues,
} from '../dto/entity/supplier-quotation.dto';
import { SupplierQuotationCountsDto } from '../dto/entity/supplier-quotation-counts.dto';
import { SupplierQuotationPostingChangeDto } from '../dto/entity/supplier-quotation-posting-change.dto';
import type { CreatePurchaseQuotationDraftDto } from '../dto/request/create-purchase-quotation-draft.dto';
import type { CreateSupplierQuotationDto } from '../dto/request/create-supplier-quotation.dto';
import type { SupplierQuotationItemFieldsDto } from '../dto/request/supplier-quotation-item-fields.dto';
import type { UpdateSupplierQuotationDto } from '../dto/request/update-supplier-quotation.dto';
import { SupplierQuotationPostingChangesDomainRepository } from '../repositories/supplier-quotation-posting-changes.repository';
import {
  type QuotedPurchaseItem,
  SupplierQuotationsDomainRepository,
} from '../repositories/supplier-quotations.repository';

export type QuotationPostingChange = Pick<
  NewSupplierQuotationPostingChange,
  | 'kind'
  | 'supplierItemId'
  | 'mrpId'
  | 'previousSupplierItemCode'
  | 'supplierItemCode'
  | 'siteId'
  | 'previousUnitPrice'
  | 'previousCurrencyCode'
  | 'unitPrice'
  | 'currencyCode'
>;

// A quoted line's entered fields with what its price charges for the content, null for a price of the goods themselves
export type QuotedItemFields = SupplierQuotationItemFieldsDto & { contentPrice: ContentPrice | null };

// The quotation a request put its items on, and whether the request opened it
export interface RequestedQuotation {
  quotationId: string;
  quotationNumber: string;
  isNew: boolean;
}

@Injectable()
export class SupplierQuotationsDomainService {
  private readonly logger = new Logger(SupplierQuotationsDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    quotationNumber: { column: supplierQuotations.quotationNumber, type: 'string' },
    supplierName: { column: parties.displayName, type: 'string' },
  };
  private static readonly FILTER_FIELD_MAP: FieldMap = {
    supplierId: { column: supplierQuotations.supplierId, type: 'string' },
    purchaseId: { column: supplierQuotations.purchaseId, type: 'string' },
    status: {
      multiExpression: (values, operator) => {
        const matches =
          or(
            values.includes(SupplierQuotationStatusValues.DRAFT) ? isNull(supplierQuotations.postedAt) : undefined,
            values.includes(SupplierQuotationStatusValues.POSTED) ? isNotNull(supplierQuotations.postedAt) : undefined,
          ) ?? sql`false`;
        return operator === FilterOperators.IS_NOT_ANY_OF ? not(matches) : matches;
      },
      type: 'string',
    },
    quotationDate: { column: supplierQuotations.quotationDate, type: 'string' },
    validOn: { expression: (date) => SupplierQuotationsDomainService.validOn(String(date)), type: 'string' },
    validity: {
      multiExpression: (values, operator) => {
        const today = formatISO(new Date(), { representation: 'date' });
        const matches =
          or(
            values.includes(SupplierQuotationValidityValues.CURRENT)
              ? SupplierQuotationsDomainService.validOn(today)
              : undefined,
            values.includes(SupplierQuotationValidityValues.UPCOMING)
              ? gt(supplierQuotations.validFrom, today)
              : undefined,
            values.includes(SupplierQuotationValidityValues.EXPIRED)
              ? lt(supplierQuotations.validTo, today)
              : undefined,
          ) ?? sql`false`;
        return operator === FilterOperators.IS_NOT_ANY_OF ? not(matches) : matches;
      },
      type: 'string',
    },
  };
  private static readonly SORT_FIELD_MAP: FieldMap = {
    ...SupplierQuotationsDomainService.SEARCH_FIELD_MAP,
    quotationDate: { column: supplierQuotations.quotationDate, type: 'string' },
    validFrom: { column: supplierQuotations.validFrom, type: 'string' },
    validTo: { column: supplierQuotations.validTo, type: 'string' },
  };

  private static readonly POSTING_CHANGE_FIELD_MAP: FieldMap = {
    kind: { column: supplierQuotationPostingChanges.kind, type: 'string' },
    siteId: { column: supplierQuotationPostingChanges.siteId, type: 'string' },
    inventoryItemName: { column: inventoryItems.name, type: 'string' },
    uomSymbol: { column: uom.symbol, type: 'string' },
  };

  constructor(
    private readonly repository: SupplierQuotationsDomainRepository,
    private readonly postingChanges: SupplierQuotationPostingChangesDomainRepository,
  ) {}

  // Records a draft quotation of the request's purchasing organization in a currency the caller has checked it orders
  // from the supplier in
  async create(
    data: CreateSupplierQuotationDto,
    currencyCode: string,
  ): Promise<{ id: string; quotationNumber: string }> {
    SupplierQuotationsDomainService.assertValidity(data.validFrom, data.validTo ?? null);
    await this.assertNumberFree(data.supplierId, data.quotationNumber);
    const entity = await this.repository.create({
      supplierId: data.supplierId,
      quotationNumber: data.quotationNumber,
      quotationDate: data.quotationDate,
      currencyCode,
      validFrom: data.validFrom,
      validTo: data.validTo,
      note: data.note,
    });
    this.logger.log(`Created supplier quotation ${entity.quotationNumber} (${entity.id})`);
    return { id: entity.id, quotationNumber: entity.quotationNumber };
  }

  // Asks a supplier for the prices of a purchase's items, one unpriced line per purchase item: on the draft it has for the
  // purchase, else on a new one the purchase's purchasing organization owns, numbered after the purchase
  async requestForPurchase(input: CreatePurchaseQuotationDraftDto): Promise<RequestedQuotation> {
    if (input.lines.length === 0) {
      throw new BadRequestException({
        label: 'No Items',
        detail: 'Add the items to buy to the purchase before requesting a quotation for them.',
      });
    }
    return this.repository.transaction(async () => {
      const draft = await this.repository.findDraftForPurchase(input.purchaseId, input.supplierId);
      const quotation = draft ?? (await this.createDraftForPurchase(input));
      const unlinked = draft
        ? (await this.repository.findItems(draft.id)).filter((line) => line.purchaseItemId === null)
        : [];
      const added: CreatePurchaseQuotationDraftDto['lines'] = [];
      for (const line of input.lines) {
        // A line entered by hand for the item becomes the one that quotes it
        const entered = unlinked.find(
          (each) => each.inventoryItemId === line.inventoryItemId && each.uomId === line.uomId,
        );
        if (entered) await this.repository.updateItem(entered.id, { purchaseItemId: line.purchaseItemId });
        else added.push(line);
      }
      if (added.length > 0) {
        await this.repository.insertItems(
          added.map((line) => ({
            quotationId: quotation.id,
            purchaseItemId: line.purchaseItemId,
            inventoryItemId: line.inventoryItemId,
            uomId: line.uomId,
            unitPrice: 0n,
          })),
        );
      }
      this.logger.log(`Asked for ${input.lines.length} items on quotation ${quotation.quotationNumber}`);
      return { quotationId: quotation.id, quotationNumber: quotation.quotationNumber, isNew: draft === undefined };
    });
  }

  // Adds a line to a draft quotation; the caller has checked the unit is the item's and the quoted MRP, in minor units of
  // the quotation's currency
  async addItem(
    quotation: SupplierQuotation,
    item: { inventoryItemId: string; uomId: string },
    fields: QuotedItemFields,
    currencyCode: string,
    mrp: bigint | null,
    scales: SupplierPriceScale[],
  ): Promise<void> {
    await this.assertDraft(quotation);
    if (await this.repository.findItemByInventoryItem(quotation.id, item.inventoryItemId, item.uomId, mrp)) {
      throw new ConflictException({
        label: 'Item Already Quoted',
        detail: 'This item is already on the quotation in this unit and MRP. Edit its line instead.',
        errors: [{ field: 'inventoryItemId', message: 'Already on the quotation' }],
      });
    }
    const created = await this.repository.insertItem({
      quotationId: quotation.id,
      inventoryItemId: item.inventoryItemId,
      uomId: item.uomId,
      ...SupplierQuotationsDomainService.toItemColumns(fields, currencyCode),
      mrp,
    });
    await this.repository.setItemScales(created, scales);
  }

  // Updates the header; the validity is what the posted prices carry, so it changes only while the quotation is a draft,
  // and the currency only while it has no lines either
  async update(data: UpdateSupplierQuotationDto): Promise<SuccessResponseDto> {
    const { id, ...fields } = data;
    const existing = await this.requireQuotation(id);
    const validityChanged =
      (fields.validFrom !== undefined && fields.validFrom !== existing.validFrom) ||
      (fields.validTo !== undefined && (fields.validTo ?? null) !== existing.validTo);
    if (validityChanged) await this.assertDraft(existing);
    if (fields.currencyCode !== undefined && fields.currencyCode !== existing.currencyCode) {
      await this.assertDraft(existing);
      if ((await this.repository.findItems(id)).length > 0) {
        throw new BadRequestException({
          label: 'Quotation Has Lines',
          detail: `The lines are priced in ${existing.currencyCode}; remove them before changing the quotation's currency.`,
          errors: [{ field: 'currencyCode', message: `Lines are priced in ${existing.currencyCode}` }],
        });
      }
    }
    SupplierQuotationsDomainService.assertValidity(
      fields.validFrom ?? existing.validFrom,
      fields.validTo !== undefined ? (fields.validTo ?? null) : existing.validTo,
    );
    if (fields.quotationNumber && fields.quotationNumber !== existing.quotationNumber) {
      await this.assertNumberFree(existing.supplierId, fields.quotationNumber);
    }
    if (Object.keys(fields).length > 0) await this.repository.update(id, fields);
    return { success: true, message: 'Quotation updated successfully.' };
  }

  async updateItem(
    quotation: SupplierQuotation,
    item: SupplierQuotationItem,
    fields: QuotedItemFields,
    currencyCode: string,
    mrp: bigint | null,
    scales: SupplierPriceScale[] | undefined,
  ): Promise<void> {
    await this.assertDraft(quotation);
    const sameMrp = await this.repository.findItemByInventoryItem(quotation.id, item.inventoryItemId, item.uomId, mrp);
    if (sameMrp && sameMrp.id !== item.id) {
      throw new ConflictException({
        label: 'MRP Already Quoted',
        detail: 'Another line already quotes this item at this MRP. Edit that line instead.',
        errors: [{ field: 'mrp', message: 'Already on another line' }],
      });
    }
    await this.repository.updateItem(item.id, {
      ...SupplierQuotationsDomainService.toItemColumns(fields, currencyCode),
      mrp,
    });
    // Quantity breaks left out stay as they are
    if (scales !== undefined) await this.repository.setItemScales(item, scales);
  }

  // Marks the quotation posted to its purchasing organization by the user and records what its posting wrote, created or
  // changed
  async post(quotation: SupplierQuotation, postedBy: string | null, changes: QuotationPostingChange[]): Promise<void> {
    await this.repository.setPosting(quotation.id, postedBy, true);
    await this.postingChanges.insertMany(changes.map((change) => ({ ...change, quotationId: quotation.id })));
  }

  // Returns one page of the quotations the request can read, or of one supplier's, newest first unless the table sorts them
  async findForTable(
    state: TableState,
    supplierId?: string,
  ): Promise<{ result: SupplierQuotationDto[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(state.sort, SupplierQuotationsDomainService.SORT_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findForTable({
      where: and(
        FilterProcessor.buildWhere(state.filters, SupplierQuotationsDomainService.FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, SupplierQuotationsDomainService.SEARCH_FIELD_MAP),
        supplierId ? eq(supplierQuotations.supplierId, supplierId) : undefined,
      ),
      orderBy:
        orderBy.length > 0 ? orderBy : [desc(supplierQuotations.quotationDate), desc(supplierQuotations.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(SupplierQuotationDto.from), count };
  }

  // Counts a quotation's lines
  async findCounts(quotationId: string): Promise<SupplierQuotationCountsDto> {
    return SupplierQuotationCountsDto.from(await this.repository.findCountsOrThrow(quotationId));
  }

  // Returns a quotation with its lines
  async findDetail(id: string): Promise<SupplierQuotationDetailDto> {
    const quotation = await this.repository.findRow(id);
    if (!quotation) throw new NotFoundException('Quotation not found.');
    return SupplierQuotationDetailDto.fromDetail(quotation, await this.repository.findItems(id));
  }

  async requireQuotation(id: string): Promise<SupplierQuotation> {
    const quotation = await this.repository.findById(id);
    if (!quotation) throw new NotFoundException('Quotation not found.');
    return quotation;
  }

  // Returns one page of the quotations a purchase requested, newest first, without their lines
  async findForPurchaseTable(
    purchaseId: string,
    state: TableState,
  ): Promise<{ result: PurchaseQuotationTableRowDto[]; count: number }> {
    const fieldMap: FieldMap = {
      quotationNumber: { column: supplierQuotations.quotationNumber, type: 'string' },
      supplierId: { column: supplierQuotations.supplierId, type: 'string' },
      validFrom: { column: supplierQuotations.validFrom, type: 'string' },
    };
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { limit = 50, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findForPurchaseTable(purchaseId, {
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, { quotationNumber: fieldMap.quotationNumber }),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [desc(supplierQuotations.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(PurchaseQuotationTableRowDto.from), count };
  }

  // Returns the ids of a quotation's lines that quote an item of the purchase it was requested for
  findLineIdsForPurchase(purchaseId: string, quotationId: string): Promise<string[]> {
    return this.repository.findLineIdsForPurchase(purchaseId, quotationId);
  }

  // Returns one page of the lines of a purchase's quotations that quote one of its items, narrowed and ordered by the
  // table's state
  async findForPurchaseItemTable(
    purchaseId: string,
    purchaseItemId: string,
    state: TableState,
  ): Promise<{ result: PurchaseItemQuotationLineDto[]; count: number }> {
    const fieldMap: FieldMap = {
      supplierId: { column: supplierQuotations.supplierId, type: 'string' },
      quotationNumber: { column: supplierQuotations.quotationNumber, type: 'string' },
      validFrom: { column: supplierQuotations.validFrom, type: 'string' },
    };
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { limit = 50, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findForPurchaseItemTable(purchaseId, purchaseItemId, {
      where: FilterProcessor.buildWhere(state.filters, fieldMap),
      orderBy: orderBy.length > 0 ? orderBy : [asc(supplierQuotations.quotationNumber)],
      limit,
      offset,
    });
    return { result: result.map(PurchaseItemQuotationLineDto.from), count };
  }

  // Returns the quotations a purchase requested that quote any of the given purchase items, each with only those lines
  async findForPurchaseItems(purchaseId: string, purchaseItemIds: string[]): Promise<PurchaseQuotationDto[]> {
    const lines = await this.repository.findItemsForPurchaseItems(purchaseId, [...new Set(purchaseItemIds)]);
    if (lines.length === 0) return [];
    const quotations = await this.repository.findForPurchase(purchaseId);
    return quotations.flatMap((quotation) => {
      const quoted = lines.filter((line) => line.quotationId === quotation.id);
      return quoted.length > 0 ? [PurchaseQuotationDto.from(quotation, quoted)] : [];
    });
  }

  // Returns the terms of the given lines of the purchase's quotations posted and valid on the day; lines that are not are left out
  async findPostedItemsForPurchase(
    purchaseId: string,
    quotationItemIds: string[],
    onDate: string,
  ): Promise<PurchaseQuotationItemTermsDto[]> {
    if (quotationItemIds.length === 0) return [];
    const rows = await this.repository.findPostedItemsForPurchase(purchaseId, [...new Set(quotationItemIds)], onDate);
    return rows.map(PurchaseQuotationItemTermsDto.from);
  }

  // Returns the purchase items suppliers already have a quotation of the purchase for that is a draft or has not ended by
  // the day, one supplier's or every one's
  findQuotedPurchaseItems(purchaseId: string, onDate: string, supplierId?: string): Promise<QuotedPurchaseItem[]> {
    return this.repository.findQuotedPurchaseItems(purchaseId, onDate, supplierId);
  }

  // Counts, per purchase item, the suppliers whose quotation for the purchase quotes it, is posted and is valid on the day
  countQuotingSuppliersByItem(
    purchaseId: string,
    purchaseItemIds: string[],
    onDate: string,
  ): Promise<Map<string, number>> {
    return this.repository.countQuotingSuppliersByItem(purchaseId, [...new Set(purchaseItemIds)], onDate);
  }

  async requireItem(quotationId: string, itemId: string): Promise<SupplierQuotationItem> {
    const item = await this.repository.findItem(quotationId, itemId);
    if (!item) throw new NotFoundException('Quotation line not found.');
    return item;
  }

  findItems(quotationId: string) {
    return this.repository.findItems(quotationId);
  }

  // Returns one page of what the quotation's posting wrote, created or changed, filterable by kind and site and
  // searchable by item
  async findPostingChangesForTable(
    quotationId: string,
    state: TableState,
  ): Promise<{ result: SupplierQuotationPostingChangeDto[]; count: number }> {
    const fieldMap = SupplierQuotationsDomainService.POSTING_CHANGE_FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.postingChanges.findForTable(quotationId, {
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, { inventoryItemName: fieldMap.inventoryItemName }),
      ),
      orderBy: FilterProcessor.buildOrderBy(state.sort, fieldMap),
      limit,
      offset,
    });
    return { result: result.map(SupplierQuotationPostingChangeDto.from), count };
  }

  // Returns what the quotation's posting wrote, created or changed, the latest first
  findPostingChanges(quotationId: string): Promise<SupplierQuotationPostingChange[]> {
    return this.postingChanges.findByQuotation(quotationId);
  }

  // Deletes a quotation that is posted nowhere
  async delete(id: string): Promise<void> {
    const existing = await this.requireQuotation(id);
    await this.assertDraft(existing, 'Remove every posting of the quotation before deleting it.');
    await this.repository.delete(id);
    this.logger.log(`Deleted supplier quotation ${existing.quotationNumber} (${id})`);
  }

  async removeItem(quotation: SupplierQuotation, itemId: string): Promise<void> {
    await this.assertDraft(quotation);
    const item = await this.requireItem(quotation.id, itemId);
    await this.repository.deleteItem(item.id);
  }

  // Refuses making a posted quotation a draft again while its supplier has another draft for the same purchase
  async assertCanBecomeDraft(quotation: SupplierQuotation): Promise<void> {
    if (!quotation.purchaseId) return;
    const draft = await this.repository.findDraftForPurchase(quotation.purchaseId, quotation.supplierId);
    if (!draft) return;
    throw new ConflictException({
      label: 'Another Draft Open',
      detail: `This supplier already has the draft "${draft.quotationNumber}" for the same purchase. Post or delete it before removing this posting.`,
    });
  }

  // Takes a quotation off the purchase it was requested for, before it is deleted
  async leavePurchase(id: string): Promise<void> {
    await this.repository.update(id, { purchaseId: null });
  }

  // Marks the quotation no longer posted and forgets what its posting created or changed
  async removePosting(quotation: SupplierQuotation): Promise<void> {
    await this.repository.setPosting(quotation.id, null, false);
    await this.postingChanges.deleteByQuotation(quotation.id);
  }

  // Lines and validity are fixed once the quotation's prices exist anywhere
  private async assertDraft(
    quotation: SupplierQuotation,
    detail = 'The quotation is posted, so its lines and validity are fixed. Remove its posting to change them.',
  ): Promise<void> {
    if (!quotation.postedAt) return;
    throw new BadRequestException({ label: 'Quotation Posted', detail });
  }

  private async assertNumberFree(supplierId: string, quotationNumber: string): Promise<void> {
    if (!(await this.repository.findByNumber(supplierId, quotationNumber))) return;
    throw new ConflictException({
      label: 'Quotation Number Exists',
      detail: `This supplier already has a quotation numbered "${quotationNumber}".`,
      errors: [{ field: 'quotationNumber', message: 'Already used for this supplier' }],
    });
  }

  // The purchase number when the supplier has no quotation by it, else the first free "<number>-<n>" from 2 up
  private static nextFreeNumber(purchaseNumber: string, taken: string[]): string {
    const takenNumbers = new Set(taken);
    if (!takenNumbers.has(purchaseNumber)) return purchaseNumber;
    let suffix = 2;
    while (takenNumbers.has(`${purchaseNumber}-${suffix}`)) suffix += 1;
    return `${purchaseNumber}-${suffix}`;
  }

  private static assertValidity(validFrom: string, validTo: string | null): void {
    if (!validTo || validTo >= validFrom) return;
    throw new BadRequestException({
      label: 'Invalid Validity',
      detail: 'The end date cannot be before the start date.',
      errors: [{ field: 'validTo', message: 'Before the start date' }],
    });
  }

  // Converts a line's form fields to columns, rejecting an amount in another currency or a half-filled scheme
  private static toItemColumns(fields: QuotedItemFields, currencyCode: string) {
    for (const [field, amount] of [
      ['unitPrice', fields.unitPrice],
      ['mrp', fields.mrp],
    ] as const) {
      if (!amount || amount.currency === currencyCode) continue;
      throw new BadRequestException({
        label: 'Wrong Currency',
        detail: `Amounts must be in the supplier's currency (${currencyCode}).`,
        errors: [{ field, message: `Must be in ${currencyCode}` }],
      });
    }
    const hasBuy = fields.schemeBuyQty != null;
    const hasFree = fields.schemeFreeQty != null;
    if (hasBuy !== hasFree) {
      throw new BadRequestException({
        label: 'Incomplete Scheme',
        detail: 'A scheme needs both the bought and the free quantity.',
        errors: [{ field: hasBuy ? 'schemeFreeQty' : 'schemeBuyQty', message: 'Required with a scheme' }],
      });
    }
    return {
      ...(fields.supplierItemCode !== undefined ? { supplierItemCode: fields.supplierItemCode ?? null } : {}),
      unitPrice: majorToMinor(fields.unitPrice.value, fields.unitPrice.currency, 'unitPrice'),
      contentUomId: fields.contentPrice ? fields.contentPrice.uomId : null,
      contentUnitPrice: fields.contentPrice ? fields.contentPrice.unitPrice : null,
      schemeBuyQty: fields.schemeBuyQty ?? null,
      schemeFreeQty: fields.schemeFreeQty ?? null,
    };
  }

  // Whether a quotation's validity covers the date
  private static validOn(date: string): SQL {
    return and(
      lte(supplierQuotations.validFrom, date),
      or(isNull(supplierQuotations.validTo), gte(supplierQuotations.validTo, date)),
    ) as SQL;
  }

  // Creates the draft a purchase's items are quoted on, without lines
  private async createDraftForPurchase(input: CreatePurchaseQuotationDraftDto): Promise<SupplierQuotation> {
    const quotationNumber = SupplierQuotationsDomainService.nextFreeNumber(
      input.purchaseNumber,
      await this.repository.findNumbersStartingWith(input.supplierId, input.purchaseNumber),
    );
    return this.repository.create({
      supplierId: input.supplierId,
      purchaseId: input.purchaseId,
      quotationNumber,
      quotationDate: input.validFrom,
      currencyCode: input.currencyCode,
      validFrom: input.validFrom,
    });
  }
}
