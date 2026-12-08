import type { PurchasingOrgSupplierSettingsDto } from '@domain/purchasing-org-supplier-settings/dto/entity/purchasing-org-supplier-settings.dto';
import { UpdatePurchasingOrgSupplierSettingsDto } from '@domain/purchasing-org-supplier-settings/dto/request/update-purchasing-org-supplier-settings.dto';
import { PurchasingOrgSupplierSettingsDomainService } from '@domain/purchasing-org-supplier-settings/services/purchasing-org-supplier-settings.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class OrgSupplierSettingsController {
  private readonly logger = new Logger(OrgSupplierSettingsController.name);

  constructor(private readonly service: PurchasingOrgSupplierSettingsDomainService) {}

  // Sets what the organization lets one of its purchasing orgs do with its supplier records
  @MessagePattern({ cmd: 'org.suppliers.settings.update' })
  update(@Payload() dto: UpdatePurchasingOrgSupplierSettingsDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.settings.update — purchasingOrganizationId: ${dto.purchasingOrganizationId}`);
    return this.service.update(dto);
  }

  // Returns the supplier rules of each of the given purchasing orgs, the defaults where none are set
  @MessagePattern({ cmd: 'org.suppliers.settings.findForPurchasingOrgs' })
  findForPurchasingOrgs(
    @Payload() data: { purchasingOrganizationIds: string[] },
  ): Promise<PurchasingOrgSupplierSettingsDto[]> {
    this.logger.log(`org.suppliers.settings.findForPurchasingOrgs — ${data.purchasingOrganizationIds.length}`);
    return this.service.findForPurchasingOrgs(data.purchasingOrganizationIds);
  }
}
