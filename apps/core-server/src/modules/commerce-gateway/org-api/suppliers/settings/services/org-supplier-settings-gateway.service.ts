import type { UpdatePurchasingOrgSupplierSettingsDto } from '@commerce/purchasing-org-supplier-settings/dto/request/update-purchasing-org-supplier-settings.dto';
import type {
  PurchasingOrgSupplierSettingsResponseDto,
  PurchasingOrgSupplierSettingsRowResponseDto,
} from '@commerce/purchasing-org-supplier-settings/dto/response/purchasing-org-supplier-settings-response.dto';
import { PurchasingOrganizationDomainService } from '@domain/purchasing-organization/services/purchasing-organization.service';
import { Injectable, Logger } from '@nestjs/common';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class OrgSupplierSettingsGatewayService {
  private readonly logger = new Logger(OrgSupplierSettingsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly purchasingOrganizations: PurchasingOrganizationDomainService,
  ) {}

  // Sets what the organization lets one of its purchasing orgs do with its supplier records
  async update(
    purchasingOrganizationId: string,
    dto: UpdatePurchasingOrgSupplierSettingsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.settings.update — purchasingOrganizationId: ${purchasingOrganizationId}`);
    await this.purchasingOrganizations.findById(purchasingOrganizationId);
    return this.nats.send('commerce', 'org.suppliers.settings.update', { ...dto, purchasingOrganizationId });
  }

  // Returns every purchasing org of the organization with what it may do with the organization's supplier records
  async findAll(orgId: string): Promise<PurchasingOrgSupplierSettingsRowResponseDto[]> {
    this.logger.log('org.suppliers.settings.findForPurchasingOrgs');
    const purchasingOrgs = await this.purchasingOrganizations.findByOrg(orgId);
    const settings = await this.nats.send<PurchasingOrgSupplierSettingsResponseDto[]>(
      'commerce',
      'org.suppliers.settings.findForPurchasingOrgs',
      { purchasingOrganizationIds: purchasingOrgs.map((purchasingOrg) => purchasingOrg.id) },
    );
    const byPurchasingOrg = new Map(settings.map((row) => [row.purchasingOrganizationId, row]));
    return purchasingOrgs.flatMap((purchasingOrg) => {
      const row = byPurchasingOrg.get(purchasingOrg.id);
      return row
        ? [
            {
              ...row,
              purchasingOrganizationName: purchasingOrg.name,
              purchasingOrganizationCode: purchasingOrg.code,
              isActive: purchasingOrg.isActive,
            },
          ]
        : [];
    });
  }
}
