import type { AddOfferingPropertyDto } from '@commerce/offerings/dto/request/add-offering-property.dto';
import type { AddBomLineDto, UpdateBomLineDto } from '@commerce/offerings/dto/request/bom-line.dto';
import type { BulkClearVariantsTaxClassDto } from '@commerce/offerings/dto/request/bulk-clear-variants-tax-class.dto';
import type { BulkDeleteVariantsDto } from '@commerce/offerings/dto/request/bulk-delete-variants.dto';
import type { BulkSetOfferingStatusDto } from '@commerce/offerings/dto/request/bulk-set-offering-status.dto';
import type { BulkSetVariantsPropertyValuesDto } from '@commerce/offerings/dto/request/bulk-set-variants-property-values.dto';
import type { BulkSetVariantsStatusDto } from '@commerce/offerings/dto/request/bulk-set-variants-status.dto';
import type { BulkSetVariantsTaxClassDto } from '@commerce/offerings/dto/request/bulk-set-variants-tax-class.dto';
import type { CreateOfferingDto } from '@commerce/offerings/dto/request/create-offering.dto';
import type { CreateVariantDto } from '@commerce/offerings/dto/request/create-variant.dto';
import type { CreateVariantInventoryItemDto } from '@commerce/offerings/dto/request/create-variant-inventory-item.dto';
import type { GenerateVariantsDto } from '@commerce/offerings/dto/request/generate-variants.dto';
import type { SetFulfilmentDto } from '@commerce/offerings/dto/request/set-fulfilment.dto';
import type { SetOfferingPropertyValuesDto } from '@commerce/offerings/dto/request/set-offering-property-values.dto';
import type { SetTaxClassDto } from '@commerce/offerings/dto/request/set-tax-class.dto';
import type { SetVariantPropertyValuesDto } from '@commerce/offerings/dto/request/set-variant-property-values.dto';
import type { UpdateOfferingDto } from '@commerce/offerings/dto/request/update-offering.dto';
import type { UpdateVariantDto } from '@commerce/offerings/dto/request/update-variant.dto';
import type { CreatedVariantInventoryItemResponseDto } from '@commerce/offerings/dto/response/created-variant-inventory-item-response.dto';
import type { OfferingCountsResponseDto } from '@commerce/offerings/dto/response/offering-counts-response.dto';
import type { OfferingPropertyResponseDto } from '@commerce/offerings/dto/response/offering-property-response.dto';
import type { OfferingResponseDto } from '@commerce/offerings/dto/response/offering-response.dto';
import type { OfferingTableResponseDto } from '@commerce/offerings/dto/response/offering-table-response.dto';
import type { OfferingVariantCountsResponseDto } from '@commerce/offerings/dto/response/offering-variant-counts-response.dto';
import type { OfferingVariantResponseDto } from '@commerce/offerings/dto/response/offering-variant-response.dto';
import type { OfferingVariantTableResponseDto } from '@commerce/offerings/dto/response/offering-variant-table-response.dto';
import type { VariantBomResponseDto } from '@commerce/offerings/dto/response/variant-bom-response.dto';
import { AppDomainService } from '@domain/app/services/app.service';
import { AppStorefrontDomainService } from '@domain/app/services/app-storefront.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { PreviewCombinationsDto } from '../../../domain/offerings/dto/request/preview-combinations.dto';
import type { VariantCombinationsResponseDto } from '../../../domain/offerings/dto/response/variant-combinations-response.dto';
import type { OfferingVariantOptions } from '../graphql/offering-variant-option.type';

const EXPORT_PAGE_SIZE = 500;
const MAX_EXPORT_ROWS = 50_000;

@Injectable()
export class OrgOfferingsGatewayService {
  private readonly logger = new Logger(OrgOfferingsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    readonly _appService: AppDomainService,
    readonly _appStorefront: AppStorefrontDomainService,
  ) {}

  async create(dto: CreateOfferingDto): Promise<CreateResponseDto<OfferingResponseDto>> {
    this.logger.log(`offerings.create — code: ${dto.code}`);
    return this.nats.send('commerce', 'org.offerings.create', dto);
  }

  // Puts a property directly on one offering
  addProperty(offeringId: string, dto: AddOfferingPropertyDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`org.offerings.properties.add — offeringId: ${offeringId}, propertyId: ${dto.propertyId}`);
    return this.nats.send('commerce', 'org.offerings.properties.add', { offeringId, propertyId: dto.propertyId });
  }

  async generateVariants(offeringId: string, dto: GenerateVariantsDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.generate — offeringId: ${offeringId}, count: ${dto.combinations.length}`);
    return this.nats.send('commerce', 'org.offerings.variants.generate', { offeringId, ...dto });
  }

  async createVariant(
    offeringId: string,
    dto: CreateVariantDto,
  ): Promise<CreateResponseDto<OfferingVariantResponseDto>> {
    this.logger.log(`offerings.variants.create — offeringId: ${offeringId}`);
    return this.nats.send('commerce', 'org.offerings.variants.create', { offeringId, ...dto });
  }

  // Replaces a variant's bill of materials as a set Creates the inventory item this variant resolves to and links it as
  // the variant's component
  async createInventoryItem(
    variantId: string,
    dto: CreateVariantInventoryItemDto,
  ): Promise<CreateResponseDto<CreatedVariantInventoryItemResponseDto>> {
    this.logger.log(`offerings.variants.createInventoryItem — variantId: ${variantId}`);
    return this.nats.send('commerce', 'org.offerings.variants.createInventoryItem', { variantId, ...dto });
  }

  async addBomLine(variantId: string, dto: AddBomLineDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.bom.lines.add — variantId: ${variantId}`);
    return this.nats.send('commerce', 'org.offerings.variants.bom.lines.add', { variantId, ...dto });
  }

  // Links the item already carrying this variant's code; the item is resolved server-side
  async addSuggestedComponent(variantId: string): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.bom.addSuggested — variantId: ${variantId}`);
    return this.nats.send('commerce', 'org.offerings.variants.bom.addSuggested', { variantId });
  }

  async update(id: string, dto: UpdateOfferingDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.update — id: ${id}`);
    return this.nats.send('commerce', 'org.offerings.update', { id, ...dto });
  }

  async updateVariant(variantId: string, dto: UpdateVariantDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.update — id: ${variantId}`);
    return this.nats.send('commerce', 'org.offerings.variants.update', { id: variantId, ...dto });
  }

  async updateBomLine(lineId: string, dto: UpdateBomLineDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.bom.lines.update — id: ${lineId}`);
    return this.nats.send('commerce', 'org.offerings.variants.bom.lines.update', { id: lineId, ...dto });
  }

  // The microservice refuses this while the offering has no variants
  async setStatus(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.setStatus — id: ${id}, isActive: ${isActive}`);
    return this.nats.send('commerce', 'org.offerings.setStatus', { id, isActive });
  }

  async bulkSetStatus(dto: BulkSetOfferingStatusDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.bulkSetStatus — count: ${dto.ids.length}, isActive: ${dto.isActive}`);
    return this.nats.send('commerce', 'org.offerings.bulkSetStatus', dto);
  }

  async bulkClearVariantsTaxClass(offeringId: string, dto: BulkClearVariantsTaxClassDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.bulkClearTaxClass — count: ${dto.ids.length}`);
    return this.nats.send('commerce', 'org.offerings.variants.bulkClearTaxClass', { offeringId, ...dto });
  }

  async bulkSetVariantsTaxClass(offeringId: string, dto: BulkSetVariantsTaxClassDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.bulkSetTaxClass — count: ${dto.ids.length}, taxClassId: ${dto.taxClassId}`);
    return this.nats.send('commerce', 'org.offerings.variants.bulkSetTaxClass', { offeringId, ...dto });
  }

  async bulkSetVariantsStatus(offeringId: string, dto: BulkSetVariantsStatusDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.bulkSetStatus — count: ${dto.ids.length}, isActive: ${dto.isActive}`);
    return this.nats.send('commerce', 'org.offerings.variants.bulkSetStatus', { offeringId, ...dto });
  }

  // Replaces what the offering holds for one property
  setPropertyValues(
    offeringId: string,
    propertyId: string,
    dto: SetOfferingPropertyValuesDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`org.offerings.properties.setValues — offeringId: ${offeringId}, propertyId: ${propertyId}`);
    return this.nats.send('commerce', 'org.offerings.properties.setValues', { offeringId, propertyId, ...dto });
  }

  // Marks or unmarks a property as one the offering's variants are made from
  setPropertyVariant(offeringId: string, propertyId: string, isVariant: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`org.offerings.properties.setVariant — offeringId: ${offeringId}, isVariant: ${isVariant}`);
    return this.nats.send('commerce', 'org.offerings.properties.setVariant', { offeringId, propertyId, isVariant });
  }

  // Sets the order of the offering's variant options
  reorderVariantOptions(offeringId: string, propertyIds: string[]): Promise<SuccessResponseDto> {
    this.logger.log(`org.offerings.properties.reorderVariantOptions — offeringId: ${offeringId}`);
    return this.nats.send('commerce', 'org.offerings.properties.reorderVariantOptions', { offeringId, propertyIds });
  }

  // Replaces what one variant holds of its own for a property its offering has
  setVariantPropertyValues(
    variantId: string,
    propertyId: string,
    dto: SetVariantPropertyValuesDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`org.offerings.variants.setPropertyValues — id: ${variantId}, propertyId: ${propertyId}`);
    return this.nats.send('commerce', 'org.offerings.variants.setPropertyValues', {
      id: variantId,
      propertyId,
      ...dto,
    });
  }

  // Sets one property across many variants of one offering
  bulkSetVariantsPropertyValues(
    offeringId: string,
    propertyId: string,
    dto: BulkSetVariantsPropertyValuesDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `org.offerings.variants.bulkSetPropertyValues — count: ${dto.ids.length}, propertyId: ${propertyId}`,
    );
    return this.nats.send('commerce', 'org.offerings.variants.bulkSetPropertyValues', {
      offeringId,
      propertyId,
      ...dto,
    });
  }

  // Cascades to every variant that has not pinned its own tax class Changes what the offering is; the microservice
  // cascades to variants that have not pinned their own
  async setFulfilment(id: string, dto: SetFulfilmentDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.offerings.setFulfilment — id: ${id}, type: ${dto.fulfilmentType}`);
    return this.nats.send('commerce', 'org.offerings.setFulfilment', { id, ...dto });
  }

  // Pins one variant's own fulfilment type, exempting it from the offering's cascade
  async setVariantFulfilment(variantId: string, dto: SetFulfilmentDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.offerings.variants.setFulfilment — id: ${variantId}, type: ${dto.fulfilmentType}`);
    return this.nats.send('commerce', 'org.offerings.variants.setFulfilment', { id: variantId, ...dto });
  }

  // Drops the override so the variant follows its offering again
  async clearVariantFulfilment(variantId: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.offerings.variants.clearFulfilment — id: ${variantId}`);
    return this.nats.send('commerce', 'org.offerings.variants.clearFulfilment', { id: variantId });
  }

  async setTaxClass(id: string, dto: SetTaxClassDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.setTaxClass — id: ${id}`);
    return this.nats.send('commerce', 'org.offerings.setTaxClass', { id, ...dto });
  }

  async setVariantTaxClass(variantId: string, dto: SetTaxClassDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.setTaxClass — id: ${variantId}`);
    return this.nats.send('commerce', 'org.offerings.variants.setTaxClass', { id: variantId, ...dto });
  }

  async clearVariantTaxClass(variantId: string): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.clearTaxClass — id: ${variantId}`);
    return this.nats.send('commerce', 'org.offerings.variants.clearTaxClass', { id: variantId });
  }

  async findById(id: string): Promise<OfferingResponseDto> {
    this.logger.log(`org.offerings.findById — id: ${id}`);
    return this.nats.send('commerce', 'org.offerings.findById', { id });
  }

  // Variants of one offering, merged with the caller's saved view for THAT offering's table
  async findVariantById(variantId: string): Promise<OfferingVariantResponseDto> {
    this.logger.log(`org.offerings.variants.findById — id: ${variantId}`);
    return this.nats.send('commerce', 'org.offerings.variants.findById', { id: variantId });
  }

  // Returns paginated offerings for the data table, merged with the caller's saved view state
  async findForTable(userId: string): Promise<OfferingTableResponseDto> {
    this.logger.log('org.offerings.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-org-offerings');

    const { result, count } = await this.nats.send<{ result: OfferingResponseDto[]; count: number }>(
      'commerce',
      'org.offerings.table',
      state,
    );

    return { result, count, state, activeViewId };
  }

  async findVariantsForTable(userId: string, offeringId: string): Promise<OfferingVariantTableResponseDto> {
    this.logger.log(`org.offerings.variants.table — offeringId: ${offeringId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-org-offering-${offeringId}-variants`,
    );

    const { result, count } = await this.nats.send<{ result: OfferingVariantResponseDto[]; count: number }>(
      'commerce',
      'org.offerings.variants.table',
      { offeringId, ...state },
    );

    return { result, count, state, activeViewId };
  }

  // Rows only — the workbook is built here, so nothing binary crosses NATS
  async exportOfferingRows(): Promise<Record<string, unknown>[]> {
    this.logger.log('offerings.exportRows');
    return this.collectExportPages((page) => this.nats.send('commerce', 'org.offerings.exportRows', page));
  }

  async exportVariantRows(offeringId: string): Promise<Record<string, unknown>[]> {
    this.logger.log(`offerings.variants.exportRows — offeringId: ${offeringId}`);
    return this.collectExportPages((page) =>
      this.nats.send('commerce', 'org.offerings.variants.exportRows', { offeringId, ...page }),
    );
  }

  // Returns an offering's variants with the values they are made from and their bill of materials

  // Returns every property the offering has, with the values it holds
  listProperties(offeringId: string): Promise<OfferingPropertyResponseDto[]> {
    this.logger.log(`org.offerings.properties.list — offeringId: ${offeringId}`);
    return this.nats.send('commerce', 'org.offerings.properties.list', { offeringId });
  }

  // Additive — combinations that already exist are skipped, never recreated or removed
  async previewVariantCombinations(
    offeringId: string,
    dto: PreviewCombinationsDto,
  ): Promise<VariantCombinationsResponseDto> {
    this.logger.log(`offerings.variants.combinations — offeringId: ${offeringId}, axes: ${dto.axes.length}`);
    return this.nats.send('commerce', 'org.offerings.variants.combinations', { offeringId, ...dto });
  }

  // One component at a time — the whole-list replace it supersedes could silently drop a concurrent edit The components
  // plus the code-matched suggestion, read on its own rather than with the variant
  findVariantBom(variantId: string): Promise<VariantBomResponseDto> {
    this.logger.log(`offerings.variants.bom.lines.list — variantId: ${variantId}`);
    return this.nats.send('commerce', 'org.offerings.variants.bom.lines.list', { variantId });
  }

  // Variant options for a storefront's own picker — org-wide, since an app credential carries no site
  async appVariantOptions(query: {
    search?: string;
    excludeIds?: string[];
    limit?: number;
    offset?: number;
  }): Promise<OfferingVariantOptions> {
    this.logger.log(`org.offerings.variants.appOptions — search: ${query.search ?? ''}`);
    return this.nats.send('commerce', 'org.offerings.variants.appOptions', query);
  }

  // Counts an offering's variant options and variants, one per tab of its detail page
  findCounts(id: string): Promise<OfferingCountsResponseDto> {
    this.logger.log(`org.offerings.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'org.offerings.findCounts', { id });
  }

  // Counts a variant's bill-of-materials lines, one per tab of its detail page
  findVariantCounts(variantId: string): Promise<OfferingVariantCountsResponseDto> {
    this.logger.log(`org.offerings.variants.findCounts — id: ${variantId}`);
    return this.nats.send('commerce', 'org.offerings.variants.findCounts', { id: variantId });
  }

  async delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.offerings.delete', { id });
  }

  // Takes a property chosen on the offering off it
  removeProperty(offeringId: string, propertyId: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.offerings.properties.remove — offeringId: ${offeringId}, propertyId: ${propertyId}`);
    return this.nats.send('commerce', 'org.offerings.properties.remove', { offeringId, propertyId });
  }

  async deleteBomLine(lineId: string): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.bom.lines.delete — id: ${lineId}`);
    return this.nats.send('commerce', 'org.offerings.variants.bom.lines.delete', { id: lineId });
  }

  async deleteVariant(variantId: string): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.delete — id: ${variantId}`);
    return this.nats.send('commerce', 'org.offerings.variants.delete', { id: variantId });
  }

  // Deletes many variants of one offering, refused whole while any selected one cannot go
  async bulkDeleteVariants(offeringId: string, dto: BulkDeleteVariantsDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.bulkDelete — offeringId: ${offeringId}, count: ${dto.ids.length}`);
    return this.nats.send('commerce', 'org.offerings.variants.bulkDelete', { offeringId, ...dto });
  }

  // Walks pages until a short one arrives, since one NATS reply is capped at 1 MB
  private async collectExportPages(
    fetchPage: (page: { limit: number; offset: number }) => Promise<Record<string, unknown>[]>,
  ): Promise<Record<string, unknown>[]> {
    const all: Record<string, unknown>[] = [];
    for (let offset = 0; ; offset += EXPORT_PAGE_SIZE) {
      const rows = await fetchPage({ limit: EXPORT_PAGE_SIZE, offset });
      all.push(...rows);
      if (rows.length < EXPORT_PAGE_SIZE) return all;
      if (all.length >= MAX_EXPORT_ROWS) {
        throw new ConflictException({
          label: 'Export Too Large',
          detail: `This export exceeds ${MAX_EXPORT_ROWS.toLocaleString()} rows. Narrow the filters and try again.`,
        });
      }
    }
  }
}
