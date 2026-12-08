import { Injectable, Logger } from '@nestjs/common';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PurchasingOrgSupplierSettingsDto } from '../dto/entity/purchasing-org-supplier-settings.dto';
import type { UpdatePurchasingOrgSupplierSettingsDto } from '../dto/request/update-purchasing-org-supplier-settings.dto';
import { PurchasingOrgSupplierSettingsDomainRepository } from '../repositories/purchasing-org-supplier-settings.repository';

@Injectable()
export class PurchasingOrgSupplierSettingsDomainService {
  private readonly logger = new Logger(PurchasingOrgSupplierSettingsDomainService.name);

  constructor(private readonly repository: PurchasingOrgSupplierSettingsDomainRepository) {}

  // Sets what the organization lets one of its purchasing orgs add to its records
  async update(dto: UpdatePurchasingOrgSupplierSettingsDto): Promise<SuccessResponseDto> {
    const { purchasingOrganizationId, ...values } = dto;
    await this.repository.upsert(purchasingOrganizationId, values);
    this.logger.log(`Updated the supplier rules of purchasing org ${purchasingOrganizationId}`);
    return { success: true, message: 'Supplier rules updated.' };
  }

  // Returns the supplier rules of each of the given purchasing orgs, the defaults where the organization set none
  async findForPurchasingOrgs(purchasingOrganizationIds: string[]): Promise<PurchasingOrgSupplierSettingsDto[]> {
    const rows = await this.repository.findByPurchasingOrgs(purchasingOrganizationIds);
    const byPurchasingOrg = new Map(rows.map((row) => [row.purchasingOrganizationId, row]));
    return purchasingOrganizationIds.map((id) => PurchasingOrgSupplierSettingsDto.from(id, byPurchasingOrg.get(id)));
  }

  // Returns what the organization lets the purchasing org add to its records, the defaults where it set nothing
  async findForPurchasingOrg(purchasingOrganizationId: string): Promise<PurchasingOrgSupplierSettingsDto> {
    const row = await this.repository.findByPurchasingOrg(purchasingOrganizationId);
    return PurchasingOrgSupplierSettingsDto.from(purchasingOrganizationId, row);
  }

  // Tells whether the purchasing org's sent purchase orders may add supplier items to the organization's suppliers
  async purchaseOrdersAddSupplierItems(purchasingOrganizationId: string): Promise<boolean> {
    return (await this.findForPurchasingOrg(purchasingOrganizationId)).purchaseOrdersAddSupplierItems;
  }

  // Tells whether the purchasing org's quotations may add supplier items to the organization's suppliers
  async quotationsAddSupplierItems(purchasingOrganizationId: string): Promise<boolean> {
    return (await this.findForPurchasingOrg(purchasingOrganizationId)).quotationsAddSupplierItems;
  }

  // Tells whether the purchasing org's quotations may record new MRPs on the organization's items
  async quotationsAddMrps(purchasingOrganizationId: string): Promise<boolean> {
    return (await this.findForPurchasingOrg(purchasingOrganizationId)).quotationsAddMrps;
  }

  // Tells whether the purchasing org's purchase orders may record new MRPs on the organization's items
  async purchaseOrdersAddMrps(purchasingOrganizationId: string): Promise<boolean> {
    return (await this.findForPurchasingOrg(purchasingOrganizationId)).purchaseOrdersAddMrps;
  }
}
