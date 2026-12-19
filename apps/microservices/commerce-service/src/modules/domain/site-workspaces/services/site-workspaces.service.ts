import { Injectable } from '@nestjs/common';
import { SiteWorkspacesDomainRepository } from '../repositories/site-workspaces.repository';

export interface WorkspaceSite {
  siteId: string;
  legalEntityId: string;
}

@Injectable()
export class SiteWorkspacesDomainService {
  constructor(private readonly repository: SiteWorkspacesDomainRepository) {}

  // Runs work as another site's workspace inside the caller's transaction — what that site's own request could read and
  // write — then returns to the caller's workspace; work that fails ends the transaction, so nothing is restored
  async runAtSite<T>(site: WorkspaceSite, work: () => Promise<T>): Promise<T> {
    const previous = await this.repository.current();
    await this.repository.enterSite(site.siteId, site.legalEntityId);
    const result = await work();
    await this.repository.restore(previous);
    return result;
  }
}
