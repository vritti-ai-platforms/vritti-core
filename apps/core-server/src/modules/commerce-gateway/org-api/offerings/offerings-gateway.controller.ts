import {
  ApiAddBomLine,
  ApiAddOfferingProperty,
  ApiAddSuggestedComponent,
  ApiBulkClearVariantsTaxClass,
  ApiBulkDeleteVariants,
  ApiBulkSetOfferingStatus,
  ApiBulkSetVariantsPropertyValues,
  ApiBulkSetVariantsStatus,
  ApiBulkSetVariantsTaxClass,
  ApiClearVariantFulfilment,
  ApiClearVariantTaxClass,
  ApiCreateOffering,
  ApiCreateOfferingVariant,
  ApiCreateVariantInventoryItem,
  ApiDeleteBomLine,
  ApiDeleteOffering,
  ApiDeleteOfferingVariant,
  ApiExportOfferings,
  ApiExportOfferingVariants,
  ApiFindOfferingCounts,
  ApiFindOfferingVariantCounts,
  ApiGenerateOfferingVariants,
  ApiGetOffering,
  ApiGetOfferingVariant,
  ApiListOfferingProperties,
  ApiOfferingsTable,
  ApiOfferingVariantsTable,
  ApiPreviewOfferingVariantCombinations,
  ApiRemoveOfferingProperty,
  ApiReorderOfferingVariantOptions,
  ApiSetOfferingFulfilment,
  ApiSetOfferingPropertyValues,
  ApiSetOfferingPropertyVariant,
  ApiSetOfferingStatus,
  ApiSetOfferingTaxClass,
  ApiSetVariantFulfilment,
  ApiSetVariantPropertyValues,
  ApiSetVariantTaxClass,
  ApiUpdateBomLine,
  ApiUpdateOffering,
  ApiUpdateOfferingVariant,
  ApiVariantBom,
} from '@commerce/offerings/docs/offerings-gateway.docs';
import { AddOfferingPropertyDto } from '@commerce/offerings/dto/request/add-offering-property.dto';
import { AddBomLineDto, UpdateBomLineDto } from '@commerce/offerings/dto/request/bom-line.dto';
import { BulkClearVariantsTaxClassDto } from '@commerce/offerings/dto/request/bulk-clear-variants-tax-class.dto';
import { BulkDeleteVariantsDto } from '@commerce/offerings/dto/request/bulk-delete-variants.dto';
import { BulkSetOfferingStatusDto } from '@commerce/offerings/dto/request/bulk-set-offering-status.dto';
import { BulkSetVariantsPropertyValuesDto } from '@commerce/offerings/dto/request/bulk-set-variants-property-values.dto';
import { BulkSetVariantsStatusDto } from '@commerce/offerings/dto/request/bulk-set-variants-status.dto';
import { BulkSetVariantsTaxClassDto } from '@commerce/offerings/dto/request/bulk-set-variants-tax-class.dto';
import { CreateOfferingDto } from '@commerce/offerings/dto/request/create-offering.dto';
import { CreateVariantDto } from '@commerce/offerings/dto/request/create-variant.dto';
import { CreateVariantInventoryItemDto } from '@commerce/offerings/dto/request/create-variant-inventory-item.dto';
import { GenerateVariantsDto } from '@commerce/offerings/dto/request/generate-variants.dto';
import { ReorderOfferingVariantOptionsDto } from '@commerce/offerings/dto/request/reorder-offering-variant-options.dto';
import { SetFulfilmentDto } from '@commerce/offerings/dto/request/set-fulfilment.dto';
import { SetOfferingPropertyValuesDto } from '@commerce/offerings/dto/request/set-offering-property-values.dto';
import { SetOfferingPropertyVariantDto } from '@commerce/offerings/dto/request/set-offering-property-variant.dto';
import { SetOfferingStatusDto } from '@commerce/offerings/dto/request/set-offering-status.dto';
import { SetTaxClassDto } from '@commerce/offerings/dto/request/set-tax-class.dto';
import { SetVariantPropertyValuesDto } from '@commerce/offerings/dto/request/set-variant-property-values.dto';
import { UpdateOfferingDto } from '@commerce/offerings/dto/request/update-offering.dto';
import { UpdateVariantDto } from '@commerce/offerings/dto/request/update-variant.dto';
import type { CreatedVariantInventoryItemResponseDto } from '@commerce/offerings/dto/response/created-variant-inventory-item-response.dto';
import type { OfferingCountsResponseDto } from '@commerce/offerings/dto/response/offering-counts-response.dto';
import type { OfferingPropertyResponseDto } from '@commerce/offerings/dto/response/offering-property-response.dto';
import type { OfferingResponseDto } from '@commerce/offerings/dto/response/offering-response.dto';
import type { OfferingTableResponseDto } from '@commerce/offerings/dto/response/offering-table-response.dto';
import type { OfferingVariantCountsResponseDto } from '@commerce/offerings/dto/response/offering-variant-counts-response.dto';
import type { OfferingVariantResponseDto } from '@commerce/offerings/dto/response/offering-variant-response.dto';
import type { OfferingVariantTableResponseDto } from '@commerce/offerings/dto/response/offering-variant-table-response.dto';
import type { VariantBomResponseDto } from '@commerce/offerings/dto/response/variant-bom-response.dto';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { buildExportBuffer, type ExportFormat, getExportExt, getExportMimeType } from '@vritti/api-sdk/xlsx';
import { ORG_OFFERINGS } from '@vritti/commerce-permissions/offerings';
import type { FastifyReply } from 'fastify';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { PreviewCombinationsDto } from '../../domain/offerings/dto/request/preview-combinations.dto';
import { VariantCombinationsResponseDto } from '../../domain/offerings/dto/response/variant-combinations-response.dto';
import { OrgOfferingsGatewayService } from './services/offerings-gateway.service';

@ApiTags('Commerce - Offerings (Org)')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_OFFERINGS.featureCode)
@Controller('org/offerings')
export class OrgOfferingsGatewayController {
  private readonly logger = new Logger(OrgOfferingsGatewayController.name);

  constructor(private readonly service: OrgOfferingsGatewayService) {}

  // Creates an offering owned by this workspace
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_OFFERINGS.add)
  @ApiCreateOffering()
  create(@Body() dto: CreateOfferingDto): Promise<CreateResponseDto<OfferingResponseDto>> {
    this.logger.log('POST /commerce-api/org/offerings');
    return this.service.create(dto);
  }

  // Puts a property directly on one offering
  @Post(':id/properties')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_OFFERINGS.properties.add)
  @ApiAddOfferingProperty()
  addProperty(
    @Param('id') id: string,
    @Body() dto: AddOfferingPropertyDto,
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`POST /commerce-api/org/offerings/${id}/properties`);
    return this.service.addProperty(id, dto);
  }

  // Creates every selected combination that does not exist yet
  @Post(':id/variants/generate')
  @RequirePermission(ORG_OFFERINGS.variants.generate)
  @ApiGenerateOfferingVariants()
  generateVariants(@Param('id') id: string, @Body() dto: GenerateVariantsDto): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/org/offerings/${id}/variants/generate`);
    return this.service.generateVariants(id, dto);
  }

  // Adds a single variant from one explicit combination
  @Post(':id/variants')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_OFFERINGS.variants.add)
  @ApiCreateOfferingVariant()
  createVariant(
    @Param('id') id: string,
    @Body() dto: CreateVariantDto,
  ): Promise<CreateResponseDto<OfferingVariantResponseDto>> {
    this.logger.log(`POST /commerce-api/org/offerings/${id}/variants`);
    return this.service.createVariant(id, dto);
  }

  // Reaches into inventory items, so it carries its own grant rather than riding on variants.edit
  @Post('variants/:variantId/bom/inventory-item')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_OFFERINGS.variants.bom.createInventoryItem)
  @ApiCreateVariantInventoryItem()
  createInventoryItem(
    @Param('variantId') variantId: string,
    @Body() dto: CreateVariantInventoryItemDto,
  ): Promise<CreateResponseDto<CreatedVariantInventoryItemResponseDto>> {
    this.logger.log(`POST /commerce-api/org/offerings/variants/${variantId}/bom/inventory-item`);
    return this.service.createInventoryItem(variantId, dto);
  }

  @Post('variants/:variantId/bom/lines')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_OFFERINGS.variants.bom.add)
  @ApiAddBomLine()
  addBomLine(@Param('variantId') variantId: string, @Body() dto: AddBomLineDto): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/org/offerings/variants/${variantId}/bom/lines`);
    return this.service.addBomLine(variantId, dto);
  }

  // Its own grant: the caller names no item, so this can be given to someone who may not edit the bill of materials
  // freely
  @Post('variants/:variantId/bom/suggested')
  @RequirePermission(ORG_OFFERINGS.variants.bom.addFromSuggestion)
  @ApiAddSuggestedComponent()
  addSuggestedComponent(@Param('variantId') variantId: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/org/offerings/variants/${variantId}/bom/suggested`);
    return this.service.addSuggestedComponent(variantId);
  }

  // Updates an offering this workspace owns
  @Patch(':id')
  @RequirePermission(ORG_OFFERINGS.edit)
  @ApiUpdateOffering()
  update(@Param('id') id: string, @Body() dto: UpdateOfferingDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/offerings/${id}`);
    return this.service.update(id, dto);
  }

  @Patch('variants/:variantId')
  @RequirePermission(ORG_OFFERINGS.variants.edit)
  @ApiUpdateOfferingVariant()
  updateVariant(@Param('variantId') variantId: string, @Body() dto: UpdateVariantDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/offerings/variants/${variantId}`);
    return this.service.updateVariant(variantId, dto);
  }

  @Patch('variants/:variantId/bom/lines/:lineId')
  @RequirePermission(ORG_OFFERINGS.variants.bom.edit)
  @ApiUpdateBomLine()
  updateBomLine(@Param('lineId') lineId: string, @Body() dto: UpdateBomLineDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/offerings/variants/bom/lines/${lineId}`);
    return this.service.updateBomLine(lineId, dto);
  }

  // Replaces what the offering holds for one property
  @Put(':id/properties/:propertyId/values')
  @RequirePermission(ORG_OFFERINGS.properties.edit)
  @ApiSetOfferingPropertyValues()
  setPropertyValues(
    @Param('id') id: string,
    @Param('propertyId', new ParseUUIDPipe()) propertyId: string,
    @Body() dto: SetOfferingPropertyValuesDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PUT /commerce-api/org/offerings/${id}/properties/${propertyId}/values`);
    return this.service.setPropertyValues(id, propertyId, dto);
  }

  // Marks or unmarks a property as one the offering's variants are made from
  @Patch(':id/properties/:propertyId/variant')
  @RequirePermission(ORG_OFFERINGS.properties.edit)
  @ApiSetOfferingPropertyVariant()
  setPropertyVariant(
    @Param('id') id: string,
    @Param('propertyId', new ParseUUIDPipe()) propertyId: string,
    @Body() dto: SetOfferingPropertyVariantDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/offerings/${id}/properties/${propertyId}/variant`);
    return this.service.setPropertyVariant(id, propertyId, dto.isVariant);
  }

  // Sets the order of the offering's variant options
  @Put(':id/properties/variant-options/order')
  @RequirePermission(ORG_OFFERINGS.properties.edit)
  @ApiReorderOfferingVariantOptions()
  reorderVariantOptions(
    @Param('id') id: string,
    @Body() dto: ReorderOfferingVariantOptionsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PUT /commerce-api/org/offerings/${id}/properties/variant-options/order`);
    return this.service.reorderVariantOptions(id, dto.propertyIds);
  }

  // Replaces what one variant holds of its own for a property its offering has
  @Put('variants/:variantId/properties/:propertyId/values')
  @RequirePermission(ORG_OFFERINGS.variants.setProperties)
  @ApiSetVariantPropertyValues()
  setVariantPropertyValues(
    @Param('variantId') variantId: string,
    @Param('propertyId', new ParseUUIDPipe()) propertyId: string,
    @Body() dto: SetVariantPropertyValuesDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PUT /commerce-api/org/offerings/variants/${variantId}/properties/${propertyId}/values`);
    return this.service.setVariantPropertyValues(variantId, propertyId, dto);
  }

  // Sets one property across many variants of one offering, leaving what they hold for other properties alone
  @Put(':id/variants/properties/:propertyId/values')
  @RequirePermission(ORG_OFFERINGS.variants.setProperties)
  @ApiBulkSetVariantsPropertyValues()
  bulkSetVariantsPropertyValues(
    @Param('id') id: string,
    @Param('propertyId', new ParseUUIDPipe()) propertyId: string,
    @Body() dto: BulkSetVariantsPropertyValuesDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `PUT /commerce-api/org/offerings/${id}/variants/properties/${propertyId}/values — ${dto.ids.length} selected`,
    );
    return this.service.bulkSetVariantsPropertyValues(id, propertyId, dto);
  }

  // Replaces a variant's bill of materials as a set Its own route rather than a field on update: setting it cascades to
  // every variant that has not pinned its own, and the response reports how many kept an override
  @Patch(':id/fulfilment')
  @RequirePermission(ORG_OFFERINGS.setFulfilment)
  @ApiSetOfferingFulfilment()
  setFulfilment(@Param('id') id: string, @Body() dto: SetFulfilmentDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/offerings/${id}/fulfilment`);
    return this.service.setFulfilment(id, dto);
  }

  @Patch('variants/:variantId/fulfilment')
  @RequirePermission(ORG_OFFERINGS.variants.edit)
  @ApiSetVariantFulfilment()
  setVariantFulfilment(
    @Param('variantId') variantId: string,
    @Body() dto: SetFulfilmentDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/offerings/variants/${variantId}/fulfilment`);
    return this.service.setVariantFulfilment(variantId, dto);
  }

  @Delete('variants/:variantId/fulfilment')
  @RequirePermission(ORG_OFFERINGS.variants.edit)
  @ApiClearVariantFulfilment()
  clearVariantFulfilment(@Param('variantId') variantId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/offerings/variants/${variantId}/fulfilment`);
    return this.service.clearVariantFulfilment(variantId);
  }

  @Patch(':id/tax-class')
  @RequirePermission(ORG_OFFERINGS.setTaxClass)
  @ApiSetOfferingTaxClass()
  setTaxClass(@Param('id') id: string, @Body() dto: SetTaxClassDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/offerings/${id}/tax-class`);
    return this.service.setTaxClass(id, dto);
  }

  @Patch('variants/:variantId/tax-class')
  @RequirePermission(ORG_OFFERINGS.variants.setTaxClass)
  @ApiSetVariantTaxClass()
  setVariantTaxClass(@Param('variantId') variantId: string, @Body() dto: SetTaxClassDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/offerings/variants/${variantId}/tax-class`);
    return this.service.setVariantTaxClass(variantId, dto);
  }

  @Delete('variants/:variantId/tax-class')
  @RequirePermission(ORG_OFFERINGS.variants.setTaxClass)
  @ApiClearVariantTaxClass()
  clearVariantTaxClass(@Param('variantId') variantId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/offerings/variants/${variantId}/tax-class`);
    return this.service.clearVariantTaxClass(variantId);
  }

  // Bulk-activates or deactivates offerings; declared before :id so "active" is not captured as an offering id
  @Patch('status')
  @RequirePermission(ORG_OFFERINGS.toggle)
  @ApiBulkSetOfferingStatus()
  bulkSetStatus(@Body() dto: BulkSetOfferingStatusDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/offerings/status — ${dto.ids.length} selected`);
    return this.service.bulkSetStatus(dto);
  }

  // Drops the tax class override on many variants of one offering
  @Delete(':id/variants/tax-class')
  @RequirePermission(ORG_OFFERINGS.variants.setTaxClass)
  @ApiBulkClearVariantsTaxClass()
  bulkClearVariantsTaxClass(
    @Param('id') id: string,
    @Body() dto: BulkClearVariantsTaxClassDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/offerings/${id}/variants/tax-class — ${dto.ids.length} selected`);
    return this.service.bulkClearVariantsTaxClass(id, dto);
  }

  // Overrides the tax class on many variants of one offering
  @Patch(':id/variants/tax-class')
  @RequirePermission(ORG_OFFERINGS.variants.setTaxClass)
  @ApiBulkSetVariantsTaxClass()
  bulkSetVariantsTaxClass(
    @Param('id') id: string,
    @Body() dto: BulkSetVariantsTaxClassDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/offerings/${id}/variants/tax-class — ${dto.ids.length} selected`);
    return this.service.bulkSetVariantsTaxClass(id, dto);
  }

  // Bulk-activates or deactivates variants of one offering
  @Patch(':id/variants/status')
  @RequirePermission(ORG_OFFERINGS.variants.toggle)
  @ApiBulkSetVariantsStatus()
  bulkSetVariantsStatus(@Param('id') id: string, @Body() dto: BulkSetVariantsStatusDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/offerings/${id}/variants/status — ${dto.ids.length} selected`);
    return this.service.bulkSetVariantsStatus(id, dto);
  }

  // Activates or deactivates an offering
  @Patch(':id/status')
  @RequirePermission(ORG_OFFERINGS.toggle)
  @ApiSetOfferingStatus()
  setStatus(@Param('id') id: string, @Body() dto: SetOfferingStatusDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/offerings/${id}/status`);
    return this.service.setStatus(id, dto.isActive);
  }

  // Returns one offering with its variant option and variant counts
  @Get(':id')
  @RequirePermission(ORG_OFFERINGS.view)
  @ApiGetOffering()
  findById(@Param('id') id: string): Promise<OfferingResponseDto> {
    this.logger.log(`GET /commerce-api/org/offerings/${id}`);
    return this.service.findById(id);
  }

  // Returns paginated offerings for the data table
  @Get('table')
  @RequirePermission(ORG_OFFERINGS.view)
  @ApiOfferingsTable()
  getTable(@UserId() userId: string): Promise<OfferingTableResponseDto> {
    this.logger.log('GET /commerce-api/org/offerings/table');
    return this.service.findForTable(userId);
  }

  // Returns paginated variants of one offering for the data table
  @Get(':id/variants/table')
  @RequirePermission(ORG_OFFERINGS.variants.view)
  @ApiOfferingVariantsTable()
  getVariantsTable(@Param('id') id: string, @UserId() userId: string): Promise<OfferingVariantTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/offerings/${id}/variants/table`);
    return this.service.findVariantsForTable(userId, id);
  }

  // Returns every property the offering has, with the values it holds
  @Get(':id/properties')
  @RequirePermission(ORG_OFFERINGS.properties.view)
  @ApiListOfferingProperties()
  listProperties(@Param('id') id: string): Promise<OfferingPropertyResponseDto[]> {
    this.logger.log(`GET /commerce-api/org/offerings/${id}/properties`);
    return this.service.listProperties(id);
  }

  // Every combination the selected values produce, flagged with the ones that already exist
  @Post(':id/variants/combinations')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(ORG_OFFERINGS.variants.add)
  @ApiPreviewOfferingVariantCombinations()
  previewVariantCombinations(
    @Param('id') id: string,
    @Body() dto: PreviewCombinationsDto,
  ): Promise<VariantCombinationsResponseDto> {
    this.logger.log(`POST /commerce-api/org/offerings/${id}/variants/combinations`);
    return this.service.previewVariantCombinations(id, dto);
  }

  // Updates a variant; activation is gated on its bill of materials One variant with its values and bill of materials
  @Get('variants/:variantId')
  @RequirePermission(ORG_OFFERINGS.variants.view)
  @ApiGetOfferingVariant()
  getVariant(@Param('variantId') variantId: string): Promise<OfferingVariantResponseDto> {
    this.logger.log(`GET /commerce-api/org/offerings/variants/${variantId}`);
    return this.service.findVariantById(variantId);
  }

  @Get('variants/:variantId/bom/lines')
  @RequirePermission(ORG_OFFERINGS.variants.bom.view)
  @ApiVariantBom()
  findVariantBom(@Param('variantId') variantId: string): Promise<VariantBomResponseDto> {
    this.logger.log(`GET /commerce-api/org/offerings/variants/${variantId}/bom/lines`);
    return this.service.findVariantBom(variantId);
  }

  // Streams every reachable offering as a file
  @Get('export/:format')
  @RequirePermission(ORG_OFFERINGS.export)
  @ApiExportOfferings()
  async exportOfferings(@Param('format') format: ExportFormat, @Res() reply: FastifyReply): Promise<void> {
    this.logger.log(`GET /commerce-api/org/offerings/export/${format}`);
    const rows = await this.service.exportOfferingRows();
    this.sendExport(reply, rows, format, 'offerings');
  }

  // Streams one offering's variants as a file
  @Get(':id/variants/export/:format')
  @RequirePermission(ORG_OFFERINGS.variants.export)
  @ApiExportOfferingVariants()
  async exportOfferingVariants(
    @Param('id') id: string,
    @Param('format') format: ExportFormat,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    this.logger.log(`GET /commerce-api/org/offerings/${id}/variants/export/${format}`);
    const rows = await this.service.exportVariantRows(id);
    this.sendExport(reply, rows, format, 'offering-variants');
  }

  // Counts an offering's variant options and variants, one per tab of its detail page
  @Get(':id/counts')
  @RequirePermission(ORG_OFFERINGS.view)
  @ApiFindOfferingCounts()
  findCounts(@Param('id') id: string): Promise<OfferingCountsResponseDto> {
    this.logger.log(`GET /commerce-api/org/offerings/${id}/counts`);
    return this.service.findCounts(id);
  }

  // Counts a variant's bill-of-materials lines, one per tab of its detail page
  @Get('variants/:variantId/counts')
  @RequirePermission(ORG_OFFERINGS.variants.view)
  @ApiFindOfferingVariantCounts()
  findVariantCounts(@Param('variantId') variantId: string): Promise<OfferingVariantCountsResponseDto> {
    this.logger.log(`GET /commerce-api/org/offerings/variants/${variantId}/counts`);
    return this.service.findVariantCounts(variantId);
  }

  // Deletes an offering; refused while it has variants
  @Delete(':id')
  @RequirePermission(ORG_OFFERINGS.delete)
  @ApiDeleteOffering()
  delete(@Param('id') id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/offerings/${id}`);
    return this.service.delete(id);
  }

  // Takes a property chosen on the offering off it
  @Delete(':id/properties/:propertyId')
  @RequirePermission(ORG_OFFERINGS.properties.delete)
  @ApiRemoveOfferingProperty()
  removeProperty(
    @Param('id') id: string,
    @Param('propertyId', new ParseUUIDPipe()) propertyId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/offerings/${id}/properties/${propertyId}`);
    return this.service.removeProperty(id, propertyId);
  }

  @Delete('variants/:variantId/bom/lines/:lineId')
  @RequirePermission(ORG_OFFERINGS.variants.bom.delete)
  @ApiDeleteBomLine()
  deleteBomLine(@Param('lineId') lineId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/offerings/variants/bom/lines/${lineId}`);
    return this.service.deleteBomLine(lineId);
  }

  // Deletes a variant
  @Delete('variants/:variantId')
  @RequirePermission(ORG_OFFERINGS.variants.delete)
  @ApiDeleteOfferingVariant()
  deleteVariant(@Param('variantId') variantId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/offerings/variants/${variantId}`);
    return this.service.deleteVariant(variantId);
  }

  // Deletes many variants of one offering — one call, so a refusal leaves every variant in place
  @Delete(':id/variants')
  @RequirePermission(ORG_OFFERINGS.variants.delete)
  @ApiBulkDeleteVariants()
  bulkDeleteVariants(@Param('id') id: string, @Body() dto: BulkDeleteVariantsDto): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/offerings/${id}/variants — ${dto.ids.length} selected`);
    return this.service.bulkDeleteVariants(id, dto);
  }

  // Builds the workbook and streams it — shared by both export routes
  private sendExport(
    reply: FastifyReply,
    rows: Record<string, unknown>[],
    format: ExportFormat,
    filename: string,
  ): void {
    const buffer = buildExportBuffer(rows, format);
    reply.header('Content-Type', getExportMimeType(format));
    reply.header('Content-Disposition', `attachment; filename="${filename}.${getExportExt(format)}"`);
    reply.header('Content-Length', buffer.length);
    reply.send(buffer);
  }
}
