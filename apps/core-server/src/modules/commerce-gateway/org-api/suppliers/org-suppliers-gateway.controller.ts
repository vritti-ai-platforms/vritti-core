import type { CompanyContactResponseDto } from '@commerce/party-relationships/dto/response/company-contact-response.dto';
import type { SupplierItemCountsResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-counts-response.dto';
import { CreateOrgSupplierLegalEntityDto } from '@commerce/supplier-legal-entities/dto/request/create-org-supplier-legal-entity.dto';
import type { CreatedSupplierLegalEntityResponseDto } from '@commerce/supplier-legal-entities/dto/response/created-supplier-legal-entity-response.dto';
import type { OrgSupplierLegalEntityTableResponseDto } from '@commerce/supplier-legal-entities/dto/response/org-supplier-legal-entity-table-response.dto';
import { CreateOrgSupplierPurchasingOrgDto } from '@commerce/supplier-purchasing-orgs/dto/request/create-org-supplier-purchasing-org.dto';
import type { CreatedSupplierPurchasingOrgResponseDto } from '@commerce/supplier-purchasing-orgs/dto/response/created-supplier-purchasing-org-response.dto';
import type { SupplierPurchasingOrgTableResponseDto } from '@commerce/supplier-purchasing-orgs/dto/response/supplier-purchasing-org-table-response.dto';
import { AddOrgSupplierItemDto } from '@commerce/suppliers/dto/request/add-org-supplier-item.dto';
import { AddSupplierOrderContactDto } from '@commerce/suppliers/dto/request/add-supplier-order-contact.dto';
import { BulkSetSupplierActiveDto } from '@commerce/suppliers/dto/request/bulk-set-supplier-active.dto';
import { BulkSetSupplierItemDefaultLeadTimeDto } from '@commerce/suppliers/dto/request/bulk-set-supplier-item-default-lead-time.dto';
import { BulkSetSupplierItemMinOrderDto } from '@commerce/suppliers/dto/request/bulk-set-supplier-item-min-order.dto';
import { CreateSupplierDto } from '@commerce/suppliers/dto/request/create-supplier.dto';
import { SetSupplierActiveDto } from '@commerce/suppliers/dto/request/set-supplier-active.dto';
import { SetSupplierPostingBlockedDto } from '@commerce/suppliers/dto/request/set-supplier-posting-blocked.dto';
import { SetSupplierPurchasingBlockedDto } from '@commerce/suppliers/dto/request/set-supplier-purchasing-blocked.dto';
import { UpdateSupplierDto } from '@commerce/suppliers/dto/request/update-supplier.dto';
import { UpdateSupplierItemDto } from '@commerce/suppliers/dto/request/update-supplier-item.dto';
import type { CreatedSupplierResponseDto } from '@commerce/suppliers/dto/response/created-supplier-response.dto';
import type { SupplierCountsResponseDto } from '@commerce/suppliers/dto/response/supplier-counts-response.dto';
import type { SupplierItemResponseDto } from '@commerce/suppliers/dto/response/supplier-item-response.dto';
import type { SupplierItemTableResponseDto } from '@commerce/suppliers/dto/response/supplier-item-table-response.dto';
import type { SupplierResponseDto } from '@commerce/suppliers/dto/response/supplier-response.dto';
import type { SupplierTableResponseDto } from '@commerce/suppliers/dto/response/supplier-table-response.dto';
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
import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiAddOrgSupplierItem,
  ApiAddOrgSupplierOrderContact,
  ApiBulkSetOrgSupplierActive,
  ApiBulkSetOrgSupplierItemDefaultLeadTime,
  ApiBulkSetOrgSupplierItemMinOrder,
  ApiCreateOrgSupplier,
  ApiCreateOrgSupplierLegalEntity,
  ApiCreateOrgSupplierPurchasingOrg,
  ApiDeleteOrgSupplier,
  ApiFindOrgSupplierById,
  ApiFindOrgSupplierCounts,
  ApiFindOrgSupplierItemById,
  ApiFindOrgSupplierItemCounts,
  ApiFindOrgSupplierItemsTable,
  ApiFindOrgSupplierLegalEntitiesTable,
  ApiFindOrgSupplierOrderContacts,
  ApiFindOrgSupplierPurchasingOrgsTable,
  ApiFindOrgSuppliersTable,
  ApiSetOrgSupplierActive,
  ApiSetOrgSupplierPostingBlocked,
  ApiSetOrgSupplierPurchasingBlocked,
  ApiUnlinkOrgSupplierItem,
  ApiUpdateOrgSupplier,
  ApiUpdateOrgSupplierItem,
} from './docs/org-suppliers-gateway.docs';
import { OrgSuppliersGatewayService } from './services/org-suppliers-gateway.service';

@ApiTags('Commerce - Org Suppliers')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_SUPPLIERS.featureCode)
@Controller('org/suppliers')
export class OrgSuppliersGatewayController {
  private readonly logger = new Logger(OrgSuppliersGatewayController.name);

  constructor(private readonly service: OrgSuppliersGatewayService) {}

  // Creates a supplier of the organization
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_SUPPLIERS.add)
  @ApiCreateOrgSupplier()
  create(@Body() dto: CreateSupplierDto): Promise<CreateResponseDto<CreatedSupplierResponseDto>> {
    this.logger.log('POST /commerce-api/org/suppliers');
    return this.service.create(dto);
  }

  // Adds an item the supplier sells
  @Post(':id/items')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_SUPPLIERS.items.add)
  @ApiAddOrgSupplierItem()
  addItem(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: AddOrgSupplierItemDto,
  ): Promise<CreateResponseDto<SupplierItemResponseDto>> {
    this.logger.log(`POST /commerce-api/org/suppliers/${supplierId}/items`);
    return this.service.addItem(supplierId, dto);
  }

  // Extends a supplier to a purchasing organization of the org with its buying terms there
  @Post(':id/purchasing-orgs')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_SUPPLIERS.purchasingOrgs.add)
  @ApiCreateOrgSupplierPurchasingOrg()
  createPurchasingOrg(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: CreateOrgSupplierPurchasingOrgDto,
    @OrgId() orgId: string,
  ): Promise<CreateResponseDto<CreatedSupplierPurchasingOrgResponseDto>> {
    this.logger.log(`POST /commerce-api/org/suppliers/${supplierId}/purchasing-orgs`);
    return this.service.createPurchasingOrg(supplierId, dto, orgId);
  }

  // Extends a supplier to a legal entity of the org with its invoice and payment data there
  @Post(':id/legal-entities')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_SUPPLIERS.legalEntities.add)
  @ApiCreateOrgSupplierLegalEntity()
  createLegalEntity(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: CreateOrgSupplierLegalEntityDto,
    @OrgId() orgId: string,
  ): Promise<CreateResponseDto<CreatedSupplierLegalEntityResponseDto>> {
    this.logger.log(`POST /commerce-api/org/suppliers/${supplierId}/legal-entities`);
    return this.service.createLegalEntity(supplierId, dto, orgId);
  }

  // Gives one of the supplier company's contacts the Ordering function
  @Post(':id/order-contacts')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_SUPPLIERS.edit)
  @ApiAddOrgSupplierOrderContact()
  addOrderContact(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: AddSupplierOrderContactDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/org/suppliers/${supplierId}/order-contacts`);
    return this.service.addOrderContact(supplierId, dto);
  }

  // Updates a supplier's code or notes
  @Patch(':id')
  @RequirePermission(ORG_SUPPLIERS.edit)
  @ApiUpdateOrgSupplier()
  update(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateSupplierDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/suppliers/${id}`);
    return this.service.update(id, dto);
  }

  // Updates a supplier item
  @Patch(':id/items/:itemId')
  @RequirePermission(ORG_SUPPLIERS.items.edit)
  @ApiUpdateOrgSupplierItem()
  updateItem(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: UpdateSupplierItemDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/suppliers/${supplierId}/items/${itemId}`);
    return this.service.updateItem(supplierId, itemId, dto);
  }

  // Activates or deactivates a supplier
  @Patch(':id/active')
  @RequirePermission(ORG_SUPPLIERS.toggle)
  @ApiSetOrgSupplierActive()
  setActive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetSupplierActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/suppliers/${id}/active`);
    return this.service.setActive(id, dto.isActive);
  }

  // Activates or deactivates several suppliers at once
  @Patch('bulk-active')
  @RequirePermission(ORG_SUPPLIERS.toggle)
  @ApiBulkSetOrgSupplierActive()
  bulkSetActive(@Body() dto: BulkSetSupplierActiveDto): Promise<SuccessResponseDto> {
    this.logger.log('PATCH /commerce-api/org/suppliers/bulk-active');
    return this.service.bulkSetActive(dto);
  }

  // Blocks or unblocks buying from a supplier in every purchasing organization
  @Patch(':id/purchasing-block')
  @RequirePermission(ORG_SUPPLIERS.purchasingBlock)
  @ApiSetOrgSupplierPurchasingBlocked()
  setPurchasingBlocked(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetSupplierPurchasingBlockedDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/suppliers/${id}/purchasing-block`);
    return this.service.setPurchasingBlocked(id, dto.purchasingBlocked);
  }

  // Blocks or unblocks posting a supplier's invoices and payments in every legal entity
  @Patch(':id/posting-block')
  @RequirePermission(ORG_SUPPLIERS.postingBlock)
  @ApiSetOrgSupplierPostingBlocked()
  setPostingBlocked(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetSupplierPostingBlockedDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/suppliers/${id}/posting-block`);
    return this.service.setPostingBlocked(id, dto.postingBlocked);
  }

  // Sets (or clears) the minimum order of several supplier items
  @Patch(':id/items/bulk-min-order')
  @RequirePermission(ORG_SUPPLIERS.items.edit)
  @ApiBulkSetOrgSupplierItemMinOrder()
  bulkSetItemMinOrder(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: BulkSetSupplierItemMinOrderDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/suppliers/${supplierId}/items/bulk-min-order`);
    return this.service.bulkSetItemMinOrder(supplierId, dto);
  }

  // Sets the default lead time of several supplier items
  @Patch(':id/items/bulk-default-lead-time')
  @RequirePermission(ORG_SUPPLIERS.items.edit)
  @ApiBulkSetOrgSupplierItemDefaultLeadTime()
  bulkSetItemDefaultLeadTime(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: BulkSetSupplierItemDefaultLeadTimeDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/suppliers/${supplierId}/items/bulk-default-lead-time`);
    return this.service.bulkSetItemDefaultLeadTime(supplierId, dto);
  }

  // Returns a supplier with its party, registrations, licenses and extension counts
  @Get(':id')
  @RequirePermission(ORG_SUPPLIERS.view)
  @ApiFindOrgSupplierById()
  findById(@Param('id', new ParseUUIDPipe()) id: string): Promise<SupplierResponseDto> {
    this.logger.log(`GET /commerce-api/org/suppliers/${id}`);
    return this.service.findById(id);
  }

  // Returns a supplier item with its sites and prices
  @Get(':id/items/:itemId')
  @RequirePermission(ORG_SUPPLIERS.items.view)
  @ApiFindOrgSupplierItemById()
  findItemById(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<SupplierItemResponseDto> {
    this.logger.log(`GET /commerce-api/org/suppliers/${supplierId}/items/${itemId}`);
    return this.service.findItemById(itemId);
  }

  // Returns the organization's suppliers, with server-stored state
  @Get('table')
  @RequirePermission(ORG_SUPPLIERS.view)
  @ApiFindOrgSuppliersTable()
  getTable(@UserId() userId: string): Promise<SupplierTableResponseDto> {
    this.logger.log('GET /commerce-api/org/suppliers/table');
    return this.service.findForTable(userId);
  }

  // Returns a supplier's items, with server-stored state
  @Get(':id/items/table')
  @RequirePermission(ORG_SUPPLIERS.items.view)
  @ApiFindOrgSupplierItemsTable()
  getItemsTable(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @UserId() userId: string,
  ): Promise<SupplierItemTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/suppliers/${supplierId}/items/table`);
    return this.service.findItemsTable(supplierId, userId);
  }

  // Returns the purchasing orgs a supplier is extended to, with its buying terms in each, with server-stored state
  @Get(':id/purchasing-orgs/table')
  @RequirePermission(ORG_SUPPLIERS.view)
  @ApiFindOrgSupplierPurchasingOrgsTable()
  getPurchasingOrgsTable(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<SupplierPurchasingOrgTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/suppliers/${supplierId}/purchasing-orgs/table`);
    return this.service.findPurchasingOrgsTable(supplierId, userId, orgId);
  }

  // Returns the legal entities a supplier is extended to, with its invoice and payment data in each, with server-stored
  // state
  @Get(':id/legal-entities/table')
  @RequirePermission(ORG_SUPPLIERS.view)
  @ApiFindOrgSupplierLegalEntitiesTable()
  getLegalEntitiesTable(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<OrgSupplierLegalEntityTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/suppliers/${supplierId}/legal-entities/table`);
    return this.service.findLegalEntitiesTable(supplierId, userId, orgId);
  }

  // Counts a supplier's items, people, purchasing orgs and legal entities, one per tab of its detail page
  @Get(':id/counts')
  @RequirePermission(ORG_SUPPLIERS.view)
  @ApiFindOrgSupplierCounts()
  findCounts(@Param('id', new ParseUUIDPipe()) id: string): Promise<SupplierCountsResponseDto> {
    this.logger.log(`GET /commerce-api/org/suppliers/${id}/counts`);
    return this.service.findCounts(id);
  }

  // Returns the supplier company's contacts who handle ordering
  @Get(':id/order-contacts')
  @RequirePermission(ORG_SUPPLIERS.view)
  @ApiFindOrgSupplierOrderContacts()
  findOrderContacts(@Param('id', new ParseUUIDPipe()) supplierId: string): Promise<CompanyContactResponseDto[]> {
    this.logger.log(`GET /commerce-api/org/suppliers/${supplierId}/order-contacts`);
    return this.service.findOrderContacts(supplierId);
  }

  // Counts a supplier item's sites and prices, one per tab of its detail page
  @Get(':id/items/:itemId/counts')
  @RequirePermission(ORG_SUPPLIERS.items.view)
  @ApiFindOrgSupplierItemCounts()
  findItemCounts(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<SupplierItemCountsResponseDto> {
    this.logger.log(`GET /commerce-api/org/suppliers/${supplierId}/items/${itemId}/counts`);
    return this.service.findItemCounts(itemId);
  }

  // Deletes a supplier nothing references
  @Delete(':id')
  @RequirePermission(ORG_SUPPLIERS.delete)
  @ApiDeleteOrgSupplier()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/suppliers/${id}`);
    return this.service.delete(id);
  }

  // Removes an item from a supplier
  @Delete(':id/items/:itemId')
  @RequirePermission(ORG_SUPPLIERS.items.delete)
  @ApiUnlinkOrgSupplierItem()
  unlinkItem(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/suppliers/${supplierId}/items/${itemId}`);
    return this.service.unlinkItem(supplierId, itemId);
  }
}
