import { SiteDomainRepository } from '@domain/site/repositories/site.repository';
import { Injectable, Logger } from '@nestjs/common';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { Site } from '@/db/schema';
import {
  type SiteCourierAccount,
  SiteCourierAccountsService,
} from '../../couriers/services/site-courier-accounts.service';
import { postalCodeOf } from '../../postal-code';
import type {
  DeliveryCheckResponseDto,
  DeliveryStatusValue,
  ProviderServiceabilityResponseDto,
} from '../dto/response/delivery-check-response.dto';
import { ServiceabilityCacheService } from './serviceability-cache.service';

export type DeliveryCheckSite = Pick<Site, 'id' | 'legalEntityId' | 'address'>;

const UNREAD: ProviderServiceabilityResponseDto = { pickup: null, prepaid: null, cod: null };

@Injectable()
export class DeliveryCheckService {
  private readonly logger = new Logger(DeliveryCheckService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly siteRepository: SiteDomainRepository,
    private readonly courierAccounts: SiteCourierAccountsService,
    private readonly cache: ServiceabilityCacheService,
  ) {}

  // Checks whether one site's couriers deliver to a postal code
  async check(siteId: string, postalCode: string): Promise<DeliveryCheckResponseDto> {
    const site = await this.siteRepository.findById(siteId);
    if (!site) throw new NotFoundException('Site not found.');
    return this.checkSite(site, postalCode);
  }

  // Checks whether each of an organization's given sites delivers to a postal code, refusing a site that is not its own
  async findForOrg(orgId: string, siteIds: string[], postalCode: string): Promise<DeliveryCheckResponseDto[]> {
    const ids = [...new Set(siteIds)];
    const sites = await this.siteRepository.findByIds(orgId, ids);
    if (sites.length !== ids.length) {
      throw new NotFoundException({
        label: 'Store Not Found',
        detail: 'One or more stores do not exist in this organization.',
      });
    }
    return this.checkSites(
      ids.flatMap((id) => sites.filter((site) => site.id === id)),
      postalCode,
    );
  }

  // Checks whether each site's couriers deliver to a postal code, in the order the sites are given
  checkSites(sites: DeliveryCheckSite[], postalCode: string): Promise<DeliveryCheckResponseDto[]> {
    return Promise.all(sites.map((site) => this.checkSite(site, postalCode)));
  }

  // Asks every courier the site ships with about the route and folds their answers into one status; couriers that
  // cannot be listed leave the status unknown rather than refusing the delivery
  private async checkSite(site: DeliveryCheckSite, postalCode: string): Promise<DeliveryCheckResponseDto> {
    const pickupPostalCode = postalCodeOf(site.address?.postalCode);
    if (!pickupPostalCode) return { siteId: site.id, postalCode, status: 'NOT_DELIVERABLE', codAvailable: false };
    const accounts = await this.courierAccounts.findActiveForSite(site).catch((error: unknown) => {
      const reason = error instanceof Error ? error.message : 'unknown error';
      this.logger.warn(`logistics.couriers.forSite — site ${site.id} gave no couriers :: ${reason}`);
      return null;
    });
    if (!accounts) return { siteId: site.id, postalCode, status: 'UNKNOWN', codAvailable: false };
    if (accounts.length === 0) {
      return { siteId: site.id, postalCode, status: 'NOT_DELIVERABLE', codAvailable: false };
    }
    const answers = await Promise.all(
      accounts.map((account) => this.serviceabilityFor(account, pickupPostalCode, postalCode)),
    );
    return {
      siteId: site.id,
      postalCode,
      status: statusOf(answers),
      codAvailable: answers.some((answer) => answer.pickup !== false && answer.cod === true),
    };
  }

  // Reads one courier's answer for a route from the cache, else from the courier; an answer that fails is unread
  private async serviceabilityFor(
    account: SiteCourierAccount,
    pickupPostalCode: string,
    deliveryPostalCode: string,
  ): Promise<ProviderServiceabilityResponseDto> {
    const cached = await this.cache.get(account.id, pickupPostalCode, deliveryPostalCode);
    if (cached) return cached;
    try {
      this.logger.log(
        `logistics.providers.checkServiceability — account: ${account.id} provider: ${account.providerCode}`,
      );
      const answer = toServiceability(
        await this.nats.send<unknown>('logistics', 'logistics.providers.checkServiceability', {
          accountId: account.id,
          pickupPostalCode,
          deliveryPostalCode,
        }),
      );
      await this.cache.set(account.id, pickupPostalCode, deliveryPostalCode, answer);
      return answer;
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.message : 'unknown error';
      this.logger.warn(`logistics.providers.checkServiceability — ${account.providerCode} gave no answer :: ${reason}`);
      return UNREAD;
    }
  }
}

// Folds the couriers' answers into one status: deliverable when one can carry, not when every one refused
function statusOf(answers: ProviderServiceabilityResponseDto[]): DeliveryStatusValue {
  if (answers.some((answer) => answer.pickup !== false && answer.prepaid === true)) return 'DELIVERABLE';
  if (answers.every((answer) => answer.pickup === false || answer.prepaid === false)) return 'NOT_DELIVERABLE';
  return 'UNKNOWN';
}

// Reads a courier's answer defensively: a part that is not a boolean is unread
function toServiceability(answer: unknown): ProviderServiceabilityResponseDto {
  const parts = answer && typeof answer === 'object' ? (answer as Record<string, unknown>) : {};
  return { pickup: booleanOf(parts.pickup), prepaid: booleanOf(parts.prepaid), cod: booleanOf(parts.cod) };
}

// Returns a boolean as it is, or null for anything else
function booleanOf(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}
