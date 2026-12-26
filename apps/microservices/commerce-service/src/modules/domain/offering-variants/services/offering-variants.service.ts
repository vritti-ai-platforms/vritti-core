import { Injectable, Logger } from '@nestjs/common';
import { compareCount, type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, asc, eq, inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { type CurrencyAmountDto, majorToMinor } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  BOM_RULES,
  type FulfilmentType,
  FulfilmentTypeValues,
  type HeldPropertyValue,
  heldValueCodeSegment,
  heldValueKey,
  heldValueOf,
  heldValueRow,
  type NewOfferingVariant,
  type OfferingVariant,
  offeringBom,
  offeringPropertyValues,
  offeringVariantPropertyValues,
  offeringVariants,
} from '@/db/schema';
import { OfferingVariantDto, type OfferingVariantTableRowDto } from '../dto/entity/offering-variant.dto';
import { OfferingVariantCountsDto } from '../dto/entity/offering-variant-counts.dto';
import type { VariantCombinationsDto } from '../dto/entity/variant-combination.dto';
import type { BulkClearVariantsTaxClassDto } from '../dto/request/bulk-clear-variants-tax-class.dto';
import type { BulkDeleteVariantsDto } from '../dto/request/bulk-delete-variants.dto';
import type { BulkSetVariantsStatusDto } from '../dto/request/bulk-set-variants-status.dto';
import type { BulkSetVariantsTaxClassDto } from '../dto/request/bulk-set-variants-tax-class.dto';
import type { CreateVariantDto } from '../dto/request/create-variant.dto';
import type { GenerateVariantsDto } from '../dto/request/generate-variants.dto';
import type { PreviewCombinationsDto } from '../dto/request/preview-combinations.dto';
import type { SetVariantFulfilmentDto } from '../dto/request/set-variant-fulfilment.dto';
import type { SetVariantTaxClassDto } from '../dto/request/set-variant-tax-class.dto';
import type { UpdateVariantDto } from '../dto/request/update-variant.dto';
import {
  type OfferingRef,
  OfferingVariantsDomainRepository,
  type OfferingVariantTableRow,
  type VariantOptionRow,
  type VariantOptionValueRow,
  type VariantProperty,
  type VariantWithBomCount,
} from '../repositories/offering-variants.repository';

@Injectable()
export class OfferingVariantsDomainService {
  private readonly logger = new Logger(OfferingVariantsDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    code: { column: offeringVariants.code, type: 'string' },
    externalSku: { column: offeringVariants.externalSku, type: 'string' },
  };
  private static readonly FILTER_FIELD_MAP: FieldMap = {
    isActive: { column: offeringVariants.isActive, type: 'boolean' },
    salesUomId: { column: offeringVariants.salesUomId, type: 'string' },
    taxClassId: { column: offeringVariants.taxClassId, type: 'string' },
    isTaxClassOverridden: { column: offeringVariants.isTaxClassOverridden, type: 'boolean' },
    fulfilmentType: { column: offeringVariants.fulfilmentType, type: 'string' },
    isFulfilmentOverridden: { column: offeringVariants.isFulfilmentOverridden, type: 'boolean' },
    bomLineCount: {
      expression: compareCount(
        sql`(select count(*) from ${offeringBom} where ${offeringBom.variantId} = ${offeringVariants.id})`,
      ),
      type: 'number',
    },
    'property:*': {
      wildcardExpression: ({ key: propertyId, values: valueIds, operator }) => {
        const holdsValue = sql`(exists (
          select 1 from ${offeringVariantPropertyValues}
          where ${offeringVariantPropertyValues.variantId} = ${offeringVariants.id}
            and ${offeringVariantPropertyValues.propertyId} = ${propertyId}
            and ${inArray(offeringVariantPropertyValues.valueId, valueIds)}
        ) or exists (
          select 1 from ${offeringPropertyValues}
          where ${offeringPropertyValues.offeringId} = ${offeringVariants.offeringId}
            and ${offeringPropertyValues.propertyId} = ${propertyId}
            and ${inArray(offeringPropertyValues.valueId, valueIds)}
        ))`;
        return operator === 'isNotAnyOf' ? sql`not ${holdsValue}` : holdsValue;
      },
      keyFormat: 'uuid',
      valueFormat: 'uuid',
      type: 'string',
    },
  };

  constructor(private readonly repository: OfferingVariantsDomainRepository) {}

  // One combination, added by hand rather than generated from the matrix
  async create(data: CreateVariantDto): Promise<CreateResponseDto<OfferingVariantDto>> {
    const { created } = await this.runGenerate({
      offeringId: data.offeringId,
      salesUomId: data.salesUomId,
      combinations: [{ valueIds: data.valueIds }],
    });
    if (created.length === 0) {
      throw new ConflictException({
        label: 'Variant Exists',
        detail: 'A variant with this combination already exists.',
      });
    }
    if (data.externalSku) await this.repository.update(created[0].id, { externalSku: data.externalSku });
    // Re-read rather than decorating the insert's own rows: `returning()` carries no joined names
    return { success: true, message: `"${created[0].code}" created.`, data: await this.findById(created[0].id) };
  }

  // Creates every selected combination that does not exist yet.
  async generate(data: GenerateVariantsDto): Promise<SuccessResponseDto> {
    const { message } = await this.runGenerate(data);
    return { success: true, message };
  }

  // The one variant an offering without variant options sells as: it names no values, so its Code is the offering's own
  async createStandalone(offeringId: string, salesUomId: string): Promise<OfferingVariant> {
    const { created } = await this.runGenerate(
      { offeringId, salesUomId, combinations: [{ valueIds: [] }] },
      { standalone: true },
    );
    if (created.length === 0) {
      throw new ConflictException({
        label: 'Variant Exists',
        detail: 'This offering already has its variant.',
      });
    }
    return created[0];
  }

  async update(id: string, data: Omit<UpdateVariantDto, 'id'>): Promise<SuccessResponseDto> {
    const { variant } = await this.requireVariant(id);
    if (data.isActive) await this.assertBomSatisfied(variant);
    const { inventoryItemMrpId, mrp, ...fields } = data;
    await this.repository.update(id, { ...fields, ...(await this.mrpOf(variant, inventoryItemMrpId, mrp)) });
    return { success: true, message: `"${variant.code}" updated.` };
  }

  // The batch form of the isActive flip.
  async bulkSetStatus(data: BulkSetVariantsStatusDto): Promise<SuccessResponseDto> {
    const offering = await this.repository.findOffering(data.offeringId);
    if (!offering) throw new NotFoundException('Offering not found.');

    const variants = await this.repository.findManyInOffering(data.offeringId, data.ids);
    if (variants.length !== data.ids.length) {
      throw new NotFoundException({
        label: 'Variants Not Found',
        detail: `Some of the selected variants no longer belong to "${offering.name}". Refresh and try again.`,
      });
    }

    if (data.isActive) {
      const missing = variants.filter((variant) => variant.bomLineCount < BOM_RULES[variant.fulfilmentType].min);
      if (missing.length > 0) {
        throw new ConflictException({
          label: 'No Bill Of Materials',
          detail: `${pluralize('variant', missing.length, true)} in this selection still need components before they can be sold: ${missing.map((variant) => `"${variant.code}"`).join(', ')}.`,
        });
      }
    }

    await this.repository.bulkSetStatus(data.ids, data.isActive);
    this.logger.log(`Bulk ${data.isActive ? 'activated' : 'deactivated'} ${data.ids.length} variants`);
    return {
      success: true,
      message: `${pluralize('variant', variants.length, true)} marked ${data.isActive ? 'active' : 'inactive'}.`,
    };
  }

  // The batch form of setTaxClass.
  async bulkSetTaxClass(data: BulkSetVariantsTaxClassDto): Promise<SuccessResponseDto> {
    const offering = await this.requireReachableOffering(data.offeringId);

    const variants = await this.requireVariantsInOffering(offering, data.ids);

    await this.repository.bulkSetTaxClass(data.ids, data.taxClassId, true);
    this.logger.log(`Bulk overrode tax class on ${data.ids.length} variants of ${offering.code}`);
    return {
      success: true,
      message: `Tax class overridden on ${pluralize('variant', variants.length, true)}.`,
    };
  }

  // The batch form of clearTaxClassOverride — each selected variant resynchronises with the offering
  async bulkClearTaxClass(data: BulkClearVariantsTaxClassDto): Promise<SuccessResponseDto> {
    const offering = await this.requireReachableOffering(data.offeringId);
    const variants = await this.requireVariantsInOffering(offering, data.ids);

    await this.repository.bulkSetTaxClass(data.ids, offering.taxClassId, false);
    this.logger.log(`Bulk cleared tax class override on ${data.ids.length} variants of ${offering.code}`);
    return {
      success: true,
      message: `${pluralize('variant', variants.length, true)} now follow "${offering.name}".`,
    };
  }

  // Replaces what one variant holds of its own for a property it is not made from
  async setPropertyValues(
    id: string,
    property: VariantProperty,
    values: HeldPropertyValue[],
  ): Promise<SuccessResponseDto> {
    const { variant } = await this.requireVariant(id);

    await this.repository.transaction(async () => {
      await this.repository.deleteVariantValuesOfProperty([id], property.id);
      await this.repository.insertVariantValues(this.valueRows([id], property, values));
      await this.repository.refreshFacets([id]);
    });

    this.logger.log(`Set ${property.name} on variant ${variant.code} (${id})`);
    return {
      success: true,
      message:
        values.length === 0
          ? `"${property.name}" cleared on "${variant.code}".`
          : `"${property.name}" saved on "${variant.code}".`,
    };
  }

  // The batch form of setPropertyValues: one property across many variants of one offering
  async bulkSetPropertyValues(
    data: { offeringId: string; ids: string[] },
    property: VariantProperty,
    values: HeldPropertyValue[],
  ): Promise<SuccessResponseDto> {
    const offering = await this.requireReachableOffering(data.offeringId);
    const variants = await this.requireVariantsInOffering(offering, data.ids);

    await this.repository.transaction(async () => {
      await this.repository.deleteVariantValuesOfProperty(data.ids, property.id);
      await this.repository.insertVariantValues(this.valueRows(data.ids, property, values));
      await this.repository.refreshFacets(data.ids);
    });

    this.logger.log(`Bulk set "${property.name}" on ${data.ids.length} variants of ${offering.code}`);
    return {
      success: true,
      message:
        values.length === 0
          ? `"${property.name}" cleared on ${pluralize('variant', variants.length, true)}.`
          : `"${property.name}" set on ${pluralize('variant', variants.length, true)}.`,
    };
  }

  // Rewrites the cached facets of an offering's variants, after its properties or the values it holds change
  async refreshFacetsOfOffering(offeringId: string): Promise<void> {
    await this.repository.refreshFacetsOfOffering(offeringId);
  }

  // Rewrites the cached facets of every variant showing a property, after it or one of its values is renamed
  async refreshFacetsShowing(propertyCode: string): Promise<void> {
    await this.repository.refreshFacetsShowing(propertyCode);
  }

  // Rewrites the cached facets of every variant showing a number in a unit, after the unit is renamed
  async refreshFacetsUsingUnit(uomId: string): Promise<void> {
    await this.repository.refreshFacetsUsingUnit(uomId);
  }

  // Rewrites the cached facets of every variant sold under a category, after a property joins or leaves it
  async refreshFacetsUnderCategory(categoryId: string): Promise<void> {
    await this.repository.refreshFacetsUnderCategory(categoryId);
  }

  // Pins this variant's own tax class, exempting it from the offering's cascade from here on
  async setTaxClass(id: string, data: SetVariantTaxClassDto): Promise<SuccessResponseDto> {
    const { variant } = await this.requireVariant(id);
    await this.repository.update(id, { taxClassId: data.taxClassId, isTaxClassOverridden: true });
    this.logger.log(`Overrode tax class on variant ${variant.code} (${id})`);
    return { success: true, message: `Tax class overridden on "${variant.code}".` };
  }

  // Drops the override and resynchronises with the parent offering
  async clearTaxClassOverride(id: string): Promise<SuccessResponseDto> {
    const { variant, offering } = await this.requireVariant(id);
    if (!variant.isTaxClassOverridden) {
      return { success: true, message: `"${variant.code}" already follows its offering.` };
    }
    await this.repository.update(id, { taxClassId: offering.taxClassId, isTaxClassOverridden: false });
    this.logger.log(`Cleared tax class override on variant ${variant.code} (${id})`);
    return { success: true, message: `"${variant.code}" now follows "${offering.name}".` };
  }

  // Pins this variant's own fulfilment type, exempting it from the offering's cascade from here on.
  async setFulfilment(id: string, data: Omit<SetVariantFulfilmentDto, 'id'>): Promise<SuccessResponseDto> {
    const { variant } = await this.requireVariant(id);
    const next = data.fulfilmentType as FulfilmentType;
    if (variant.fulfilmentType === next && variant.isFulfilmentOverridden) {
      return { success: true, message: `"${variant.code}" already uses that fulfilment type.` };
    }

    await this.assertBomFits(variant, next);
    await this.repository.update(id, { fulfilmentType: next, isFulfilmentOverridden: true });
    this.logger.log(`Overrode fulfilment on variant ${variant.code} (${id}) to ${next}`);
    return { success: true, message: `"${variant.code}" is now ${next.toLowerCase()}.` };
  }

  // Drops the override and resynchronises with the parent offering
  async clearFulfilmentOverride(id: string): Promise<SuccessResponseDto> {
    const { variant, offering } = await this.requireVariant(id);
    if (!variant.isFulfilmentOverridden) {
      return { success: true, message: `"${variant.code}" already follows its offering.` };
    }

    await this.assertBomFits(variant, offering.fulfilmentType);
    await this.repository.update(id, { fulfilmentType: offering.fulfilmentType, isFulfilmentOverridden: false });
    this.logger.log(`Cleared fulfilment override on variant ${variant.code} (${id})`);
    return { success: true, message: `"${variant.code}" now follows "${offering.name}".` };
  }

  async findById(id: string): Promise<OfferingVariantDto> {
    const variant = await this.repository.findByIdWithNames(id);
    if (!variant) throw new NotFoundException('Variant not found.');
    await this.requireReachableOffering(variant.offeringId);
    return this.toDto(variant);
  }

  // Returns paginated, filtered, sorted variants of one offering for the data table
  async findForTable(
    offeringId: string,
    state: TableState,
  ): Promise<{ result: OfferingVariantTableRowDto[]; count: number }> {
    await this.requireReachableOffering(offeringId);

    const filterWhere = FilterProcessor.buildWhere(state.filters, OfferingVariantsDomainService.FILTER_FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, OfferingVariantsDomainService.SEARCH_FIELD_MAP);
    const where = and(eq(offeringVariants.offeringId, offeringId), filterWhere, searchWhere) as SQL;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, {
      ...OfferingVariantsDomainService.SEARCH_FIELD_MAP,
      ...OfferingVariantsDomainService.FILTER_FIELD_MAP,
    });
    const { limit = 20, offset = 0 } = state.pagination;

    const { result: rows, count } = await this.repository.findForTable({
      where,
      orderBy: orderBy.length > 0 ? orderBy : [asc(offeringVariants.code)],
      limit,
      offset,
    });

    return { result: rows.map((row) => this.toTableRow(row)), count };
  }

  // The subset of these codes that name a variant of this offering
  async findCodesInOffering(offeringId: string, codes: string[]): Promise<string[]> {
    await this.requireReachableOffering(offeringId);
    return this.repository.findCodesInOffering(offeringId, codes);
  }

  // Variant options for a storefront's own picker — which variant a product page is about
  async findOptions(query: {
    search?: string;
    excludeIds?: string[];
    limit?: number;
    offset?: number;
  }): Promise<{ items: VariantOptionRow[]; total: number }> {
    const { options, totalCount } = await this.repository.findOptions({
      search: query.search,
      excludeIds: query.excludeIds,
      limit: Math.min(query.limit ?? 50, 200),
      offset: query.offset ?? 0,
    });
    return {
      items: options.map((option) => ({ id: String(option.value), code: option.label })),
      total: totalCount ?? 0,
    };
  }

  // Returns paginated active variant options for the select component — one offering's when offeringId is given
  async findForSelect(
    query: SelectOptionsQueryDto & { offeringId?: string; catalogId?: string },
  ): Promise<SelectQueryResult> {
    if (query.offeringId) await this.requireReachableOffering(query.offeringId);
    return this.repository.findVariantsForSelect(selectPageOptions(query), {
      offeringId: query.offeringId,
      catalogId: query.catalogId,
    });
  }

  // Flat rows for the file export, scoped to one offering.
  async findForExport(offeringId: string, page: { limit: number; offset: number }): Promise<Record<string, unknown>[]> {
    await this.requireReachableOffering(offeringId);
    const rows = await this.repository.findForExport(offeringId, page);
    return rows.map((row) => ({
      Code: row.code,
      'External Code': row.externalSku ?? '',
      Combination: row.values.map((value) => value.value).join(' \u00b7 '),
      'Sold in': row.salesUomName,
      'Tax Class': row.taxClassName,
      'Tax Class Overridden': row.isTaxClassOverridden ? 'Yes' : 'No',
      Fulfilment: row.fulfilmentType,
      'Fulfilment Overridden': row.isFulfilmentOverridden ? 'Yes' : 'No',
      Components: row.bomLineCount,
      Status: row.isActive && row.isOfferingActive ? 'Active' : 'Inactive',
    }));
  }

  async previewCombinations(data: PreviewCombinationsDto): Promise<VariantCombinationsDto> {
    const offering = await this.requireReachableOffering(data.offeringId);
    const valueRows = await this.repository.findVariantOptionValues(data.offeringId);
    const byValueId = new Map(valueRows.map((row) => [row.id, row]));

    const axes = data.axes
      .map((axis) => axis.valueIds.map((id) => this.requireValueOnOption(id, axis.propertyId, byValueId)))
      .filter((axis) => axis.length > 0)
      .sort((a, b) => a[0].optionSortOrder - b[0].optionSortOrder);

    if (axes.length === 0) return { combinations: [], total: 0, existingCount: 0 };

    const product = axes.reduce<VariantOptionValueRow[][]>(
      (acc, axis) => acc.flatMap((row) => axis.map((value) => [...row, value])),
      [[]],
    );

    const existing = await this.existingCombinationKeys(data.offeringId);
    const combinations = product.map((ordered) => ({
      valueIds: ordered.map((row) => row.id),
      code: this.deriveCode(offering.code, ordered),
      labels: ordered.map((row) => row.value).join(' \u00b7 '),
      exists: existing.has(this.combinationKey(ordered)),
    }));

    return {
      combinations,
      total: combinations.length,
      existingCount: combinations.filter((combination) => combination.exists).length,
    };
  }

  // Counts a variant's bill-of-materials lines, one per tab of its detail page
  async findCounts(id: string): Promise<OfferingVariantCountsDto> {
    return OfferingVariantCountsDto.from(await this.repository.findCountsOrThrow(id));
  }

  async delete(id: string): Promise<SuccessResponseDto> {
    const { variant } = await this.requireVariant(id);

    // Order lines keep their own copy of the variant and its bill of materials, so only a checkout still to become
    // orders holds a delete back
    const openCheckouts = await this.repository.countOpenCheckouts(id);
    if (openCheckouts > 0) {
      throw new ConflictException({
        label: 'Variant In Checkout',
        detail: `"${variant.code}" is in ${pluralize('checkout', openCheckouts, true)} still waiting to become an order. Try again once the shopper pays or the checkout expires.`,
      });
    }

    await this.repository.delete(id);
    return { success: true, message: `"${variant.code}" deleted.` };
  }

  // The batch form of delete — refused whole, naming each variant and why, while any selected one is no longer in the
  // offering or a checkout still to become an order holds it
  async bulkDelete(data: BulkDeleteVariantsDto): Promise<SuccessResponseDto> {
    const offering = await this.requireReachableOffering(data.offeringId);
    const requested = [...new Set(data.ids)];
    const variants = await this.repository.findManyForDelete(offering.id, requested);
    const found = new Set(variants.map((variant) => variant.id));
    const errors = [
      ...requested
        .filter((id) => !found.has(id))
        .map((id) => ({ field: `ids.${id}`, message: `No longer a variant of "${offering.name}"` })),
      ...variants
        .filter((variant) => variant.openCheckouts > 0)
        .map((variant) => ({
          field: `ids.${variant.id}`,
          message: `"${variant.code}" is in ${pluralize('checkout', variant.openCheckouts, true)} still waiting to become an order.`,
        })),
    ];
    if (errors.length > 0) {
      throw new ConflictException({
        label: 'Variants Cannot Be Removed',
        detail: `${pluralize('selected variant', errors.length, true)} can't be removed; untick them and remove the rest.`,
        errors,
      });
    }

    await this.repository.bulkDelete(requested);
    this.logger.log(`Bulk deleted ${requested.length} variants of ${offering.code}`);
    return { success: true, message: `${pluralize('variant', requested.length, true)} removed.` };
  }

  // Shared by generate(), create() and createStandalone(): returns the rows it inserted, so a single-variant create can
  // report the variant it actually made rather than guessing at the end of a sorted list.
  private async runGenerate(
    data: GenerateVariantsDto,
    options: { standalone?: boolean } = {},
  ): Promise<{ created: OfferingVariant[]; message: string }> {
    const offering = await this.requireReachableOffering(data.offeringId);
    const optionCount = await this.repository.countVariantOptions(data.offeringId);
    if (optionCount === 0 && !options.standalone) {
      throw new ConflictException({
        label: 'No Variant Options',
        detail: `"${offering.name}" has no variant options yet. Mark at least one property as a variant option first.`,
      });
    }
    if (optionCount > 0 && options.standalone) {
      throw new ConflictException({
        label: 'Has Variant Options',
        detail: `"${offering.name}" has variant options, so its variants are generated from them.`,
      });
    }

    const valueRows = await this.repository.findVariantOptionValues(data.offeringId);
    const byValueId = new Map(valueRows.map((row) => [row.id, row]));
    const existing = await this.existingCombinationKeys(data.offeringId);

    const planned: { valueIds: string[]; ordered: VariantOptionValueRow[]; code: string; key: string }[] = [];
    const seen = new Set<string>();

    for (const combination of data.combinations) {
      const ordered = this.resolveCombination(combination.valueIds, byValueId);
      const key = this.combinationKey(ordered);
      if (existing.has(key) || seen.has(key)) continue;
      seen.add(key);
      planned.push({ valueIds: combination.valueIds, ordered, code: this.deriveCode(offering.code, ordered), key });
    }

    if (planned.length === 0) {
      return { created: [], message: 'Nothing to create — every selected combination already exists.' };
    }

    await this.assertCodesFree(planned.map((plan) => plan.code));

    const created = await this.repository.transaction(async () => {
      const inserted = await this.repository.insertVariants(
        planned.map((plan) => ({
          offeringId: data.offeringId,
          code: plan.code,
          salesUomId: data.salesUomId,
          taxClassId: offering.taxClassId,
          fulfilmentType: offering.fulfilmentType,
          combinationKey: plan.key,
          isActive: offering.fulfilmentType === FulfilmentTypeValues.SERVICE,
        })),
      );

      await this.repository.insertVariantValues(
        inserted.flatMap((variant, index) =>
          planned[index].ordered.map((row) => ({
            variantId: variant.id,
            propertyId: row.propertyId,
            ...heldValueRow(heldValueOf(row)),
          })),
        ),
      );

      await this.repository.refreshFacets(inserted.map((variant) => variant.id));
      return inserted;
    });

    const skipped = data.combinations.length - planned.length;
    this.logger.log(`Generated ${planned.length} variants for ${offering.code}`);
    return {
      created,
      message: `${pluralize('variant', planned.length, true)} created${skipped > 0 ? `. ${skipped} already existed` : ''}.`,
    };
  }

  // Code = offering code + one segment per variant option, in option order
  private deriveCode(offeringCode: string, ordered: VariantOptionValueRow[]): string {
    return [offeringCode, ...ordered.flatMap((row) => heldValueCodeSegment(row) ?? [])].join('-');
  }

  // What tells one combination of an offering from another: a list entry by its id, any other value by its property
  // and the value itself
  private combinationKey(ordered: VariantOptionValueRow[]): string {
    return ordered
      .map((row) => (row.valueId === null ? `${row.propertyId}:${heldValueKey(heldValueOf(row))}` : row.valueId))
      .sort()
      .join('|');
  }

  private async existingCombinationKeys(offeringId: string): Promise<Set<string>> {
    return new Set(await this.repository.findCombinationKeys(offeringId));
  }

  // Two different combinations can derive the same Code once a variant may skip an option — a value coded "s" on Size
  // and another on Colour both yield "<offering>-s".
  private async assertCodesFree(codes: string[]): Promise<void> {
    const seen = new Set<string>();
    const duplicated = codes.filter((code) => {
      if (seen.has(code)) return true;
      seen.add(code);
      return false;
    });
    if (duplicated.length > 0) {
      throw new ConflictException({
        label: 'Duplicate Code',
        detail: `${[...new Set(duplicated)].map((code) => `"${code}"`).join(', ')} would be produced by more than one combination in this batch. Give the clashing values distinct codes.`,
      });
    }

    const taken = await this.repository.findTakenCodes(codes);
    if (taken.length > 0) {
      throw new ConflictException({
        label: 'Code Taken',
        detail: `${taken.map((code) => `"${code}"`).join(', ')} ${taken.length === 1 ? 'is' : 'are'} already in use. A Code is unique across the organization.`,
      });
    }
  }

  // A combination names at most one value per variant option, and need not name them all — an offering's options are
  // the axes available, not a set every variant has to fill.
  private requireValueOnOption(
    valueId: string,
    propertyId: string,
    byValueId: Map<string, VariantOptionValueRow>,
  ): VariantOptionValueRow {
    const row = byValueId.get(valueId);
    if (!row || row.propertyId !== propertyId) {
      throw new BadRequestException({
        label: 'Unknown Value',
        detail: 'One of the selected values does not belong to this offering.',
        errors: [{ field: 'axes', message: 'Unknown value' }],
      });
    }
    return row;
  }

  private resolveCombination(
    valueIds: string[],
    byValueId: Map<string, VariantOptionValueRow>,
  ): VariantOptionValueRow[] {
    const rows = valueIds.map((id) => {
      const row = byValueId.get(id);
      if (!row) {
        throw new BadRequestException({
          label: 'Unknown Value',
          detail: 'One of the selected values does not belong to this offering.',
          errors: [{ field: 'valueIds', message: 'Unknown value' }],
        });
      }
      return row;
    });
    const options = new Set(rows.map((row) => row.propertyId));
    if (options.size !== rows.length) {
      throw new BadRequestException({
        label: 'Duplicate Option',
        detail: 'A combination may name only one value per variant option.',
        errors: [{ field: 'valueIds', message: 'Two values from one option' }],
      });
    }
    return rows.sort((a, b) => a.optionSortOrder - b.optionSortOrder);
  }

  // Whether the components a variant already holds are legal under a fulfilment type it is moving to
  private async assertBomFits(variant: OfferingVariant, next: FulfilmentType): Promise<void> {
    const rule = BOM_RULES[next];
    const lines = await this.repository.countBomLines(variant.id);
    if (lines > rule.max) {
      throw new ConflictException({
        label: 'Too Many Components',
        detail: `"${variant.code}" holds ${pluralize('component', lines, true)}, but ${next.toLowerCase()} allows ${rule.max === 1 ? 'exactly one' : 'any number'}. Remove the extras first.`,
      });
    }
    if (variant.isActive && lines < rule.min) {
      throw new ConflictException({
        label: 'No Bill Of Materials',
        detail: `"${variant.code}" is on sale with ${pluralize('component', lines, true)}, which ${next.toLowerCase()} does not allow. Deactivate it first, or add components.`,
      });
    }
  }

  // A variant may only go active once its fulfilment type's bill of materials rule is met
  private async assertBomSatisfied(variant: OfferingVariant): Promise<void> {
    const rule = BOM_RULES[variant.fulfilmentType];
    const lines = await this.repository.findBomLines([variant.id]);
    if (lines.length < rule.min) {
      throw new ConflictException({
        label: 'No Bill Of Materials',
        detail: `"${variant.code}" needs at least ${pluralize('component', rule.min, true)} before it can be sold.`,
      });
    }
  }

  // A table row stops at what the list read selected — no inventory counterpart, because that join only runs for the
  // detail view
  private toTableRow(variant: OfferingVariantTableRow): OfferingVariantTableRowDto {
    return OfferingVariantDto.fromTableRow(variant, {
      values: variant.values,
      propertyValues: variant.propertyValues,
      bomLineCount: variant.bomLineCount,
      salesUomName: variant.salesUomName,
      taxClassName: variant.taxClassName,
      canMarkActive: variant.canMarkActive,
      canDelete: variant.canDelete,
    });
  }

  // The rows arrive with their many-to-one names already joined; the one-to-many collections ride along as aggregates,
  // so this is a pure mapping
  private toDto(variant: OfferingVariantTableRow): OfferingVariantDto {
    return OfferingVariantDto.from(variant, {
      values: variant.values,
      propertyValues: variant.propertyValues,
      bomLineCount: variant.bomLineCount,
      salesUomName: variant.salesUomName,
      canMarkActive: variant.canMarkActive,
      canDelete: variant.canDelete,
      taxClassName: variant.taxClassName,
    });
  }

  // Builds the rows each of the variants holds for the property
  private valueRows(variantIds: string[], property: VariantProperty, values: HeldPropertyValue[]) {
    const distinct = [...new Map(values.map((value) => [heldValueKey(value), value])).values()];
    return variantIds.flatMap((variantId) =>
      distinct.map((value) => ({ variantId, propertyId: property.id, ...heldValueRow(value) })),
    );
  }

  private async requireReachableOffering(offeringId: string): Promise<OfferingRef> {
    const offering = await this.repository.findOffering(offeringId);
    if (!offering) throw new NotFoundException('Offering not found.');
    return offering;
  }

  // Every id must still belong to this offering, so a stale selection cannot reach another's variants
  private async requireVariantsInOffering(offering: OfferingRef, ids: string[]): Promise<VariantWithBomCount[]> {
    const variants = await this.repository.findManyInOffering(offering.id, ids);
    if (variants.length !== ids.length) {
      throw new NotFoundException({
        label: 'Variants Not Found',
        detail: `Some of the selected variants no longer belong to "${offering.name}". Refresh and try again.`,
      });
    }
    return variants;
  }

  // Returns the parent alongside the variant, so a caller that needs the offering does not fetch the same row again
  // The MRP a variant is to hold. A variant made of one item takes one of that item's MRPs, and its amount is the
  // MRP's for as much of the MRP's unit as one sales unit holds, to a minor unit. A variant made of several items has
  // its amount entered by hand. Null for either clears it; neither sent leaves it as it is
  private async mrpOf(
    variant: OfferingVariant,
    inventoryItemMrpId: string | null | undefined,
    entered: CurrencyAmountDto | null | undefined,
  ): Promise<Pick<NewOfferingVariant, 'inventoryItemMrpId' | 'mrpAmount' | 'mrpCurrencyCode'> | undefined> {
    if (inventoryItemMrpId === undefined && entered === undefined) return undefined;
    if (!inventoryItemMrpId && !entered) return { inventoryItemMrpId: null, mrpAmount: null, mrpCurrencyCode: null };

    const bomLineCount = await this.repository.countBomLines(variant.id);
    if (inventoryItemMrpId) {
      const itemMrp = await this.repository.findItemMrp(variant.id, inventoryItemMrpId);
      if (!itemMrp || bomLineCount !== 1) {
        throw new BadRequestException({
          label: itemMrp ? 'Made Of Several Items' : 'Not An MRP Of This Variant',
          detail: itemMrp
            ? `"${variant.code}" is made of several items, so it has no single item's MRP. Enter its MRP instead.`
            : `Pick one of the MRPs of the item "${variant.code}" is made of.`,
          errors: [
            { field: 'inventoryItemMrpId', message: itemMrp ? 'Enter the MRP instead' : 'Not an MRP of its item' },
          ],
        });
      }
      if (itemMrp.stockUnitsPerBomUnit === null || itemMrp.stockUnitsPerMrpUnit === null) {
        throw new BadRequestException({
          label: 'Unit Not Convertible',
          detail: `The item of "${variant.code}" cannot be counted in the unit this MRP is for. Pick an MRP in a unit of the item.`,
          errors: [{ field: 'inventoryItemMrpId', message: 'In a unit the item cannot be counted in' }],
        });
      }
      const mrpUnits = new Decimal(itemMrp.quantity)
        .times(itemMrp.stockUnitsPerBomUnit)
        .div(itemMrp.stockUnitsPerMrpUnit);
      const amount = new Decimal(itemMrp.amount.toString()).times(mrpUnits).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
      if (amount.lte(0)) {
        throw new BadRequestException({
          label: 'MRP Too Small',
          detail: `One sales unit of "${variant.code}" holds too little of the item for this MRP to come to a minor unit.`,
          errors: [{ field: 'inventoryItemMrpId', message: 'Comes to nothing for one sales unit' }],
        });
      }
      return { inventoryItemMrpId, mrpAmount: BigInt(amount.toFixed(0)), mrpCurrencyCode: itemMrp.currencyCode };
    }

    if (!entered) return undefined;
    if (bomLineCount === 1) {
      throw new BadRequestException({
        label: "Pick The Item's MRP",
        detail: `"${variant.code}" is made of one item, so its MRP is one of that item's MRPs. Pick it instead of entering an amount.`,
        errors: [{ field: 'mrp', message: "Pick one of the item's MRPs" }],
      });
    }
    const mrpAmount = majorToMinor(entered.value, entered.currency, 'mrp');
    if (mrpAmount <= 0n) {
      throw new BadRequestException({
        label: 'Invalid MRP',
        detail: 'The MRP must be above zero.',
        errors: [{ field: 'mrp', message: 'Must be above zero' }],
      });
    }
    return { inventoryItemMrpId: null, mrpAmount, mrpCurrencyCode: entered.currency };
  }

  private async requireVariant(id: string): Promise<{ variant: OfferingVariant; offering: OfferingRef }> {
    const variant = await this.repository.findById(id);
    if (!variant) throw new NotFoundException('Variant not found.');
    const offering = await this.requireReachableOffering(variant.offeringId);
    return { variant, offering };
  }
}
