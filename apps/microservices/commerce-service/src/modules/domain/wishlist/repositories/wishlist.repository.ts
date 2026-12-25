import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, desc, eq, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { offerings, offeringVariants, type WishlistItem, wishlistItems } from '@/db/schema';
import type { WishlistLineRow } from '../dto/entity/wishlist.dto';

@Injectable()
export class WishlistDomainRepository extends PrimaryBaseRepository<typeof wishlistItems> {
  constructor(database: PrimaryDatabaseService) {
    super(database, wishlistItems);
  }

  // One shopper's wishlist in one storefront, newest first
  findForParty(appId: string, partyId: string): Promise<WishlistLineRow[]> {
    return this.findLines(and(eq(wishlistItems.appId, appId), eq(wishlistItems.partyId, partyId)) as SQL);
  }

  // Everything a person has saved, across every storefront, newest first
  findAllForParty(partyId: string): Promise<WishlistLineRow[]> {
    return this.findLines(eq(wishlistItems.partyId, partyId));
  }

  // Which products the party has saved in this storefront — codes only
  async findCodesForParty(appId: string, partyId: string): Promise<string[]> {
    const rows = (await this.db
      .select({ code: wishlistItems.code })
      .from(wishlistItems)
      .where(and(eq(wishlistItems.appId, appId), eq(wishlistItems.partyId, partyId)))) as { code: string }[];
    return rows.map((row) => row.code);
  }

  // Saves a product, or leaves the existing row alone
  async insertIgnoring(appId: string, partyId: string, code: string): Promise<WishlistItem | undefined> {
    const rows = (await this.db
      .insert(wishlistItems)
      .values({ appId, partyId, code })
      .onConflictDoNothing({
        target: [wishlistItems.organizationId, wishlistItems.appId, wishlistItems.partyId, wishlistItems.code],
      })
      .returning()) as WishlistItem[];
    return rows[0];
  }

  async deleteForParty(appId: string, partyId: string, code: string): Promise<number> {
    const { count } = await this.deleteMany(
      and(eq(wishlistItems.appId, appId), eq(wishlistItems.partyId, partyId), eq(wishlistItems.code, code)) as SQL,
    );
    return count;
  }

  // Empties the list in one statement — the whole point of clearing it
  async deleteAllForParty(appId: string, partyId: string): Promise<number> {
    const { count } = await this.deleteMany(
      and(eq(wishlistItems.appId, appId), eq(wishlistItems.partyId, partyId)) as SQL,
    );
    return count;
  }

  // Saved products with the variant and offering each names; what one costs is the catalog's to say
  private async findLines(where: SQL): Promise<WishlistLineRow[]> {
    return this.db
      .select({
        id: wishlistItems.id,
        appId: wishlistItems.appId,
        offeringVariantId: offeringVariants.id,
        code: offeringVariants.code,
        offeringName: offerings.name,
        dimensions: offeringVariants.dimensions,
        attributes: offeringVariants.attributes,
        createdAt: wishlistItems.createdAt,
      })
      .from(wishlistItems)
      .innerJoin(
        offeringVariants,
        and(
          eq(offeringVariants.organizationId, wishlistItems.organizationId),
          eq(offeringVariants.code, wishlistItems.code),
        ),
      )
      .innerJoin(offerings, eq(offerings.id, offeringVariants.offeringId))
      .where(where)
      .orderBy(desc(wishlistItems.createdAt));
  }
}
