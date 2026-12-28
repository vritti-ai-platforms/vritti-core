import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { SiteWorkspacesDomainRepository } from '../repositories/site-workspaces.repository';

export interface WorkspaceSite {
  siteId: string;
  legalEntityId: string;
}

export interface WorkspaceSalesOrganization {
  salesOrganizationId: string;
  legalEntityId: string;
}

@Injectable()
export class SiteWorkspacesDomainService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly repository: SiteWorkspacesDomainRepository,
  ) {}

  // Runs work as another site's workspace — what that site's own request could read and write — then returns to the
  // caller's workspace
  runAtSite<T>(site: WorkspaceSite, work: () => Promise<T>): Promise<T> {
    return this.runAs(() => this.repository.enterSite(site.siteId, site.legalEntityId), work);
  }

  // Runs work as a sales organization's workspace — what a request of that sales organization could read and write —
  // then returns to the caller's workspace
  runAtSalesOrganization<T>(salesOrganization: WorkspaceSalesOrganization, work: () => Promise<T>): Promise<T> {
    return this.runAs(
      () =>
        this.repository.enterSalesOrganization(salesOrganization.salesOrganizationId, salesOrganization.legalEntityId),
      work,
    );
  }

  // Workspace settings last only as long as a transaction, so the work runs in one: its own when the caller has none,
  // else a savepoint of the caller's, which takes the settings back when the work fails
  private runAs<T>(enter: () => Promise<void>, work: () => Promise<T>): Promise<T> {
    return this.database.runInTransaction(async () => {
      const previous = await this.repository.current();
      await enter();
      const result = await work();
      await this.repository.restore(previous);
      return result;
    });
  }
}
