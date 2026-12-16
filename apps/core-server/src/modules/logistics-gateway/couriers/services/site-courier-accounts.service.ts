import { Injectable, Logger } from '@nestjs/common';
import { NatsClientService } from '@vritti/api-sdk/nats';

export interface CourierSite {
  id: string;
  legalEntityId: string | null;
}

export interface SiteCourierAccount {
  id: string;
  providerCode: string;
}

@Injectable()
export class SiteCourierAccountsService {
  private readonly logger = new Logger(SiteCourierAccountsService.name);

  constructor(private readonly nats: NatsClientService) {}

  // Returns the verified accounts behind the site's couriers, in the order the site's settings list them
  async findActiveForSite(site: CourierSite): Promise<SiteCourierAccount[]> {
    this.logger.log(`logistics.couriers.forSite — site: ${site.id}`);
    return this.nats.send('logistics', 'logistics.couriers.forSite', {
      siteId: site.id,
      legalEntityId: site.legalEntityId,
    });
  }
}
