import { Injectable, Logger } from '@nestjs/common';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { WishlistLineRow } from '../dto/entity/wishlist.dto';
import { WishlistDomainRepository } from '../repositories/wishlist.repository';

// A wishlist holds the products a shopper saved in one storefront. What each costs is the catalog's to say, so reads
// here are unpriced
@Injectable()
export class WishlistDomainService {
  private readonly logger = new Logger(WishlistDomainService.name);

  constructor(private readonly repository: WishlistDomainRepository) {}

  // Saves a product, whether or not the shop offers it today; answers whether it was already saved
  async add(input: { appId: string; partyId: string; code: string }): Promise<{ alreadyExists: boolean }> {
    const created = await this.repository.insertIgnoring(input.appId, input.partyId, input.code);
    this.logger.log(
      created
        ? `saved ${input.code} for party ${input.partyId}`
        : `${input.code} was already on party ${input.partyId}'s wishlist`,
    );
    return { alreadyExists: !created };
  }

  // Clears the whole list — for an account being wound down rather than ordinary use
  async clear(appId: string, partyId: string): Promise<SuccessResponseDto> {
    await this.repository.deleteAllForParty(appId, partyId);
    return { success: true, message: 'Wishlist cleared.' };
  }

  // One shopper's wishlist in one storefront, newest first
  findLines(appId: string, partyId: string): Promise<WishlistLineRow[]> {
    return this.repository.findForParty(appId, partyId);
  }

  // Everything a person has saved, across every storefront
  findAllLinesForParty(partyId: string): Promise<WishlistLineRow[]> {
    return this.repository.findAllForParty(partyId);
  }

  // Which products the party has saved in this storefront, for a product page's toggle
  findCodes(appId: string, partyId: string): Promise<string[]> {
    return this.repository.findCodesForParty(appId, partyId);
  }

  // Unmarks a product. Removing one that was never saved is the state the caller asked for
  async remove(appId: string, partyId: string, code: string): Promise<void> {
    await this.repository.deleteForParty(appId, partyId, code);
  }
}
