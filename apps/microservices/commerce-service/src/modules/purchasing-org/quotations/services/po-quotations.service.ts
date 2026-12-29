import { InventoryItemMrpsDomainService } from '@domain/inventory-item-mrps/services/inventory-item-mrps.service';
import { InventoryItemsDomainService } from '@domain/inventory-items/services/inventory-items.service';
import { PurchasingOrgSupplierSettingsDomainService } from '@domain/purchasing-org-supplier-settings/services/purchasing-org-supplier-settings.service';
import { assertSitesOfPurchasingOrg, type PurchasingOrgWorkspace } from '@domain/supplier-item-prices/price-workspace';
import { type ScaleInput, storedScales } from '@domain/supplier-item-prices/services/price-scales';
import {
  type PostedQuotationPrice,
  type QuotationPriceLine,
  SupplierItemPricesDomainService,
} from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import {
  type SupplierQuotationDto,
  SupplierQuotationItemDto,
} from '@domain/supplier-quotations/dto/entity/supplier-quotation.dto';
import type { SupplierQuotationCountsDto } from '@domain/supplier-quotations/dto/entity/supplier-quotation-counts.dto';
import type { SupplierQuotationPostingChangeDto } from '@domain/supplier-quotations/dto/entity/supplier-quotation-posting-change.dto';
import type { AddSupplierQuotationItemDto } from '@domain/supplier-quotations/dto/request/add-supplier-quotation-item.dto';
import type { CreateSupplierQuotationDto } from '@domain/supplier-quotations/dto/request/create-supplier-quotation.dto';
import type { SupplierQuotationItemFieldsDto } from '@domain/supplier-quotations/dto/request/supplier-quotation-item-fields.dto';
import type { UpdateSupplierQuotationDto } from '@domain/supplier-quotations/dto/request/update-supplier-quotation.dto';
import type { UpdateSupplierQuotationItemDto } from '@domain/supplier-quotations/dto/request/update-supplier-quotation-item.dto';
import {
  type QuotationPostingChange,
  SupplierQuotationsDomainService,
} from '@domain/supplier-quotations/services/supplier-quotations.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { CurrencyAmountDto, majorToMinor } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { format, parseISO } from 'date-fns';
import { type SupplierPriceScale, type SupplierQuotation, SupplierQuotationPostingChangeKindValues } from '@/db/schema';
import { PoQuotationDetailDto } from '../dto/entity/po-quotation-detail.dto';
import { PoQuotationItemDto } from '../dto/entity/po-quotation-item.dto';
import {
  type QuotationLineProblem,
  QuotationLineProblemCodeValues,
  QuotationPostingOptionsDto,
  type QuotationPostingTarget,
} from '../dto/entity/quotation-posting-options.dto';

type TakenBackPosting = { prices: number; keptSupplierItems: number; keptMrps: number };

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
    private readonly uomConversions: UomConversionsDomainService,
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

  // Adds a line to a draft quotation with the MRP it quotes, if any; the item's MRPs only gain it when the quotation is
  // posted
  async addItem(dto: AddSupplierQuotationItemDto): Promise<SuccessResponseDto> {
    const { quotationId, inventoryItemId, uomId, ...entered } = dto;
    const quotation = await this.quotations.requireQuotation(quotationId);
    await this.assertUomAllowed(inventoryItemId, uomId);
    const fields = await this.uomConversions.priceAtUsualContent(inventoryItemId, uomId, entered);
    await this.uomConversions.assertQuantitiesFit(PoQuotationsService.quantitiesOf(uomId, fields));
    await this.assertMayChangeSupplierCode(quotation, fields.supplierItemCode);
    const mrp = (await this.quotedMrp(quotation, { inventoryItemId, uomId }, fields.mrp)) ?? null;
    await this.quotations.addItem(
      quotation,
      { inventoryItemId, uomId },
      fields,
      quotation.currencyCode,
      mrp,
      PoQuotationsService.scalesOf(fields.scales, quotation.currencyCode),
    );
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
    const { quotationId, id, ...entered } = dto;
    const quotation = await this.quotations.requireQuotation(quotationId);
    const item = await this.quotations.requireItem(quotationId, id);
    const fields = await this.uomConversions.priceAtUsualContent(item.inventoryItemId, item.uomId, entered);
    await this.uomConversions.assertQuantitiesFit(PoQuotationsService.quantitiesOf(item.uomId, fields));
    await this.assertMayChangeSupplierCode(quotation, fields.supplierItemCode);
    // An MRP the request leaves out stays as it is; null clears it
    const quoted = await this.quotedMrp(quotation, item, fields.mrp);
    const mrp = quoted === undefined ? item.mrp : quoted;
    // Quantity breaks the request leaves out stay as they are
    const scales =
      fields.scales === undefined ? undefined : PoQuotationsService.scalesOf(fields.scales, quotation.currencyCode);
    await this.quotations.updateItem(quotation, item, fields, quotation.currencyCode, mrp, scales);
    return { success: true, message: 'Line updated.' };
  }

  // Posts the quotation as the purchasing organization's prices for the chosen sites, or for every site when none is chosen
  async post(
    quotationId: string,
    userId: string | null,
    siteIds: string[],
    workspace: PurchasingOrgWorkspace,
  ): Promise<SuccessResponseDto> {
    assertSitesOfPurchasingOrg(workspace, siteIds);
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
    const rules = await this.purchasingOrgSupplierSettings.findForPurchasingOrg(quotation.purchasingOrganizationId);
    const lines = items.map(SupplierQuotationItemDto.from);
    PoQuotationsService.assertPostable(lines, await this.lineProblems(quotation, lines, rules), siteIds);

    const posted = await this.database.runInTransaction(async () => {
      const changes: QuotationPostingChange[] = [];
      const lines: QuotationPriceLine[] = [];
      for (const item of items) {
        const applied = await this.supplierItems.applyQuotedItem({
          supplierId: quotation.supplierId,
          inventoryItemId: item.inventoryItemId,
          uomId: item.uomId,
          supplierItemCode: item.supplierItemCode ?? null,
        });
        if (applied.created) {
          changes.push({
            kind: SupplierQuotationPostingChangeKindValues.SUPPLIER_ITEM_CREATED,
            supplierItemId: applied.supplierItemId,
            supplierItemCode: item.supplierItemCode ?? null,
          });
        }
        if (applied.replacedCode) {
          changes.push({
            kind: SupplierQuotationPostingChangeKindValues.SUPPLIER_ITEM_CODE_SET,
            supplierItemId: applied.supplierItemId,
            previousSupplierItemCode: applied.replacedCode.previous,
            supplierItemCode: applied.replacedCode.replacing,
          });
        }
        let mrpId: string | null = null;
        if (item.mrp !== null) {
          const quoted = await this.mrps.findOrRecordQuoted(item, quotation.currencyCode, item.mrp);
          if (quoted.recorded)
            changes.push({ kind: SupplierQuotationPostingChangeKindValues.MRP_CREATED, mrpId: quoted.mrpId });
          mrpId = quoted.mrpId;
        }
        lines.push({
          supplierItemId: applied.supplierItemId,
          itemLabel: `${item.inventoryItemName} (${item.uomSymbol})`,
          currencyCode: quotation.currencyCode,
          unitPrice: item.unitPrice,
          contentUomId: item.contentUomId,
          contentUnitPrice: item.contentUnitPrice,
          mrpId,
          schemeBuyQty: item.schemeBuyQty ?? null,
          schemeFreeQty: item.schemeFreeQty ?? null,
          scales: item.scales,
        });
      }
      const sites = siteIds.length > 0 ? siteIds : [null];
      let written = 0;
      for (const siteId of sites) {
        const prices = await this.supplierItemPrices.postQuotationPrices(
          quotation.id,
          { purchasingOrgId: quotation.purchasingOrganizationId, siteId },
          lines,
          {
            validFrom: quotation.validFrom,
            validTo: quotation.validTo ?? null,
            note: `Quotation ${quotation.quotationNumber}`,
          },
        );
        changes.push(...prices.map(PoQuotationsService.priceSet));
        written += prices.length;
      }
      await this.quotations.post(quotation, userId, changes);
      return written;
    });
    const postedTo = siteIds.length > 0 ? pluralize('site', siteIds.length, true) : 'the purchasing organization';
    this.logger.log(`Posted quotation ${quotation.quotationNumber}: ${posted} prices`);
    return { success: true, message: `Posted ${pluralize('price', posted, true)} to ${postedTo}.` };
  }

  // Returns a quotation with its lines, the currencies its supplier is ordered from in and what the organization lets the
  // purchasing organization add while quoting
  async findById(id: string): Promise<PoQuotationDetailDto> {
    const quotation = await this.quotations.findDetail(id);
    const [orderCurrencyCodes, rules, postedSiteIds] = await Promise.all([
      this.supplierItemPrices.findOrderCurrencyCodes(quotation.supplierId, quotation.purchasingOrganizationId),
      this.purchasingOrgSupplierSettings.findForPurchasingOrg(quotation.purchasingOrganizationId),
      quotation.postedAt ? this.supplierItemPrices.findQuotationSiteIds(id) : Promise.resolve([]),
    ]);
    const problems = quotation.postedAt ? new Map() : await this.lineProblems(quotation, quotation.items, rules);
    const items = quotation.items.map((item) => PoQuotationItemDto.withProblems(item, problems.get(item.id) ?? []));
    return PoQuotationDetailDto.of(quotation, orderCurrencyCodes, rules, postedSiteIds, items);
  }

  // Returns the purchasing organization's quotations from every supplier
  findForTable(state: TableState): Promise<{ result: SupplierQuotationDto[]; count: number }> {
    return this.quotations.findForTable(state);
  }

  // Returns one page of what the quotation's posting wrote, created or changed
  findPostingChangesForTable(
    quotationId: string,
    state: TableState,
  ): Promise<{ result: SupplierQuotationPostingChangeDto[]; count: number }> {
    return this.quotations.findPostingChangesForTable(quotationId, state);
  }

  // Counts a quotation's lines and its posting's changes
  findCounts(id: string): Promise<SupplierQuotationCountsDto> {
    return this.quotations.findCounts(id);
  }

  // Returns whether the quotation can be posted to every site and to each of its sites, and what stops it
  async findPostingOptions(id: string, workspace: PurchasingOrgWorkspace): Promise<QuotationPostingOptionsDto> {
    const quotation = await this.quotations.requireQuotation(id);
    const lines = (await this.quotations.findItems(id)).map(SupplierQuotationItemDto.from);
    const rules = await this.purchasingOrgSupplierSettings.findForPurchasingOrg(quotation.purchasingOrganizationId);
    const problems = await this.lineProblems(quotation, lines, rules);
    const targetOf = (siteIds: string[]): QuotationPostingTarget => {
      const blocking = lines.flatMap((line) =>
        (problems.get(line.id) ?? [])
          .filter((problem) => PoQuotationsService.blocks(problem, siteIds))
          .map((problem) => ({
            lineId: line.id,
            inventoryItemName: line.inventoryItemName,
            uomSymbol: line.uomSymbol,
            code: problem.code,
            message: problem.message,
          })),
      );
      return { canPost: !quotation.postedAt && lines.length > 0 && blocking.length === 0, problems: blocking };
    };
    return QuotationPostingOptionsDto.of(
      targetOf([]),
      workspace.siteIds.map((siteId) => ({ siteId, ...targetOf([siteId]) })),
    );
  }

  // Deletes a quotation; removing its posting first takes back its prices and what else its posting created or changed
  async delete(id: string): Promise<SuccessResponseDto> {
    const quotation = await this.quotations.requireQuotation(id);
    const takenBack = await this.database.runInTransaction(async () => {
      await this.quotations.leavePurchase(id);
      const result = quotation.postedAt ? await this.takeBackPosting(quotation) : null;
      await this.quotations.delete(id);
      return result;
    });
    return {
      success: true,
      message: [
        `Quotation "${quotation.quotationNumber}" deleted.`,
        takenBack && PoQuotationsService.keptNote(takenBack),
      ]
        .filter(Boolean)
        .join(' '),
    };
  }

  // Removes a line from a draft quotation
  async removeItem(quotationId: string, id: string): Promise<SuccessResponseDto> {
    const quotation = await this.quotations.requireQuotation(quotationId);
    await this.quotations.removeItem(quotation, id);
    return { success: true, message: 'Line removed.' };
  }

  // Removes the quotation's posting as though it was never posted: its prices go and earlier prices return, codes it
  // replaced come back, and the supplier items and MRPs it created go unless something uses them by now
  async removePosting(quotationId: string): Promise<SuccessResponseDto> {
    const quotation = await this.quotations.requireQuotation(quotationId);
    if (!quotation.postedAt) throw new NotFoundException('The quotation is not posted.');
    await this.quotations.assertCanBecomeDraft(quotation);
    const takenBack = await this.database.runInTransaction(() => this.takeBackPosting(quotation));
    this.logger.log(`Removed the posting of quotation ${quotation.quotationNumber}: ${takenBack.prices} prices`);
    return {
      success: true,
      message: [
        `Removed ${pluralize('price', takenBack.prices, true)} from the purchasing organization.`,
        PoQuotationsService.keptNote(takenBack),
      ]
        .filter(Boolean)
        .join(' '),
    };
  }

  // Works out why each line can't be posted: its unit, its supplier item, its MRP, and prices already starting that day
  private async lineProblems(
    quotation: { supplierId: string; purchasingOrganizationId: string; validFrom: string },
    lines: SupplierQuotationItemDto[],
    rules: { quotationsAddSupplierItems: boolean; quotationsAddMrps: boolean },
  ): Promise<Map<string, QuotationLineProblem[]>> {
    const [allowedUnits, supplierItems] = await Promise.all([
      this.inventoryItems.findAllowedUomIdsForItems([...new Set(lines.map((line) => line.inventoryItemId))]),
      Promise.all(
        lines.map((line) =>
          this.supplierItems.findByItemAndUnit(quotation.supplierId, line.inventoryItemId, line.uomId),
        ),
      ),
    ]);
    const supplierItemIdOf = new Map(lines.map((line, index) => [line.id, supplierItems[index]?.id]));
    const sameDayPrices = await this.supplierItemPrices.findPricesStartingOn(
      quotation.purchasingOrganizationId,
      supplierItems.flatMap((supplierItem) => (supplierItem ? [supplierItem.id] : [])),
      quotation.validFrom,
    );
    const startDay = format(parseISO(quotation.validFrom), 'd MMM yyyy');

    return new Map(
      lines.map((line) => {
        const problems: QuotationLineProblem[] = [];
        if (!allowedUnits.get(line.inventoryItemId)?.includes(line.uomId)) {
          problems.push({
            code: QuotationLineProblemCodeValues.UNIT_NOT_USABLE,
            message: `${line.uomSymbol} is no longer a unit of this item.`,
            siteIds: [],
          });
        }
        const supplierItemId = supplierItemIdOf.get(line.id);
        if (!supplierItemId && !rules.quotationsAddSupplierItems) {
          problems.push({
            code: QuotationLineProblemCodeValues.SUPPLIER_ITEM_NOT_ALLOWED,
            message: `The supplier has no item in ${line.uomSymbol}, and only your organization can add one.`,
            siteIds: [],
          });
        }
        const mrpUnrecorded = line.mrp !== null && line.mrpId === null;
        if (mrpUnrecorded && !rules.quotationsAddMrps) {
          problems.push({
            code: QuotationLineProblemCodeValues.MRP_NOT_RECORDED,
            message: `MRP ${line.mrp?.currency} ${line.mrp?.value} isn't recorded, and only your organization can add it.`,
            siteIds: [],
          });
        }
        const clashes = mrpUnrecorded
          ? []
          : sameDayPrices.filter((price) => price.supplierItemId === supplierItemId && price.mrpId === line.mrpId);
        if (clashes.some((price) => price.siteId === null)) {
          problems.push({
            code: QuotationLineProblemCodeValues.PRICE_STARTS_SAME_DAY_EVERY_SITE,
            message: `A price for every site already starts ${startDay}.`,
            siteIds: [],
          });
        }
        const clashSiteIds = clashes.flatMap((price) => (price.siteId ? [price.siteId] : []));
        if (clashSiteIds.length > 0) {
          problems.push({
            code: QuotationLineProblemCodeValues.PRICE_STARTS_SAME_DAY_AT_SITES,
            message: `A price already starts ${startDay} at ${pluralize('site', clashSiteIds.length, true)}.`,
            siteIds: clashSiteIds,
          });
        }
        return [line.id, problems];
      }),
    );
  }

  // The quantity breaks entered on a quotation line as it stores them, refusing ones that are wrong
  private static scalesOf(entered: ScaleInput[] | undefined, currencyCode: string): SupplierPriceScale[] {
    if (!entered) return [];
    const { scales, errors } = storedScales(entered, currencyCode);
    if (errors.length > 0) {
      throw new BadRequestException({
        label: 'Quantity Breaks Not Valid',
        detail:
          "Each quantity break starts at its own quantity above zero and has a price above zero in the quotation's currency.",
        errors,
      });
    }
    return scales;
  }

  // Refuses posting while a line has a problem blocking it at the chosen sites, or at every site when none is chosen
  private static assertPostable(
    lines: SupplierQuotationItemDto[],
    problems: Map<string, QuotationLineProblem[]>,
    siteIds: string[],
  ): void {
    const blocking = lines.flatMap((line) =>
      (problems.get(line.id) ?? [])
        .filter((problem) => PoQuotationsService.blocks(problem, siteIds))
        .map((problem) => `${line.inventoryItemName} (${line.uomSymbol}): ${problem.message}`),
    );
    if (blocking.length === 0) return;
    throw new BadRequestException({
      label: "Lines Can't Be Posted",
      detail: blocking.length > 1 ? `${blocking[0]} And ${blocking.length - 1} more.` : blocking[0],
    });
  }

  // Returns whether a line's problem stops posting to the chosen sites, or to every site when none is chosen
  private static blocks(problem: QuotationLineProblem, siteIds: string[]): boolean {
    switch (problem.code) {
      case QuotationLineProblemCodeValues.PRICE_STARTS_SAME_DAY_EVERY_SITE:
        return siteIds.length === 0;
      case QuotationLineProblemCodeValues.PRICE_STARTS_SAME_DAY_AT_SITES:
        return problem.siteIds.some((siteId) => siteIds.includes(siteId));
      default:
        return true;
    }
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

  // Takes back what the quotation's posting did, the latest change first: its prices go and earlier ones return, codes it
  // replaced come back while unchanged since, and the supplier items and MRPs it created are deleted unless anything else
  // uses them by now; counts the prices removed and what was kept
  private async takeBackPosting(quotation: SupplierQuotation): Promise<TakenBackPosting> {
    const takenBack: TakenBackPosting = { prices: 0, keptSupplierItems: 0, keptMrps: 0 };
    takenBack.prices = await this.supplierItemPrices.removeQuotationPrices(quotation.id);
    for (const change of await this.quotations.findPostingChanges(quotation.id)) {
      switch (change.kind) {
        case SupplierQuotationPostingChangeKindValues.SUPPLIER_ITEM_CODE_SET:
          if (change.supplierItemId && change.supplierItemCode) {
            await this.supplierItems.restoreQuotedCode(
              change.supplierItemId,
              change.previousSupplierItemCode,
              change.supplierItemCode,
            );
          }
          break;
        case SupplierQuotationPostingChangeKindValues.MRP_CREATED:
          if (change.mrpId && !(await this.mrps.deleteQuotedIfUnused(change.mrpId))) takenBack.keptMrps += 1;
          break;
        case SupplierQuotationPostingChangeKindValues.SUPPLIER_ITEM_CREATED:
          if (change.supplierItemId && !(await this.supplierItems.deleteQuotedIfUnused(change.supplierItemId))) {
            takenBack.keptSupplierItems += 1;
          }
          break;
      }
    }
    await this.quotations.removePosting(quotation);
    return takenBack;
  }

  // The line's quoted MRP in minor units of the quotation's currency; while the organization doesn't let the purchasing
  // organization record MRPs, it must be one the item has. Undefined when the request leaves it out, null when it clears it
  private async quotedMrp(
    quotation: SupplierQuotation,
    line: { inventoryItemId: string; uomId: string },
    mrp: CurrencyAmountDto | null | undefined,
  ): Promise<bigint | null | undefined> {
    if (mrp === undefined || mrp === null) return mrp;
    const { currencyCode } = quotation;
    if (mrp.currency !== currencyCode) {
      throw new BadRequestException({
        label: 'Wrong Currency',
        detail: `The MRP must be in the quotation's currency (${currencyCode}).`,
        errors: [{ field: 'mrp', message: `Must be in ${currencyCode}` }],
      });
    }
    const amount = majorToMinor(mrp.value, currencyCode, 'mrp');
    if (await this.purchasingOrgSupplierSettings.quotationsAddMrps(quotation.purchasingOrganizationId)) return amount;
    if (await this.mrps.hasAmount(line, currencyCode, amount)) return amount;
    throw new BadRequestException({
      label: 'MRP Not Recorded',
      detail: "Your organization doesn't let this purchasing organization record MRPs. Pick one of the item's MRPs.",
      errors: [{ field: 'mrp', message: "Not one of the item's MRPs" }],
    });
  }

  // Logs a price the posting wrote, keeping a copy of the price it replaced
  private static priceSet(price: PostedQuotationPrice): QuotationPostingChange {
    return {
      kind: SupplierQuotationPostingChangeKindValues.PRICE_SET,
      supplierItemId: price.supplierItemId,
      siteId: price.siteId,
      mrpId: price.mrpId,
      previousUnitPrice: price.replaced?.unitPrice ?? null,
      previousCurrencyCode: price.replaced?.currencyCode ?? null,
      unitPrice: price.unitPrice,
      currencyCode: price.currencyCode,
    };
  }

  // Says how many supplier items and MRPs a removed posting had to keep because something uses them; empty when none
  private static keptNote(takenBack: TakenBackPosting): string {
    const kept = [
      takenBack.keptSupplierItems > 0 && pluralize('supplier item', takenBack.keptSupplierItems, true),
      takenBack.keptMrps > 0 && pluralize('MRP', takenBack.keptMrps, true),
    ].filter(Boolean);
    return kept.length > 0 ? `Kept ${kept.join(' and ')} the posting created, as other records now use them.` : '';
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

  // The quantities a line is entered with, each on its field
  private static quantitiesOf(
    uomId: string,
    fields: Pick<SupplierQuotationItemFieldsDto, 'schemeBuyQty' | 'schemeFreeQty' | 'scales'>,
  ) {
    return [
      { uomId, quantity: fields.schemeBuyQty, field: 'schemeBuyQty' },
      { uomId, quantity: fields.schemeFreeQty, field: 'schemeFreeQty' },
      ...(fields.scales ?? []).map((scale, index) => ({
        uomId,
        quantity: scale.fromQty,
        field: `scales.${index}.fromQty`,
      })),
    ];
  }
}
