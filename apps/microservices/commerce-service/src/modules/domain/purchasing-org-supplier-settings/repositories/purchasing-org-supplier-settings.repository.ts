import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { inArray } from '@vritti/api-sdk/drizzle-orm';
import { type PurchasingOrgSupplierSettings, purchasingOrgSupplierSettings } from '@/db/schema';

export type PurchasingOrgSupplierSettingsValues = Partial<
  Pick<
    PurchasingOrgSupplierSettings,
    'quotationsAddSupplierItems' | 'purchaseOrdersAddSupplierItems' | 'quotationsAddMrps' | 'purchaseOrdersAddMrps'
  >
>;

@Injectable()
export class PurchasingOrgSupplierSettingsDomainRepository extends PrimaryBaseRepository<
  typeof purchasingOrgSupplierSettings
> {
  constructor(database: PrimaryDatabaseService) {
    super(database, purchasingOrgSupplierSettings);
  }

  // Writes a purchasing org's supplier rules, creating its row the first time the organization sets one
  async upsert(purchasingOrganizationId: string, values: PurchasingOrgSupplierSettingsValues): Promise<void> {
    await this.db
      .insert(purchasingOrgSupplierSettings)
      .values({ purchasingOrganizationId, ...values })
      .onConflictDoUpdate({
        target: purchasingOrgSupplierSettings.purchasingOrganizationId,
        set: { ...values, updatedAt: new Date() },
      });
  }

  // Returns a purchasing org's supplier rules, if the organization has set any
  findByPurchasingOrg(purchasingOrganizationId: string): Promise<PurchasingOrgSupplierSettings | undefined> {
    return this.model.findFirst({ where: { purchasingOrganizationId } });
  }

  // Returns the supplier rules of every one of the given purchasing orgs the organization has set any for
  findByPurchasingOrgs(purchasingOrganizationIds: string[]): Promise<PurchasingOrgSupplierSettings[]> {
    if (purchasingOrganizationIds.length === 0) return Promise.resolve([]);
    return this.findAllWithSelect<PurchasingOrgSupplierSettings>({
      where: inArray(purchasingOrgSupplierSettings.purchasingOrganizationId, purchasingOrganizationIds),
    });
  }
}
