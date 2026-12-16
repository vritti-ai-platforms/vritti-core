import type { IntercompanyBalanceResponseDto } from '@commerce/sales-invoices/dto/response/intercompany-balance-response.dto';
import {
  SalesInvoiceNamesService,
  type UnnamedIntercompanyBalance,
} from '@commerce/sales-invoices/services/sales-invoice-names.service';
import { Injectable, Logger } from '@nestjs/common';
import { NatsClientService } from '@vritti/api-sdk/nats';

@Injectable()
export class OrgSalesInvoicesGatewayService {
  private readonly logger = new Logger(OrgSalesInvoicesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly names: SalesInvoiceNamesService,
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
