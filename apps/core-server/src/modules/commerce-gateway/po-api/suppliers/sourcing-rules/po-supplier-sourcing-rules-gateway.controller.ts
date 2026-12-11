import { type SupplierSourcingRulesTableResponseDto } from '@commerce/supplier-items/dto/response/supplier-sourcing-rules-table-response.dto';
import { Controller, Get, Logger, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import { ApiFindPoSupplierSourcingRulesTable } from './docs/po-supplier-sourcing-rules-gateway.docs';
import { PoSupplierSourcingRulesGatewayService } from './services/po-supplier-sourcing-rules-gateway.service';

// The sites' sourcing rules naming a supplier, read-only to the purchasing org; the sites maintain them
@ApiTags('Commerce - Purchasing Org Supplier Sourcing Rules')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(PO_SUPPLIERS.featureCode)
@Controller('po/suppliers')
export class PoSupplierSourcingRulesGatewayController {
  private readonly logger = new Logger(PoSupplierSourcingRulesGatewayController.name);

  constructor(private readonly service: PoSupplierSourcingRulesGatewayService) {}

  // Returns the supplier's sourcing rules at the site the table's context names, each site named
  @Get(':id/sourcing-rules/table')
  @RequirePermission(PO_SUPPLIERS.sourcingRules.view)
  @ApiFindPoSupplierSourcingRulesTable()
  findSourcingRulesTable(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<SupplierSourcingRulesTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/suppliers/${supplierId}/sourcing-rules/table`);
    return this.service.findSourcingRulesTable(supplierId, userId, orgId);
  }
}
