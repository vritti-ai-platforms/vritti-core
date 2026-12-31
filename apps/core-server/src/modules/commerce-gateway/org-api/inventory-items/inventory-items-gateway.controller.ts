import { AddInventoryItemMrpDto } from '@commerce/inventory-items/dto/request/add-inventory-item-mrp.dto';
import { CreateInventoryItemDto } from '@commerce/inventory-items/dto/request/create-inventory-item.dto';
import { CreateInventoryItemStorageTypeDto } from '@commerce/inventory-items/dto/request/create-inventory-item-storage-type.dto';
import { CreateInventoryItemUomConversionDto } from '@commerce/inventory-items/dto/request/create-inventory-item-uom-conversion.dto';
import { UpdateInventoryItemDto } from '@commerce/inventory-items/dto/request/update-inventory-item.dto';
import { UpdateInventoryItemMrpDto } from '@commerce/inventory-items/dto/request/update-inventory-item-mrp.dto';
import { UpdateInventoryItemStorageTypeDto } from '@commerce/inventory-items/dto/request/update-inventory-item-storage-type.dto';
import { UpdateInventoryItemUomConversionDto } from '@commerce/inventory-items/dto/request/update-inventory-item-uom-conversion.dto';
import type { CreatedInventoryItemResponseDto } from '@commerce/inventory-items/dto/response/created-inventory-item-response.dto';
import type { CreatedInventoryItemStorageTypeResponseDto } from '@commerce/inventory-items/dto/response/created-inventory-item-storage-type-response.dto';
import type { InventoryItemDetailResponseDto } from '@commerce/inventory-items/dto/response/inventory-item-detail-response.dto';
import type { InventoryItemMrpResponseDto } from '@commerce/inventory-items/dto/response/inventory-item-mrp-response.dto';
import type { InventoryItemMrpTableResponseDto } from '@commerce/inventory-items/dto/response/inventory-item-mrp-table-response.dto';
import type { InventoryItemStorageTypeResponseDto } from '@commerce/inventory-items/dto/response/inventory-item-storage-type-response.dto';
import type { InventoryItemSupplierTableResponseDto } from '@commerce/inventory-items/dto/response/inventory-item-supplier-response.dto';
import type { InventoryItemTableResponseDto } from '@commerce/inventory-items/dto/response/inventory-item-table-response.dto';
import type { InventoryItemUomConversionResponseDto } from '@commerce/inventory-items/dto/response/inventory-item-uom-conversion-response.dto';
import type { OrgInventoryItemCountsResponseDto } from '@commerce/inventory-items/dto/response/org-inventory-item-counts-response.dto';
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
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ORG_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import {
  ApiCreateInventoryItemStorageType,
  ApiDeleteInventoryItemStorageType,
  ApiFindInventoryItemCounts,
  ApiFindInventoryItemStorageTypes,
  ApiUpdateInventoryItemStorageType,
} from './docs/inventory-items-gateway.docs';
import { InventoryItemsGatewayService } from './services/inventory-items-gateway.service';

@ApiTags('Commerce - Org Inventory Items')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_INVENTORY_ITEMS.featureCode)
@Controller('org/inventory-items')
export class InventoryItemsGatewayController {
  private readonly logger = new Logger(InventoryItemsGatewayController.name);

  constructor(private readonly service: InventoryItemsGatewayService) {}

  // Creates a new org inventory item
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_INVENTORY_ITEMS.add)
  async create(@Body() dto: CreateInventoryItemDto): Promise<CreateResponseDto<CreatedInventoryItemResponseDto>> {
    this.logger.log('POST /commerce-api/org/inventory-items');
    return this.service.create(dto);
  }

  // Creates a UOM conversion override for an inventory item
  @Post(':id/uom-conversions')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_INVENTORY_ITEMS.uomConversions.add)
  createUomConversion(
    @Param('id') id: string,
    @Body() dto: CreateInventoryItemUomConversionDto,
  ): Promise<CreateResponseDto<InventoryItemUomConversionResponseDto>> {
    this.logger.log(`POST /commerce-api/org/inventory-items/${id}/uom-conversions`);
    return this.service.createUomConversion(id, dto);
  }

  // Adds a manual MRP for an inventory item
  @Post(':id/mrp')
  @RequirePermission(ORG_INVENTORY_ITEMS.mrp.add)
  addMrp(@Param('id') id: string, @Body() dto: AddInventoryItemMrpDto): Promise<InventoryItemMrpResponseDto> {
    this.logger.log(`POST /commerce-api/org/inventory-items/${id}/mrp`);
    return this.service.addMrp(id, dto);
  }

  // Allows an inventory item in a storage type with a maximum per location
  @Post(':id/storage-types')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_INVENTORY_ITEMS.storageTypes.add)
  @ApiCreateInventoryItemStorageType()
  createStorageType(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateInventoryItemStorageTypeDto,
  ): Promise<CreateResponseDto<CreatedInventoryItemStorageTypeResponseDto>> {
    this.logger.log(`POST /commerce-api/org/inventory-items/${id}/storage-types`);
    return this.service.createStorageType(id, dto);
  }

  // Updates an inventory item
  @Patch(':id')
  @RequirePermission(ORG_INVENTORY_ITEMS.edit)
  update(@Param('id') id: string, @Body() dto: UpdateInventoryItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/inventory-items/${id}`);
    return this.service.update(id, dto);
  }

  // Updates a UOM conversion override
  @Patch(':id/uom-conversions/:conversionId')
  @RequirePermission(ORG_INVENTORY_ITEMS.uomConversions.edit)
  updateUomConversion(
    @Param('id') id: string,
    @Param('conversionId') conversionId: string,
    @Body() dto: UpdateInventoryItemUomConversionDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/inventory-items/${id}/uom-conversions/${conversionId}`);
    return this.service.updateUomConversion(conversionId, dto);
  }

  // Updates a manual MRP for an inventory item
  @Patch(':id/mrp/:mrpId')
  @RequirePermission(ORG_INVENTORY_ITEMS.mrp.edit)
  updateMrp(
    @Param('id') id: string,
    @Param('mrpId') mrpId: string,
    @Body() dto: UpdateInventoryItemMrpDto,
  ): Promise<InventoryItemMrpResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/inventory-items/${id}/mrp/${mrpId}`);
    return this.service.updateMrp(id, mrpId, dto);
  }

  // Updates an item × storage type row
  @Patch(':id/storage-types/:rowId')
  @RequirePermission(ORG_INVENTORY_ITEMS.storageTypes.edit)
  @ApiUpdateInventoryItemStorageType()
  updateStorageType(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('rowId', new ParseUUIDPipe()) rowId: string,
    @Body() dto: UpdateInventoryItemStorageTypeDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/inventory-items/${id}/storage-types/${rowId}`);
    return this.service.updateStorageType(id, rowId, dto);
  }

  // Promotes one recorded MRP to the current one shown on listings
  @Patch(':id/mrp/:mrpId/current')
  @RequirePermission(ORG_INVENTORY_ITEMS.mrp.edit)
  setMrpCurrent(@Param('id') id: string, @Param('mrpId') mrpId: string): Promise<InventoryItemMrpResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/inventory-items/${id}/mrp/${mrpId}/current`);
    return this.service.setMrpCurrent(id, mrpId);
  }

  // Returns a single inventory item
  @Get(':id')
  @RequirePermission(ORG_INVENTORY_ITEMS.view)
  findById(@Param('id') id: string): Promise<InventoryItemDetailResponseDto> {
    this.logger.log(`GET /commerce-api/org/inventory-items/${id}`);
    return this.service.findById(id);
  }

  // Returns paginated org-wide inventory items for the data table
  @Get('table')
  @RequirePermission(ORG_INVENTORY_ITEMS.view)
  getTable(@UserId() userId: string): Promise<InventoryItemTableResponseDto> {
    this.logger.log('GET /commerce-api/org/inventory-items/table');
    return this.service.findForTable(userId);
  }

  // Returns paginated UOM conversion overrides for an inventory item
  @Get(':id/uom-conversions/table')
  @RequirePermission(ORG_INVENTORY_ITEMS.uomConversions.view)
  getUomConversionsTable(@Param('id') id: string, @UserId() userId: string) {
    this.logger.log(`GET /commerce-api/org/inventory-items/${id}/uom-conversions/table`);
    return this.service.findUomConversionsForTable(id, userId);
  }

  // Returns an inventory item's MRPs, table-shaped
  @Get(':id/mrp/table')
  @RequirePermission(ORG_INVENTORY_ITEMS.mrp.view)
  getMrpTable(@Param('id') id: string, @UserId() userId: string): Promise<InventoryItemMrpTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/inventory-items/${id}/mrp/table`);
    return this.service.findMrpTable(id, userId);
  }

  // Returns suppliers carrying this item, table-shaped
  @Get(':id/suppliers/table')
  @RequirePermission(ORG_INVENTORY_ITEMS.view)
  getSuppliersTable(@Param('id') id: string, @UserId() userId: string): Promise<InventoryItemSupplierTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/inventory-items/${id}/suppliers/table`);
    return this.service.findSuppliersTable(id, userId);
  }

  // Returns the storage types an inventory item may be stored in
  @Get(':id/storage-types')
  @RequirePermission(ORG_INVENTORY_ITEMS.storageTypes.view)
  @ApiFindInventoryItemStorageTypes()
  findStorageTypes(@Param('id', new ParseUUIDPipe()) id: string): Promise<InventoryItemStorageTypeResponseDto[]> {
    this.logger.log(`GET /commerce-api/org/inventory-items/${id}/storage-types`);
    return this.service.findStorageTypes(id);
  }

  // Counts an inventory item's UOM conversions, MRPs and suppliers, one per tab of its detail page
  @Get(':id/counts')
  @RequirePermission(ORG_INVENTORY_ITEMS.view)
  @ApiFindInventoryItemCounts()
  findCounts(@Param('id') id: string): Promise<OrgInventoryItemCountsResponseDto> {
    this.logger.log(`GET /commerce-api/org/inventory-items/${id}/counts`);
    return this.service.findCounts(id);
  }

  // Deletes an inventory item
  @Delete(':id')
  @RequirePermission(ORG_INVENTORY_ITEMS.delete)
  delete(@Param('id') id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/inventory-items/${id}`);
    return this.service.delete(id);
  }

  // Deletes a UOM conversion override
  @Delete(':id/uom-conversions/:conversionId')
  @RequirePermission(ORG_INVENTORY_ITEMS.uomConversions.delete)
  deleteUomConversion(
    @Param('id') id: string,
    @Param('conversionId') conversionId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/inventory-items/${id}/uom-conversions/${conversionId}`);
    return this.service.deleteUomConversion(conversionId);
  }

  // Deletes a manual MRP for an inventory item
  @Delete(':id/mrp/:mrpId')
  @RequirePermission(ORG_INVENTORY_ITEMS.mrp.delete)
  deleteMrp(@Param('id') id: string, @Param('mrpId') mrpId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/inventory-items/${id}/mrp/${mrpId}`);
    return this.service.deleteMrp(mrpId);
  }

  // Stops allowing an inventory item in a storage type
  @Delete(':id/storage-types/:rowId')
  @RequirePermission(ORG_INVENTORY_ITEMS.storageTypes.delete)
  @ApiDeleteInventoryItemStorageType()
  deleteStorageType(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('rowId', new ParseUUIDPipe()) rowId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/inventory-items/${id}/storage-types/${rowId}`);
    return this.service.deleteStorageType(id, rowId);
  }
}
