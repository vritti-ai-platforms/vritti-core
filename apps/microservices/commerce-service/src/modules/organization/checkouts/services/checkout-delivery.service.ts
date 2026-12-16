import { CartsDomainService } from '@domain/carts/services/carts.service';
import type { CheckoutStatusDto } from '@domain/checkouts/dto/entity/checkout.dto';
import type {
  CheckoutSiteDto,
  StartShopperCheckoutDto,
} from '@domain/checkouts/dto/request/shopper-checkout-request.dto';
import { PartyAddressesDomainRepository } from '@domain/party-addresses/repositories/party-addresses.repository';
import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { LogisticsClientService } from '@/common/clients/logistics-client.service';
import { CheckoutStatusValues } from '@/db/schema';
import {
  type CheckoutDeliveryDto,
  type CheckoutDeliveryStatus,
  CheckoutDeliveryStatusValues,
} from '../dto/entity/checkout-view.dto';

interface CourierAccount {
  id: string;
  providerCode: string;
}

interface Serviceability {
  pickup: boolean | null;
  prepaid: boolean | null;
  cod: boolean | null;
}

const UNREAD: Serviceability = { pickup: null, prepaid: null, cod: null };
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 10_000;

@Injectable()
export class CheckoutDeliveryService {
  private readonly logger = new Logger(CheckoutDeliveryService.name);
  private readonly cache = new Map<string, { answer: Serviceability; expiresAt: number }>();

  constructor(
    private readonly logistics: LogisticsClientService,
    private readonly cartsService: CartsDomainService,
    private readonly addressesRepository: PartyAddressesDomainRepository,
  ) {}

  // Works out whether a checkout's stores deliver to its address, asking the couriers only for an open checkout
  async findForCheckout(
    checkout: Pick<CheckoutStatusDto, 'status' | 'partyAddressId' | 'sites'>,
    partyId: string,
    sites: CheckoutSiteDto[],
    headers: NatsHeaders,
  ): Promise<CheckoutDeliveryDto> {
    if (checkout.status !== CheckoutStatusValues.OPEN) {
      return { postalCode: null, deliveryStatus: CheckoutDeliveryStatusValues.UNKNOWN };
    }
    const postalCode = checkout.partyAddressId ? await this.addressPostalCode(partyId, checkout.partyAddressId) : null;
    const statuses = postalCode
      ? await this.checkSites(
          checkout.sites.map((share) => share.siteId),
          sites,
          postalCode,
          headers,
        )
      : [];
    return { postalCode, deliveryStatus: worstStatus(statuses) };
  }

  // Refuses to start a checkout to an address a store of the cart does not deliver to
  async assertCartDeliverable(dto: StartShopperCheckoutDto, headers: NatsHeaders): Promise<void> {
    const postalCode = dto.addressId ? await this.addressPostalCode(dto.partyId, dto.addressId) : null;
    if (!postalCode) return;
    const siteIds = dto.siteId
      ? dto.sites.filter((site) => site.siteId === dto.siteId).map((site) => site.siteId)
      : await this.cartSiteIds(dto, headers);
    if (siteIds.length === 0) return;
    const statuses = await this.checkSites(siteIds, dto.sites, postalCode, headers);
    if (worstStatus(statuses) === CheckoutDeliveryStatusValues.NOT_DELIVERABLE) throw deliveryUnavailable(postalCode);
  }

  // Returns the stores the party's cart holds buyable lines at
  private async cartSiteIds(dto: StartShopperCheckoutDto, headers: NatsHeaders): Promise<string[]> {
    const carts = await this.cartsService.findAtSites(dto.partyId, dto.currencyCode, dto.appId, dto.sites, headers);
    return carts.filter(({ cart }) => cart.itemCount > 0).map(({ siteId }) => siteId);
  }

  // Returns the postal code of one of the party's saved addresses, or null when it cannot be read
  private async addressPostalCode(partyId: string, addressId: string): Promise<string | null> {
    try {
      const address = await this.addressesRepository.findById(addressId);
      return address?.partyId === partyId ? postalCodeOf(address.address.postalCode) : null;
    } catch (error: unknown) {
      this.logger.warn(`Checkout address ${addressId} could not be read: ${messageOf(error)}`);
      return null;
    }
  }

  // Checks whether each store's couriers deliver to a postal code, a store core did not send reading unknown
  private checkSites(
    siteIds: string[],
    sites: CheckoutSiteDto[],
    postalCode: string,
    headers: NatsHeaders,
  ): Promise<CheckoutDeliveryStatus[]> {
    return Promise.all(
      [...new Set(siteIds)].map((siteId) => {
        const site = sites.find((candidate) => candidate.siteId === siteId);
        return site ? this.checkSite(site, postalCode, headers) : CheckoutDeliveryStatusValues.UNKNOWN;
      }),
    );
  }

  // Asks every courier the store ships with about the route and folds their answers into one status
  private async checkSite(
    site: CheckoutSiteDto,
    postalCode: string,
    headers: NatsHeaders,
  ): Promise<CheckoutDeliveryStatus> {
    const pickupPostalCode = postalCodeOf(site.pickupPostalCode);
    if (!pickupPostalCode) return CheckoutDeliveryStatusValues.NOT_DELIVERABLE;
    this.logger.log(`logistics.couriers.forSite — site: ${site.siteId}`);
    const accounts = await this.logistics
      .send<CourierAccount[]>('logistics.couriers.forSite', headers, {
        siteId: site.siteId,
        legalEntityId: site.legalEntityId,
      })
      .catch((error: unknown) => {
        this.logger.warn(`logistics.couriers.forSite — site ${site.siteId} gave no couriers :: ${messageOf(error)}`);
        return null;
      });
    if (!accounts) return CheckoutDeliveryStatusValues.UNKNOWN;
    if (accounts.length === 0) return CheckoutDeliveryStatusValues.NOT_DELIVERABLE;
    const answers = await Promise.all(
      accounts.map((account) => this.serviceabilityFor(account, pickupPostalCode, postalCode, headers)),
    );
    return statusOf(answers);
  }

  // Reads one courier's answer for a route from the cache, else from the courier; an answer that fails is unread
  private async serviceabilityFor(
    account: CourierAccount,
    pickupPostalCode: string,
    deliveryPostalCode: string,
    headers: NatsHeaders,
  ): Promise<Serviceability> {
    const key = `${account.id}:${pickupPostalCode}:${deliveryPostalCode}`;
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.answer;
    try {
      this.logger.log(
        `logistics.providers.checkServiceability — account: ${account.id} provider: ${account.providerCode}`,
      );
      const answer = toServiceability(
        await this.logistics.send<unknown>('logistics.providers.checkServiceability', headers, {
          accountId: account.id,
          pickupPostalCode,
          deliveryPostalCode,
        }),
      );
      this.remember(key, answer);
      return answer;
    } catch (error: unknown) {
      this.logger.warn(
        `logistics.providers.checkServiceability — ${account.providerCode} gave no answer :: ${messageOf(error)}`,
      );
      return UNREAD;
    }
  }

  // Keeps a courier's answer for a route for twelve hours, only when every part of it was read
  private remember(key: string, answer: Serviceability): void {
    if (answer.pickup === null || answer.prepaid === null || answer.cod === null) return;
    const now = Date.now();
    if (this.cache.size >= CACHE_MAX_ENTRIES) {
      for (const [stored, entry] of this.cache) {
        if (entry.expiresAt <= now) this.cache.delete(stored);
      }
      if (this.cache.size >= CACHE_MAX_ENTRIES) this.cache.clear();
    }
    this.cache.set(key, { answer, expiresAt: now + CACHE_TTL_MS });
  }
}

// Builds the refusal for an address none of a store's couriers deliver to
export function deliveryUnavailable(postalCode: string | null): BadRequestException {
  return new BadRequestException({
    label: 'Delivery Unavailable',
    detail: `We don't deliver to ${postalCode ?? 'this address'} yet.`,
  });
}

// Returns the worst of the stores' delivery statuses, unknown when no store was checked
function worstStatus(statuses: CheckoutDeliveryStatus[]): CheckoutDeliveryStatus {
  if (statuses.includes(CheckoutDeliveryStatusValues.NOT_DELIVERABLE))
    return CheckoutDeliveryStatusValues.NOT_DELIVERABLE;
  if (statuses.length === 0 || statuses.includes(CheckoutDeliveryStatusValues.UNKNOWN)) {
    return CheckoutDeliveryStatusValues.UNKNOWN;
  }
  return CheckoutDeliveryStatusValues.DELIVERABLE;
}

// Folds the couriers' answers into one status: deliverable when one can carry, not when every one refused
function statusOf(answers: Serviceability[]): CheckoutDeliveryStatus {
  if (answers.some((answer) => answer.pickup !== false && answer.prepaid === true)) {
    return CheckoutDeliveryStatusValues.DELIVERABLE;
  }
  if (answers.every((answer) => answer.pickup === false || answer.prepaid === false)) {
    return CheckoutDeliveryStatusValues.NOT_DELIVERABLE;
  }
  return CheckoutDeliveryStatusValues.UNKNOWN;
}

// Reads a courier's answer defensively: a part that is not a boolean is unread
function toServiceability(answer: unknown): Serviceability {
  const parts = answer && typeof answer === 'object' ? (answer as Record<string, unknown>) : {};
  return { pickup: booleanOf(parts.pickup), prepaid: booleanOf(parts.prepaid), cod: booleanOf(parts.cod) };
}

// Returns a boolean as it is, or null for anything else
function booleanOf(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

// Returns a postal code trimmed, or null when there is none
function postalCodeOf(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

// Returns an error's message, whatever was thrown
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'unknown error';
}
