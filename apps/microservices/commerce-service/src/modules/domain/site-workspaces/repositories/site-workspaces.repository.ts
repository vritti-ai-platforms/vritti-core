import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { sql } from '@vritti/api-sdk/drizzle-orm';
import { WorkspaceRoleValues } from '@vritti/platform/tenancy';

// The workspace settings a transaction runs under, as the request set them
export interface WorkspaceSettings {
  role: string;
  siteId: string;
  legalEntityId: string;
  salesOrgId: string;
  purchasingOrgId: string;
  siteIds: string;
  purchasingOrgIds: string;
  purchasingGroupIds: string;
}

@Injectable()
export class SiteWorkspacesDomainRepository {
  constructor(private readonly database: PrimaryDatabaseService) {}

  // Reads the workspace settings the transaction runs under now
  async current(): Promise<WorkspaceSettings> {
    const result = await this.database.drizzleClient.execute<{ [K in keyof WorkspaceSettings]: string | null }>(
      sql`select current_setting('role') as "role", current_setting('app.site_id', true) as "siteId", current_setting('app.le_id', true) as "legalEntityId", current_setting('app.sales_org_id', true) as "salesOrgId", current_setting('app.purchasing_org_id', true) as "purchasingOrgId", current_setting('app.site_ids', true) as "siteIds", current_setting('app.purchasing_org_ids', true) as "purchasingOrgIds", current_setting('app.purchasing_group_ids', true) as "purchasingGroupIds"`,
    );
    const [row] = result.rows;
    return {
      role: row.role ?? '',
      siteId: row.siteId ?? '',
      legalEntityId: row.legalEntityId ?? '',
      salesOrgId: row.salesOrgId ?? '',
      purchasingOrgId: row.purchasingOrgId ?? '',
      siteIds: row.siteIds ?? '',
      purchasingOrgIds: row.purchasingOrgIds ?? '',
      purchasingGroupIds: row.purchasingGroupIds ?? '',
    };
  }

  // Runs the rest of the transaction as the given site's workspace: its site, its legal entity and the site role, with
  // the sales org and purchasing org settings of the request cleared
  async enterSite(siteId: string, legalEntityId: string): Promise<void> {
    await this.apply({
      role: WorkspaceRoleValues.SITE,
      siteId,
      legalEntityId,
      salesOrgId: '',
      purchasingOrgId: '',
      siteIds: '',
      purchasingOrgIds: '',
      purchasingGroupIds: '',
    });
  }

  // Runs the rest of the transaction as the given sales organization's workspace: the sales organization, its legal
  // entity and the sales organization role, with the site and purchasing org settings of the request cleared
  async enterSalesOrganization(salesOrganizationId: string, legalEntityId: string): Promise<void> {
    await this.apply({
      role: WorkspaceRoleValues.SALES_ORG,
      siteId: '',
      legalEntityId,
      salesOrgId: salesOrganizationId,
      purchasingOrgId: '',
      siteIds: '',
      purchasingOrgIds: '',
      purchasingGroupIds: '',
    });
  }

  // Puts the transaction back under the settings read before
  async restore(settings: WorkspaceSettings): Promise<void> {
    await this.apply(settings);
  }

  // Sets every workspace setting, transaction-local
  private async apply(settings: WorkspaceSettings): Promise<void> {
    await this.database.drizzleClient.execute(
      sql`select set_config('app.site_id', ${settings.siteId}, true), set_config('app.le_id', ${settings.legalEntityId}, true), set_config('app.sales_org_id', ${settings.salesOrgId}, true), set_config('app.purchasing_org_id', ${settings.purchasingOrgId}, true), set_config('app.site_ids', ${settings.siteIds}, true), set_config('app.purchasing_org_ids', ${settings.purchasingOrgIds}, true), set_config('app.purchasing_group_ids', ${settings.purchasingGroupIds}, true), set_config('role', ${settings.role}, true)`,
    );
  }
}
