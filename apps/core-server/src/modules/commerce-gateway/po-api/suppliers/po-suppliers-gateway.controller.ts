import { CreateSupplierPurchasingOrgDto } from '@commerce/supplier-purchasing-orgs/dto/request/create-supplier-purchasing-org.dto';
import { SetSupplierPurchasingOrgActiveDto } from '@commerce/supplier-purchasing-orgs/dto/request/set-supplier-purchasing-org-active.dto';
import { SetSupplierPurchasingOrgBlockedDto } from '@commerce/supplier-purchasing-orgs/dto/request/set-supplier-purchasing-org-blocked.dto';
import { UpdateSupplierPurchasingOrgDto } from '@commerce/supplier-purchasing-orgs/dto/request/update-supplier-purchasing-org.dto';
import type { CreatedSupplierPurchasingOrgResponseDto } from '@commerce/supplier-purchasing-orgs/dto/response/created-supplier-purchasing-org-response.dto';
import type { SupplierPurchasingOrgResponseDto } from '@commerce/supplier-purchasing-orgs/dto/response/supplier-purchasing-org-response.dto';
import type { SupplierPurchasingOrgTableResponseDto } from '@commerce/supplier-purchasing-orgs/dto/response/supplier-purchasing-org-table-response.dto';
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
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiCreatePoSupplier,
  ApiDeletePoSupplier,
  ApiFindForTablePoSuppliers,
  ApiFindPoSupplierById,
  ApiSetPoSupplierActive,
  ApiSetPoSupplierPurchasingBlocked,
  ApiUpdatePoSupplier,
} from './docs/po-suppliers-gateway.docs';
import { PoSuppliersGatewayService } from './services/po-suppliers-gateway.service';

@ApiTags('Commerce - Purchasing Org Suppliers')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(PO_SUPPLIERS.featureCode)
@Controller('po/suppliers')
export class PoSuppliersGatewayController {
  private readonly logger = new Logger(PoSuppliersGatewayController.name);

  constructor(private readonly service: PoSuppliersGatewayService) {}

  // Extends a supplier to the session purchasing organization with its buying terms
  @Post(':id')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PO_SUPPLIERS.add)
  @ApiCreatePoSupplier()
  create(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: CreateSupplierPurchasingOrgDto,
  ): Promise<CreateResponseDto<CreatedSupplierPurchasingOrgResponseDto>> {
    this.logger.log(`POST /commerce-api/po/suppliers/${supplierId}`);
    return this.service.create(supplierId, dto);
  }

  // Replaces a supplier's buying terms in the purchasing organization
  @Patch(':id')
  @RequirePermission(PO_SUPPLIERS.edit)
  @ApiUpdatePoSupplier()
  update(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: UpdateSupplierPurchasingOrgDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/suppliers/${supplierId}`);
    return this.service.update(supplierId, dto);
  }

  // Blocks or unblocks buying from a supplier in the purchasing organization
  @Patch(':id/purchasing-block')
  @RequirePermission(PO_SUPPLIERS.purchasingBlock)
  @ApiSetPoSupplierPurchasingBlocked()
  setPurchasingBlocked(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: SetSupplierPurchasingOrgBlockedDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/suppliers/${supplierId}/purchasing-block`);
    return this.service.setPurchasingBlocked(supplierId, dto.purchasingBlocked);
  }

  // Activates or deactivates a supplier in the purchasing organization
  @Patch(':id/active')
  @RequirePermission(PO_SUPPLIERS.edit)
  @ApiSetPoSupplierActive()
  setActive(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: SetSupplierPurchasingOrgActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/suppliers/${supplierId}/active`);
    return this.service.setActive(supplierId, dto.isActive);
  }

  // Returns a supplier's buying terms in the purchasing organization
  @Get(':id')
  @RequirePermission(PO_SUPPLIERS.view)
  @ApiFindPoSupplierById()
  findById(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @OrgId() orgId: string,
  ): Promise<SupplierPurchasingOrgResponseDto> {
    this.logger.log(`GET /commerce-api/po/suppliers/${supplierId}`);
    return this.service.findById(supplierId, orgId);
  }

  // Returns the suppliers extended to the purchasing organization, with server-stored state
  @Get('table')
  @RequirePermission(PO_SUPPLIERS.view)
  @ApiFindForTablePoSuppliers()
  findForTable(@UserId() userId: string, @OrgId() orgId: string): Promise<SupplierPurchasingOrgTableResponseDto> {
    this.logger.log('GET /commerce-api/po/suppliers/table');
    return this.service.findForTable(userId, orgId);
  }

  // Removes a supplier from the purchasing organization
  @Delete(':id')
  @RequirePermission(PO_SUPPLIERS.delete)
  @ApiDeletePoSupplier()
  delete(@Param('id', new ParseUUIDPipe()) supplierId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/suppliers/${supplierId}`);
    return this.service.delete(supplierId);
  }
}
