import { UpdatePurchasingOrgSupplierSettingsDto } from '@commerce/purchasing-org-supplier-settings/dto/request/update-purchasing-org-supplier-settings.dto';
import type { PurchasingOrgSupplierSettingsRowResponseDto } from '@commerce/purchasing-org-supplier-settings/dto/response/purchasing-org-supplier-settings-response.dto';
import { Body, Controller, Get, Logger, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import { ApiFindOrgSupplierSettings, ApiUpdateOrgSupplierSettings } from './docs/org-supplier-settings-gateway.docs';
import { OrgSupplierSettingsGatewayService } from './services/org-supplier-settings-gateway.service';

@ApiTags('Commerce - Org Supplier Settings')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_SUPPLIERS.featureCode)
@Controller('org/suppliers/settings')
export class OrgSupplierSettingsGatewayController {
  private readonly logger = new Logger(OrgSupplierSettingsGatewayController.name);

  constructor(private readonly service: OrgSupplierSettingsGatewayService) {}

  // Sets what the organization lets one of its purchasing orgs do with its supplier records
  @Patch(':purchasingOrganizationId')
  @RequirePermission(ORG_SUPPLIERS.purchasingOrgRules.edit)
  @ApiUpdateOrgSupplierSettings()
  update(
    @Param('purchasingOrganizationId', new ParseUUIDPipe()) purchasingOrganizationId: string,
    @Body() dto: UpdatePurchasingOrgSupplierSettingsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/suppliers/settings/${purchasingOrganizationId}`);
    return this.service.update(purchasingOrganizationId, dto);
  }

  // Returns every purchasing org of the organization with what it may do with the organization's supplier records
  @Get()
  @RequirePermission(ORG_SUPPLIERS.purchasingOrgRules.view)
  @ApiFindOrgSupplierSettings()
  findAll(@OrgId() orgId: string): Promise<PurchasingOrgSupplierSettingsRowResponseDto[]> {
    this.logger.log('GET /commerce-api/org/suppliers/settings');
    return this.service.findAll(orgId);
  }
}
