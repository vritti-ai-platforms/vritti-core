import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, getColumns, inArray } from '@vritti/api-sdk/drizzle-orm';
import { LocationRoleValues, locations, type SitePurchasingSettings, sitePurchasingSettings } from '@/db/schema';

export type SitePurchasingSettingsRow = SitePurchasingSettings & { quarantineLocationName: string | null };

export type SitePurchasingSettingsValues = Partial<
  Pick<SitePurchasingSettings, 'sourcingRulesRequired' | 'updateSupplierItemsFromOrders' | 'quarantineLocationId'>
>;

@Injectable()
export class SitePurchasingSettingsDomainRepository extends PrimaryBaseRepository<typeof sitePurchasingSettings> {
  constructor(database: PrimaryDatabaseService) {
    super(database, sitePurchasingSettings);
  }

  // Writes a site's rules, creating its row the first time its purchasing org sets one
  async upsert(siteId: string, legalEntityId: string, values: SitePurchasingSettingsValues): Promise<void> {
    await this.db
      .insert(sitePurchasingSettings)
      .values({ siteId, legalEntityId, ...values })
      .onConflictDoUpdate({ target: sitePurchasingSettings.siteId, set: { ...values, updatedAt: new Date() } });
  }

  // Returns true when the location is a quarantine-capable storage location of the site
  async isStorageLocationOfSite(locationId: string, siteId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: locations.id })
      .from(locations)
      .where(
        and(
          eq(locations.id, locationId),
          eq(locations.siteId, siteId),
          inArray(locations.locationRole, [LocationRoleValues.STORAGE, LocationRoleValues.RESERVED_STORAGE]),
        ),
      )
      .limit(1);
    return Boolean(row);
  }

  // Returns a site's rules, if its purchasing org has set any
  findBySite(siteId: string): Promise<SitePurchasingSettings | undefined> {
    return this.model.findFirst({ where: { siteId } });
  }

  // Returns the rules of every one of the given sites its purchasing org has set any for, with the quarantine
  // location's name
  findBySitesWithNames(siteIds: string[]): Promise<SitePurchasingSettingsRow[]> {
    return this.findAllWithSelect<SitePurchasingSettingsRow>({
      select: { ...getColumns(sitePurchasingSettings), quarantineLocationName: locations.name },
      joins: [{ table: locations, on: eq(locations.id, sitePurchasingSettings.quarantineLocationId) }],
      where: inArray(sitePurchasingSettings.siteId, siteIds),
    });
  }
}
