import { InventoryItemMrpsDomainService } from '@domain/inventory-item-mrps/services/inventory-item-mrps.service';
import { InventoryItemsDomainService } from '@domain/inventory-items/services/inventory-items.service';
import { PurchasingOrgSupplierSettingsDomainService } from '@domain/purchasing-org-supplier-settings/services/purchasing-org-supplier-settings.service';
import type { PurchasingOrgWorkspace } from '@domain/supplier-item-prices/price-workspace';
import {
  type QuotationPriceLine,
  SupplierItemPricesDomainService,
} from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import type { SupplierQuotationDto } from '@domain/supplier-quotations/dto/entity/supplier-quotation.dto';
import type { SupplierQuotationCountsDto } from '@domain/supplier-quotations/dto/entity/supplier-quotation-counts.dto';
import type { AddSupplierQuotationItemDto } from '@domain/supplier-quotations/dto/request/add-supplier-quotation-item.dto';
import type { CreateSupplierQuotationDto } from '@domain/supplier-quotations/dto/request/create-supplier-quotation.dto';
import type { SupplierQuotationItemFieldsDto } from '@domain/supplier-quotations/dto/request/supplier-quotation-item-fields.dto';
import type { UpdateSupplierQuotationDto } from '@domain/supplier-quotations/dto/request/update-supplier-quotation.dto';
import type { UpdateSupplierQuotationItemDto } from '@domain/supplier-quotations/dto/request/update-supplier-quotation-item.dto';
import type { SupplierQuotationItemRow } from '@domain/supplier-quotations/repositories/supplier-quotations.repository';
import { SupplierQuotationsDomainService } from '@domain/supplier-quotations/services/supplier-quotations.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { majorToMinor } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SupplierQuotation } from '@/db/schema';
import { PoQuotationDetailDto } from '../dto/entity/po-quotation-detail.dto';

@Injectable()
export class PoQuotationsService {
  private readonly logger = new Logger(PoQuotationsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly quotations: SupplierQuotationsDomainService,
    private readonly supplierItems: SupplierItemsDomainService,
    private readonly supplierItemPrices: SupplierItemPricesDomainService,
    private readonly inventoryItems: InventoryItemsDomainService,
    private readonly mrps: InventoryItemMrpsDomainService,
    private readonly purchasingOrgSupplierSettings: PurchasingOrgSupplierSettingsDomainService,
  ) {}

  // Records a draft quotation in one of the currencies the purchasing organization orders from the supplier in, its order
  // currency when none is given
  async create(
    dto: CreateSupplierQuotationDto,
    workspace: PurchasingOrgWorkspace,
  ): Promise<CreateResponseDto<{ id: string; quotationNumber: string }>> {
    const terms = await this.supplierItemPrices.requireOrderCurrencyTerms(dto.supplierId, workspace.purchasingOrgId);
    const currencyCode = dto.currencyCode ?? terms.currencyCode;
    PoQuotationsService.assertOrderCurrency(terms.currencyCodes, currencyCode);
    const data = await this.quotations.create(dto, currencyCode);
    return { success: true, message: `Quotation "${data.quotationNumber}" created as a draft.`, data };
  }

  // Adds a line to a draft quotation with one of the item's MRPs, or a quoted MRP recorded among the item's when new
  async addItem(dto: AddSupplierQuotationItemDto): Promise<SuccessResponseDto> {
    const { quotationId, inventoryItemId, uomId, ...fields } = dto;
    const quotation = await this.quotations.requireQuotation(quotationId);
    await this.assertUomAllowed(inventoryItemId, uomId);
    await this.assertMayChangeSupplierCode(quotation, fields.supplierItemCode);
    const { currencyCode } = quotation;
    // One transaction, so a rejected line does not leave its newly recorded MRP behind
    await this.database.runInTransaction(async () => {
      const mrpId = (await this.resolveMrp(quotation, { inventoryItemId, uomId }, fields)) ?? null;
      await this.quotations.addItem(quotation, { inventoryItemId, uomId }, fields, currencyCode, mrpId);
    });
    return { success: true, message: 'Line added.' };
  }

  // Changes a quotation's header; a new currency must be one the purchasing organization orders from the supplier in
  async update(dto: UpdateSupplierQuotationDto): Promise<SuccessResponseDto> {
    if (dto.currencyCode !== undefined) {
      const quotation = await this.quotations.requireQuotation(dto.id);
      const terms = await this.supplierItemPrices.requireOrderCurrencyTerms(
        quotation.supplierId,
        quotation.purchasingOrganizationId,
      );
      PoQuotationsService.assertOrderCurrency(terms.currencyCodes, dto.currencyCode);
    }
    return this.quotations.update(dto);
  }

  // Changes a line of a draft quotation
  async updateItem(dto: UpdateSupplierQuotationItemDto): Promise<SuccessResponseDto> {
    const { quotationId, id, ...fields } = dto;
    const quotation = await this.quotations.requireQuotation(quotationId);
    const item = await this.quotations.requireItem(quotationId, id);
    await this.assertMayChangeSupplierCode(quotation, fields.supplierItemCode);
    const { currencyCode } = quotation;
    await this.database.runInTransaction(async () => {
      // An MRP the request leaves out stays as it is; null clears it
      const resolved = await this.resolveMrp(quotation, item, fields);
      const mrpId = resolved === undefined ? item.mrpId : resolved;
      await this.quotations.updateItem(quotation, item, fields, currencyCode, mrpId);
    });
    return { success: true, message: 'Line updated.' };
  }

  // Posts the quotation to its purchasing organization: every line becomes the purchasing organization's price for all
  // its sites from the quotation's start date, creating the supplier item where missing — where the organization lets
  // the purchasing organization add supplier items
  async post(quotationId: string, userId: string | null): Promise<SuccessResponseDto> {
    const quotation = await this.quotations.requireQuotation(quotationId);
    if (quotation.postedAt) {
      throw new ConflictException({ label: 'Already Posted', detail: 'The quotation is already posted.' });
    }
    const items = await this.quotations.findItems(quotationId);
    if (items.length === 0) {
      throw new BadRequestException({
        label: 'No Lines',
        detail: 'Add at least one line before posting the quotation.',
      });
    }
    await this.assertMayAddSupplierItems(quotation, items);

    const posted = await this.database.runInTransaction(async () => {
      await this.quotations.post(quotation, userId);
      const lines: QuotationPriceLine[] = [];
      for (const item of items) {
        const supplierItemId = await this.supplierItems.findOrCreateItemAtSite(
          {
            supplierId: quotation.supplierId,
            inventoryItemId: item.inventoryItemId,
            uomId: item.uomId,
            supplierItemCode: item.supplierItemCode ?? null,
          },
          null,
        );
        lines.push({
          supplierItemId,
          currencyCode: quotation.currencyCode,
          unitPrice: item.unitPrice,
          mrpId: item.mrpId ?? null,
          schemeBuyQty: item.schemeBuyQty ?? null,
          schemeFreeQty: item.schemeFreeQty ?? null,
        });
      }
      return this.supplierItemPrices.postQuotationPrices(
        quotation.id,
        { purchasingOrgId: quotation.purchasingOrganizationId, siteId: null },
        lines,
        {
          validFrom: quotation.validFrom,
          validTo: quotation.validTo ?? null,
          note: `Quotation ${quotation.quotationNumber}`,
        },
      );
    });
    this.logger.log(`Posted quotation ${quotation.quotationNumber}: ${posted} prices`);
    return { success: true, message: `Posted ${pluralize('price', posted, true)} to the purchasing organization.` };
  }

  // Returns a quotation with its lines, the currencies its supplier is ordered from in and what the organization lets the
  // purchasing organization add while quoting
  async findById(id: string): Promise<PoQuotationDetailDto> {
    const quotation = await this.quotations.findDetail(id);
    const [orderCurrencyCodes, rules] = await Promise.all([
      this.supplierItemPrices.findOrderCurrencyCodes(quotation.supplierId, quotation.purchasingOrganizationId),
      this.purchasingOrgSupplierSettings.findForPurchasingOrg(quotation.purchasingOrganizationId),
    ]);
    return PoQuotationDetailDto.of(quotation, orderCurrencyCodes, rules);
  }

  // Returns the purchasing organization's quotations from every supplier
  findForTable(state: TableState): Promise<{ result: SupplierQuotationDto[]; count: number }> {
    return this.quotations.findForTable(state);
  }

  // Counts a quotation's lines and postings
  findCounts(id: string): Promise<SupplierQuotationCountsDto> {
    return this.quotations.findCounts(id);
  }

  // Deletes a quotation; removing its posting first takes its prices with it
  async delete(id: string): Promise<SuccessResponseDto> {
    const quotation = await this.quotations.requireQuotation(id);
    await this.database.runInTransaction(async () => {
      if (quotation.postedAt) {
        await this.supplierItemPrices.removeQuotationPrices(quotation.id);
        await this.quotations.removePosting(quotation);
      }
      await this.quotations.delete(id);
    });
    return { success: true, message: `Quotation "${quotation.quotationNumber}" deleted.` };
  }

  // Removes a line from a draft quotation
  async removeItem(quotationId: string, id: string): Promise<SuccessResponseDto> {
    const quotation = await this.quotations.requireQuotation(quotationId);
    await this.quotations.removeItem(quotation, id);
    return { success: true, message: 'Line removed.' };
  }

  // Removes the quotation's posting as though it was never posted: its prices go, earlier prices return
  async removePosting(quotationId: string): Promise<SuccessResponseDto> {
    const quotation = await this.quotations.requireQuotation(quotationId);
    if (!quotation.postedAt) throw new NotFoundException('The quotation is not posted.');
    const removed = await this.database.runInTransaction(async () => {
      const count = await this.supplierItemPrices.removeQuotationPrices(quotation.id);
      await this.quotations.removePosting(quotation);
      return count;
    });
    this.logger.log(`Removed the posting of quotation ${quotation.quotationNumber}: ${removed}`);
    return { success: true, message: `Removed ${pluralize('price', removed, true)} from the purchasing organization.` };
  }

  // Refuses lines the supplier has no item for while the organization doesn't let the purchasing organization add
  // supplier items, naming them
  private async assertMayAddSupplierItems(
    quotation: SupplierQuotation,
    items: SupplierQuotationItemRow[],
  ): Promise<void> {
    if (await this.purchasingOrgSupplierSettings.quotationsAddSupplierItems(quotation.purchasingOrganizationId)) return;
    const missing: string[] = [];
    for (const item of items) {
      const supplierItem = await this.supplierItems.findByItemAndUnit(
        quotation.supplierId,
        item.inventoryItemId,
        item.uomId,
      );
      if (!supplierItem) missing.push(`${item.inventoryItemName} (${item.uomSymbol})`);
    }
    if (missing.length === 0) return;
    throw new BadRequestException({
      label: 'Supplier Items Missing',
      detail: `The supplier isn't set up for ${missing.join(', ')}, and your organization doesn't let this purchasing organization add items to its suppliers. Ask your organization to add them under Suppliers, then post again.`,
    });
  }

  // Refuses a supplier code on a line while the organization doesn't let the purchasing organization add supplier items:
  // the code is the supplier item's, which only the organization then sets
  private async assertMayChangeSupplierCode(
    quotation: SupplierQuotation,
    supplierItemCode: string | null | undefined,
  ): Promise<void> {
    if (supplierItemCode === undefined) return;
    if (await this.purchasingOrgSupplierSettings.quotationsAddSupplierItems(quotation.purchasingOrganizationId)) return;
    throw new BadRequestException({
      label: 'Supplier Code Not Allowed',
      detail:
        "Your organization doesn't let this purchasing organization add or change supplier items, so it sets the supplier's codes.",
      errors: [{ field: 'supplierItemCode', message: 'Set by your organization' }],
    });
  }

  // The line's MRP: one of the item's MRPs in the line's unit picked by id, or a quoted amount — reusing an equal MRP,
  // recording a new one while the organization lets the purchasing organization add MRPs. Undefined when the request
  // names neither, null when it clears it
  private async resolveMrp(
    quotation: SupplierQuotation,
    line: { inventoryItemId: string; uomId: string },
    fields: Pick<SupplierQuotationItemFieldsDto, 'mrp' | 'mrpId'>,
  ): Promise<string | null | undefined> {
    const { currencyCode } = quotation;
    if (fields.mrpId !== undefined && fields.mrp !== undefined) {
      throw new BadRequestException({
        label: 'Two MRPs',
        detail: "Pick one of the item's MRPs or enter the quoted one, not both.",
        errors: [{ field: 'mrp', message: 'Pick or enter, not both' }],
      });
    }
    if (fields.mrpId !== undefined) {
      if (fields.mrpId) await this.mrps.assertOfItem(fields.mrpId, line, currencyCode);
      return fields.mrpId;
    }
    const { mrp } = fields;
    if (mrp === undefined) return undefined;
    if (!mrp) return null;
    if (!(await this.purchasingOrgSupplierSettings.quotationsAddMrps(quotation.purchasingOrganizationId))) {
      throw new BadRequestException({
        label: 'MRP Entry Not Allowed',
        detail: "Your organization doesn't let this purchasing organization record MRPs. Pick one of the item's MRPs.",
        errors: [{ field: 'mrp', message: "Pick one of the item's MRPs" }],
      });
    }
    if (mrp.currency !== currencyCode) {
      throw new BadRequestException({
        label: 'Wrong Currency',
        detail: `The MRP must be in the quotation's currency (${currencyCode}).`,
        errors: [{ field: 'mrp', message: `Must be in ${currencyCode}` }],
      });
    }
    const row = await this.mrps.findOrRecord(
      line.inventoryItemId,
      line.uomId,
      currencyCode,
      majorToMinor(mrp.value, currencyCode, 'mrp'),
    );
    return row.id;
  }

  // A line's unit must be one the item can be bought in: its base unit, a per-item conversion, or its unit family
  private async assertUomAllowed(inventoryItemId: string, uomId: string): Promise<void> {
    const { allowedUomIds } = await this.inventoryItems.findAllowedUomIds(inventoryItemId);
    if (allowedUomIds.includes(uomId)) return;
    throw new BadRequestException({
      label: 'Invalid UOM',
      detail: 'The selected unit is not one this item can be bought in. Define a per-item conversion first.',
      errors: [{ field: 'uomId', message: 'Not a unit of this item' }],
    });
  }

  // A quotation is in one of the currencies the purchasing organization orders from its supplier in
  private static assertOrderCurrency(orderCurrencies: string[], currencyCode: string): void {
    if (orderCurrencies.includes(currencyCode)) return;
    throw new BadRequestException({
      label: 'Currency Not Accepted',
      detail: `This purchasing organization orders from the supplier in ${orderCurrencies.join(', ')}, not ${currencyCode}.`,
      errors: [{ field: 'currencyCode', message: 'Not one of the order currencies' }],
    });
  }
}
