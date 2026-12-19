import type { IntercompanyBalanceResponseDto } from '@commerce/customer-billing/dto/response/intercompany-balance-response.dto';
import {
  CustomerBillingNamesService,
  type UnnamedIntercompanyBalance,
} from '@commerce/customer-billing/services/customer-billing-names.service';
import { Injectable, Logger } from '@nestjs/common';
import { NatsClientService } from '@vritti/api-sdk/nats';

@Injectable()
export class OrgCustomerBillingGatewayService {
  private readonly logger = new Logger(OrgCustomerBillingGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly names: CustomerBillingNamesService,
  ) {}

  // Returns what each legal entity is owed by each other one, per currency, with both legal entities named
  async findIntercompanyBalances(orgId: string): Promise<IntercompanyBalanceResponseDto[]> {
    this.logger.log('org.intercompanyBalances.findAll');
    const balances = await this.nats.send<UnnamedIntercompanyBalance[]>(
      'commerce',
      'org.intercompanyBalances.findAll',
      {},
    );
    return this.names.withLegalEntities(orgId, balances);
  }
}
