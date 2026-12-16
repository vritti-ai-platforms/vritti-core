import { Injectable } from '@nestjs/common';
import { CacheService } from '@vritti/api-sdk/cache';
import type { ProviderServiceabilityResponseDto } from '../dto/response/delivery-check-response.dto';

const TTL_SECONDS = 12 * 60 * 60;
const PREFIX = 'logistics:serviceability';

@Injectable()
export class ServiceabilityCacheService {
  constructor(private readonly cache: CacheService) {}

  // Returns a courier account's cached answer for a route, or null on a miss
  get(
    accountId: string,
    pickupPostalCode: string,
    deliveryPostalCode: string,
  ): Promise<ProviderServiceabilityResponseDto | null> {
    return this.cache.get<ProviderServiceabilityResponseDto>(this.key(accountId, pickupPostalCode, deliveryPostalCode));
  }

  // Stores a courier account's answer for a route, only when every part of it was read
  async set(
    accountId: string,
    pickupPostalCode: string,
    deliveryPostalCode: string,
    answer: ProviderServiceabilityResponseDto,
  ): Promise<void> {
    if (answer.pickup === null || answer.prepaid === null || answer.cod === null) return;
    await this.cache.set(this.key(accountId, pickupPostalCode, deliveryPostalCode), answer, TTL_SECONDS);
  }

  // Builds the cache key of one courier account's answer for one route
  private key(accountId: string, pickupPostalCode: string, deliveryPostalCode: string): string {
    return `${PREFIX}:${accountId}:${pickupPostalCode}:${deliveryPostalCode}`;
  }
}
