import type { SupplierQuotationTableResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-table-response.dto';
import { Controller, Get, Logger, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { ApiFindPoSupplierQuotationsTable } from './docs/po-supplier-quotations-gateway.docs';
import { PoSupplierQuotationsGatewayService } from './services/po-supplier-quotations-gateway.service';

@ApiTags('Commerce - Purchasing Org Supplier Quotations')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(PO_SUPPLIERS.featureCode)
@Controller('po/suppliers')
export class PoSupplierQuotationsGatewayController {
  private readonly logger = new Logger(PoSupplierQuotationsGatewayController.name);

  constructor(private readonly service: PoSupplierQuotationsGatewayService) {}

  // Returns a supplier's quotations to the purchasing organization for the data table
  @Get(':id/quotations/table')
  @RequirePermission(PO_SUPPLIERS.quotations.view)
  @ApiFindPoSupplierQuotationsTable()
  getTable(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @UserId() userId: string,
  ): Promise<SupplierQuotationTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/suppliers/${supplierId}/quotations/table`);
    return this.service.findForTable(supplierId, userId);
  }
}
