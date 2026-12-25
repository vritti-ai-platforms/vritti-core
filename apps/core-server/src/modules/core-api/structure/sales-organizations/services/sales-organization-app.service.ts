import { SalesOrganizationDomainService } from '@domain/sales-organization/services/sales-organization.service';
import { Injectable, Logger } from '@nestjs/common';
import type { AppSalesOrganization } from '../graphql/app-sales-organization.type';

@Injectable()
export class SalesOrganizationAppService {
  private readonly logger = new Logger(SalesOrganizationAppService.name);

  constructor(private readonly salesOrganizations: SalesOrganizationDomainService) {}

  // The active sales organizations of an organization, each with its channels and their delivering sites.
  async listForApp(orgId: string): Promise<AppSalesOrganization[]> {
    const [organizations, deliveringSites] = await Promise.all([
      this.salesOrganizations.findByOrg(orgId),
      this.salesOrganizations.findDeliveringSitesByOrg(orgId),
    ]);
    const active = organizations.filter((organization) => organization.isActive);

    const offered = await Promise.all(
      active.map(async (organization) => {
        const channels = await this.salesOrganizations.listChannels(organization.id);
        return {
          id: organization.id,
          code: organization.code,
          name: organization.name,
          legalEntityId: organization.legalEntityId,
          sortOrder: organization.sortOrder,
          channels: channels.map((channel) => ({
            id: channel.distributionChannelId,
            code: channel.channelCode,
            name: channel.channelName,
            deliveringSiteIds: deliveringSites
              .filter(
                (site) =>
                  site.salesOrganizationId === organization.id &&
                  site.distributionChannelId === channel.distributionChannelId,
              )
              .map((site) => site.siteId),
          })),
        };
      }),
    );

    this.logger.log(`Sales organizations for org ${orgId}: ${offered.length}`);
    return offered;
  }
}
