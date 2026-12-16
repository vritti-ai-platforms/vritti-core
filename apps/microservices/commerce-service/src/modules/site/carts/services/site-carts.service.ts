import type { CartDto } from '@domain/carts/dto/entity/cart.dto';
import type { CartSitesScopeDto } from '@domain/carts/dto/request/cart-request.dto';
import { CartsDomainService } from '@domain/carts/services/carts.service';
import { Injectable, Logger } from '@nestjs/common';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import type { PayableGateway } from '@/common/clients/payments.types';
import { PaymentsClientService } from '@/common/clients/payments-client.service';

export interface SiteCart {
  siteId: string;
  cart: CartDto;
  gateways?: PayableGateway[];
}

const APP_CHANNEL = 'APP';

@Injectable()
export class SiteCartsService {
  private readonly logger = new Logger(SiteCartsService.name);

  constructor(
    private readonly cartsService: CartsDomainService,
    private readonly payments: PaymentsClientService,
  ) {}

  // Returns the party's carts at the given sites, with the gateways each cart's store takes payment through when asked
  async findAtSites(dto: CartSitesScopeDto, headers: NatsHeaders): Promise<SiteCart[]> {
    const carts = await this.cartsService.findAtSites(dto.partyId, dto.currencyCode, dto.appId, dto.sites, headers);
    if (!dto.withGateways || carts.length === 0) return carts;

    this.logger.log(`payments.payoutChannels.findPayableGateways — ${carts.length} store(s)`);
    // A storefront cart must still read when payments is down, so its stores then show no gateways
    const gateways = await this.payments
      .send<PayableGateway[][]>('payments.payoutChannels.findPayableGateways', headers, {
        contexts: carts.map(({ siteId }) => ({
          legalEntityId: dto.sites.find((site) => site.siteId === siteId)?.legalEntityId,
          siteId,
          ...(dto.appId ? { appId: dto.appId } : {}),
          channel: APP_CHANNEL,
        })),
      })
      .catch((error: unknown): PayableGateway[][] => {
        const reason = error instanceof Error ? error.message : 'unknown error';
        this.logger.warn(`payments.payoutChannels.findPayableGateways gave no gateways :: ${reason}`);
        return [];
      });
    return carts.map((entry, index) => ({ ...entry, gateways: gateways[index] ?? [] }));
  }
}
