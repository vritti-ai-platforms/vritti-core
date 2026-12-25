import type { AddBomLineDto, UpdateBomLineDto } from '@commerce/offerings/dto/request/bom-line.dto';
import type { BulkClearVariantsTaxClassDto } from '@commerce/offerings/dto/request/bulk-clear-variants-tax-class.dto';
import type { BulkDeleteVariantsDto } from '@commerce/offerings/dto/request/bulk-delete-variants.dto';
import type { BulkSetOfferingStatusDto } from '@commerce/offerings/dto/request/bulk-set-offering-status.dto';
import type { BulkSetVariantsAttributeDto } from '@commerce/offerings/dto/request/bulk-set-variants-attribute.dto';
import type { BulkSetVariantsStatusDto } from '@commerce/offerings/dto/request/bulk-set-variants-status.dto';
import type { BulkSetVariantsTaxClassDto } from '@commerce/offerings/dto/request/bulk-set-variants-tax-class.dto';
import type { CreateOfferingDto } from '@commerce/offerings/dto/request/create-offering.dto';
import type { CreateOfferingAttributeDto } from '@commerce/offerings/dto/request/create-offering-attribute.dto';
import type { CreateOfferingAttributeWithValuesAndTemplateDto } from '@commerce/offerings/dto/request/create-offering-attribute-with-values-and-template.dto';
import type { CreateOfferingDimensionDto } from '@commerce/offerings/dto/request/create-offering-dimension.dto';
import type { CreateOfferingDimensionWithValuesAndTemplateDto } from '@commerce/offerings/dto/request/create-offering-dimension-with-values-and-template.dto';
import type { CreateVariantDto } from '@commerce/offerings/dto/request/create-variant.dto';
import type { CreateVariantInventoryItemDto } from '@commerce/offerings/dto/request/create-variant-inventory-item.dto';
import type { GenerateVariantsDto } from '@commerce/offerings/dto/request/generate-variants.dto';
import type { SetFulfilmentDto } from '@commerce/offerings/dto/request/set-fulfilment.dto';
import type { SetTaxClassDto } from '@commerce/offerings/dto/request/set-tax-class.dto';
import type { SetVariantAttributesDto } from '@commerce/offerings/dto/request/set-variant-attributes.dto';
import type { UpdateOfferingDto } from '@commerce/offerings/dto/request/update-offering.dto';
import type { UpdateOfferingAttributeDto } from '@commerce/offerings/dto/request/update-offering-attribute.dto';
import type { UpdateOfferingDimensionDto } from '@commerce/offerings/dto/request/update-offering-dimension.dto';
import type { UpdateVariantDto } from '@commerce/offerings/dto/request/update-variant.dto';
import type { UpsertOfferingAttributeValuesDto } from '@commerce/offerings/dto/request/upsert-offering-attribute-values.dto';
import type { UpsertOfferingDimensionValuesDto } from '@commerce/offerings/dto/request/upsert-offering-dimension-values.dto';
import type { CreatedVariantInventoryItemResponseDto } from '@commerce/offerings/dto/response/created-variant-inventory-item-response.dto';
import type { OfferingAttributeResponseDto } from '@commerce/offerings/dto/response/offering-attribute-response.dto';
import type { OfferingCountsResponseDto } from '@commerce/offerings/dto/response/offering-counts-response.dto';
import type { OfferingDimensionResponseDto } from '@commerce/offerings/dto/response/offering-dimension-response.dto';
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

  // Appends a dimension seeded from a template — the copy keeps no link back to the template
  async createDimension(
    offeringId: string,
    dto: CreateOfferingDimensionDto,
  ): Promise<CreateResponseDto<OfferingDimensionResponseDto>> {
    this.logger.log(`offerings.dimensions.create — offeringId: ${offeringId}, code: ${dto.code}`);
    return this.nats.send('commerce', 'org.offerings.dimensions.create', { offeringId, ...dto });
  }

  // The template supplies code, name and values — the microservice copies them
  async createDimensionWithValuesAndTemplate(
    offeringId: string,
    dto: CreateOfferingDimensionWithValuesAndTemplateDto,
  ): Promise<CreateResponseDto<OfferingDimensionResponseDto>> {
    this.logger.log(`org.offerings.dimensions.createWithValuesAndTemplate — ${dto.code}, ${dto.values.length} values`);
    return this.nats.send('commerce', 'org.offerings.dimensions.createWithValuesAndTemplate', { offeringId, ...dto });
  }

  // Appends an attribute seeded from a template — the copy keeps no link back to the template
  async createAttribute(
    offeringId: string,
    dto: CreateOfferingAttributeDto,
  ): Promise<CreateResponseDto<OfferingAttributeResponseDto>> {
    this.logger.log(`offerings.attributes.create — offeringId: ${offeringId}, code: ${dto.code}`);
    return this.nats.send('commerce', 'org.offerings.attributes.create', { offeringId, ...dto });
  }

  // The template supplies code, name and values — the microservice copies them
  async createAttributeWithValuesAndTemplate(
    offeringId: string,
    dto: CreateOfferingAttributeWithValuesAndTemplateDto,
  ): Promise<CreateResponseDto<OfferingAttributeResponseDto>> {
    this.logger.log(`org.offerings.attributes.createWithValuesAndTemplate — ${dto.code}, ${dto.values.length} values`);
    return this.nats.send('commerce', 'org.offerings.attributes.createWithValuesAndTemplate', { offeringId, ...dto });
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

  async upsertDimensionValues(dimensionId: string, dto: UpsertOfferingDimensionValuesDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.offerings.dimensions.values.upsert — dimensionId: ${dimensionId}`);
    return this.nats.send('commerce', 'org.offerings.dimensions.values.upsert', { dimensionId, ...dto });
  }

  async updateDimension(dimensionId: string, dto: UpdateOfferingDimensionDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.dimensions.update — id: ${dimensionId}`);
    return this.nats.send('commerce', 'org.offerings.dimensions.update', { id: dimensionId, ...dto });
  }

  async upsertAttributeValues(attributeId: string, dto: UpsertOfferingAttributeValuesDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.offerings.attributes.values.upsert — attributeId: ${attributeId}`);
    return this.nats.send('commerce', 'org.offerings.attributes.values.upsert', { attributeId, ...dto });
  }

  async updateAttribute(attributeId: string, dto: UpdateOfferingAttributeDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.attributes.update — id: ${attributeId}`);
    return this.nats.send('commerce', 'org.offerings.attributes.update', { id: attributeId, ...dto });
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

  async reorderDimensions(offeringId: string, dimensionIds: string[]): Promise<SuccessResponseDto> {
    this.logger.log(`org.offerings.dimensions.reorder — offeringId: ${offeringId}`);
    return this.nats.send('commerce', 'org.offerings.dimensions.reorder', { offeringId, dimensionIds });
  }

  async reorderAttributes(offeringId: string, attributeIds: string[]): Promise<SuccessResponseDto> {
    this.logger.log(`org.offerings.attributes.reorder — offeringId: ${offeringId}`);
    return this.nats.send('commerce', 'org.offerings.attributes.reorder', { offeringId, attributeIds });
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

  // Flat value ids: the attribute each belongs to is derived by the microservice from the offering Only the named
  // attribute is replaced; the microservice leaves the selection's other attributes alone
  async bulkSetVariantsAttribute(offeringId: string, dto: BulkSetVariantsAttributeDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.bulkSetAttribute — count: ${dto.ids.length}, attributeId: ${dto.attributeId}`);
    return this.nats.send('commerce', 'org.offerings.variants.bulkSetAttribute', { offeringId, ...dto });
  }

  async setVariantAttributes(variantId: string, dto: SetVariantAttributesDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.setAttributes — id: ${variantId}, values: ${dto.valueIds.length}`);
    return this.nats.send('commerce', 'org.offerings.variants.setAttributes', { id: variantId, ...dto });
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

  // Returns an offering's dimensions with their values, in code segment order
  async listDimensions(offeringId: string): Promise<OfferingDimensionResponseDto[]> {
    this.logger.log(`offerings.dimensions.list — offeringId: ${offeringId}`);
    return this.nats.send('commerce', 'org.offerings.dimensions.list', { offeringId });
  }

  // Returns an offering's attributes with their values
  async listAttributes(offeringId: string): Promise<OfferingAttributeResponseDto[]> {
    this.logger.log(`offerings.attributes.list — offeringId: ${offeringId}`);
    return this.nats.send('commerce', 'org.offerings.attributes.list', { offeringId });
  }

  // Returns an offering's variants with their dimension values and bill of materials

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

  // Counts an offering's dimensions, attributes and variants, one per tab of its detail page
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

  async deleteDimension(dimensionId: string): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.dimensions.delete — id: ${dimensionId}`);
    return this.nats.send('commerce', 'org.offerings.dimensions.delete', { id: dimensionId });
  }

  async deleteAttribute(attributeId: string): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.attributes.delete — id: ${attributeId}`);
    return this.nats.send('commerce', 'org.offerings.attributes.delete', { id: attributeId });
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
