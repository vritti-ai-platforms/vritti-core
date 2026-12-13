import { OfferingBomDomainService } from '@domain/offering-bom/services/offering-bom.service';
import type {
  OfferingVariantDto,
  OfferingVariantTableRowDto,
} from '@domain/offering-variants/dto/entity/offering-variant.dto';
import type { OfferingVariantCountsDto } from '@domain/offering-variants/dto/entity/offering-variant-counts.dto';
import type { VariantCombinationsDto } from '@domain/offering-variants/dto/entity/variant-combination.dto';
import type { BulkClearVariantsTaxClassDto } from '@domain/offering-variants/dto/request/bulk-clear-variants-tax-class.dto';
import { BulkDeleteVariantsDto } from '@domain/offering-variants/dto/request/bulk-delete-variants.dto';
import { BulkSetVariantsAttributeDto } from '@domain/offering-variants/dto/request/bulk-set-variants-attribute.dto';
import { BulkSetVariantsStatusDto } from '@domain/offering-variants/dto/request/bulk-set-variants-status.dto';
import type { BulkSetVariantsTaxClassDto } from '@domain/offering-variants/dto/request/bulk-set-variants-tax-class.dto';
import { CreateVariantDto } from '@domain/offering-variants/dto/request/create-variant.dto';
import { GenerateVariantsDto } from '@domain/offering-variants/dto/request/generate-variants.dto';
import type { PreviewCombinationsDto } from '@domain/offering-variants/dto/request/preview-combinations.dto';
import { SetVariantAttributesDto } from '@domain/offering-variants/dto/request/set-variant-attributes.dto';
import { SetVariantFulfilmentDto } from '@domain/offering-variants/dto/request/set-variant-fulfilment.dto';
import { SetVariantTaxClassDto } from '@domain/offering-variants/dto/request/set-variant-tax-class.dto';
import { UpdateVariantDto } from '@domain/offering-variants/dto/request/update-variant.dto';
import type { VariantOptionRow } from '@domain/offering-variants/repositories/offering-variants.repository';
import { OfferingVariantsDomainService } from '@domain/offering-variants/services/offering-variants.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { CatalogChannelType } from '@/db/schema';

@Controller()
export class OrgOfferingVariantsController {
  private readonly logger = new Logger(OrgOfferingVariantsController.name);

  constructor(
    private readonly service: OfferingVariantsDomainService,
    readonly _bom: OfferingBomDomainService,
  ) {}

  // Creates a single variant from one explicit combination
  @MessagePattern({ cmd: 'org.offerings.variants.create' })
  create(@Payload() dto: CreateVariantDto): Promise<CreateResponseDto<OfferingVariantDto>> {
    this.logger.log(`offerings.variants.create — offeringId: ${dto.offeringId}`);
    return this.service.create(dto);
  }

  // Creates every selected combination that does not exist yet.
  @MessagePattern({ cmd: 'org.offerings.variants.generate' })
  generate(@Payload() dto: GenerateVariantsDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.generate — offeringId: ${dto.offeringId}, count: ${dto.combinations.length}`);
    return this.service.generate(dto);
  }

  // Updates a variant; activating one is refused until its bill of materials satisfies the offering type
  @MessagePattern({ cmd: 'org.offerings.variants.update' })
  update(@Payload() dto: UpdateVariantDto): Promise<SuccessResponseDto> {
    const { id, ...data } = dto;
    this.logger.log(`offerings.variants.update — id: ${id}`);
    return this.service.update(id, data);
  }

  // Sets whether one variant is available on one target of one channel
  @MessagePattern({ cmd: 'org.offerings.variants.setTargetAvailability' })
  setTargetAvailability(
    @Payload()
    data: {
      channelType: CatalogChannelType;
      targetId: string;
      targetName: string;
      variantId: string;
      availableHere: boolean;
    },
  ): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.setTargetAvailability — target: ${data.targetId}, variant: ${data.variantId}`);
    return this.service.setTargetAvailability(
      data.channelType,
      data.targetId,
      data.targetName,
      data.variantId,
      data.availableHere,
    );
  }

  // Pins one tax class across many variants at once, each marked as overridden from here on
  @MessagePattern({ cmd: 'org.offerings.variants.bulkSetTaxClass' })
  bulkSetTaxClass(@Payload() dto: BulkSetVariantsTaxClassDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.bulkSetTaxClass — count: ${dto.ids.length}, taxClassId: ${dto.taxClassId}`);
    return this.service.bulkSetTaxClass(dto);
  }

  // The batch form of clearTaxClass — every selected variant follows the offering again
  @MessagePattern({ cmd: 'org.offerings.variants.bulkClearTaxClass' })
  bulkClearTaxClass(@Payload() dto: BulkClearVariantsTaxClassDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.bulkClearTaxClass — count: ${dto.ids.length}`);
    return this.service.bulkClearTaxClass(dto);
  }

  // Switches many variants at once; refused outright unless every one of them satisfies the BOM rule
  @MessagePattern({ cmd: 'org.offerings.variants.bulkSetStatus' })
  bulkSetStatus(@Payload() dto: BulkSetVariantsStatusDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.bulkSetStatus — count: ${dto.ids.length}, isActive: ${dto.isActive}`);
    return this.service.bulkSetStatus(dto);
  }

  // Sets ONE attribute across many variants, replacing only that attribute's values on each
  @MessagePattern({ cmd: 'org.offerings.variants.bulkSetAttribute' })
  bulkSetAttribute(@Payload() dto: BulkSetVariantsAttributeDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `offerings.variants.bulkSetAttribute — count: ${dto.ids.length}, attributeId: ${dto.attributeId}, values: ${dto.valueIds.length}`,
    );
    return this.service.bulkSetAttribute(dto);
  }

  // Replaces the attribute values this variant carries; attributes sit outside the combination matrix, so nothing about
  // the variant's identity changes
  @MessagePattern({ cmd: 'org.offerings.variants.setAttributes' })
  setAttributes(@Payload() dto: SetVariantAttributesDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.setAttributes — id: ${dto.id}, values: ${dto.valueIds.length}`);
    return this.service.setAttributes(dto.id, dto.valueIds);
  }

  // Pins this variant's own tax class, exempting it from the offering's cascade
  @MessagePattern({ cmd: 'org.offerings.variants.setTaxClass' })
  setTaxClass(@Payload() dto: SetVariantTaxClassDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.setTaxClass — id: ${dto.id}`);
    return this.service.setTaxClass(dto.id, dto);
  }

  // Pins this variant's own fulfilment type, exempting it from the offering's cascade
  @MessagePattern({ cmd: 'org.offerings.variants.setFulfilment' })
  setFulfilment(@Payload() dto: SetVariantFulfilmentDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.setFulfilment — id: ${dto.id}, type: ${dto.fulfilmentType}`);
    return this.service.setFulfilment(dto.id, dto);
  }

  // Drops the fulfilment override and resynchronises with the parent offering
  @MessagePattern({ cmd: 'org.offerings.variants.clearFulfilment' })
  clearFulfilment(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.clearFulfilment — id: ${data.id}`);
    return this.service.clearFulfilmentOverride(data.id);
  }

  // Drops the override and resynchronises with the parent offering
  @MessagePattern({ cmd: 'org.offerings.variants.clearTaxClass' })
  clearTaxClass(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.clearTaxClass — id: ${data.id}`);
    return this.service.clearTaxClassOverride(data.id);
  }

  // Returns one variant
  @MessagePattern({ cmd: 'org.offerings.variants.findById' })
  findById(@Payload() data: { id: string }): Promise<OfferingVariantDto> {
    this.logger.log(`offerings.variants.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  // Returns paginated variants of one offering for the data table
  @MessagePattern({ cmd: 'org.offerings.variants.table' })
  findForTable(
    @Payload() data: { offeringId: string } & TableState,
  ): Promise<{ result: OfferingVariantTableRowDto[]; count: number }> {
    const { offeringId, ...state } = data;
    this.logger.log(`offerings.variants.table — offeringId: ${offeringId}`);
    return this.service.findForTable(offeringId, state as TableState);
  }

  // The same page of variants as the table above, plus how one channel sees each row
  @MessagePattern({ cmd: 'org.offerings.variants.channelTable' })
  findForChannelTable(
    @Payload()
    data: { offeringId: string; channelType: CatalogChannelType; targetId: string } & TableState,
  ): Promise<{ result: OfferingVariantTableRowDto[]; count: number }> {
    const { offeringId, channelType, targetId, ...state } = data;
    this.logger.log(`offerings.variants.channelTable — offeringId: ${offeringId}, ${channelType} target: ${targetId}`);
    return this.service.findForTable(offeringId, state as TableState, channelType, targetId);
  }

  // The subset of these codes that name a variant of this offering
  @MessagePattern({ cmd: 'org.offerings.variants.codesInOffering' })
  codesInOffering(@Payload() data: { offeringId: string; codes: string[] }): Promise<string[]> {
    this.logger.log(`offerings.variants.codesInOffering — offeringId: ${data.offeringId}, codes: ${data.codes.length}`);
    return this.service.findCodesInOffering(data.offeringId, data.codes);
  }

  // Every combination the selected values produce, flagged with the ones that already exist
  @MessagePattern({ cmd: 'org.offerings.variants.combinations' })
  previewCombinations(@Payload() dto: PreviewCombinationsDto): Promise<VariantCombinationsDto> {
    this.logger.log(`offerings.variants.combinations — offeringId: ${dto.offeringId}`);
    return this.service.previewCombinations(dto);
  }

  // Flat rows for the file export, scoped to one offering
  @MessagePattern({ cmd: 'org.offerings.variants.exportRows' })
  exportRows(
    @Payload() data: { offeringId: string; limit: number; offset: number },
  ): Promise<Record<string, unknown>[]> {
    this.logger.log(`offerings.variants.exportRows — offeringId: ${data.offeringId}, offset: ${data.offset}`);
    return this.service.findForExport(data.offeringId, data);
  }

  // Variant options for a storefront's own picker. Org-scoped: an app credential carries no site, so this
  // reads every variant in the organization rather than one outlet's slice.
  @MessagePattern({ cmd: 'org.offerings.variants.appOptions' })
  appOptions(
    @Payload() data: { search?: string; excludeIds?: string[]; limit?: number; offset?: number },
  ): Promise<{ items: VariantOptionRow[]; total: number }> {
    this.logger.log(`offerings.variants.appOptions — search: ${data.search ?? ''}`);
    return this.service.findOptions(data);
  }

  // Counts a variant's bill-of-materials lines, one per tab of its detail page
  @MessagePattern({ cmd: 'org.offerings.variants.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<OfferingVariantCountsDto> {
    this.logger.log(`offerings.variants.findCounts — id: ${data.id}`);
    return this.service.findCounts(data.id);
  }

  // Deletes a variant
  @MessagePattern({ cmd: 'org.offerings.variants.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }

  // Deletes many variants at once; refused whole, naming each, while any selected one cannot go
  @MessagePattern({ cmd: 'org.offerings.variants.bulkDelete' })
  bulkDelete(@Payload() dto: BulkDeleteVariantsDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.variants.bulkDelete — offeringId: ${dto.offeringId}, count: ${dto.ids.length}`);
    return this.service.bulkDelete(dto);
  }
}
