import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { eq } from '@vritti/api-sdk/drizzle-orm';
import {
  type LegalEntityValuationSettings,
  legalEntityValuationSettings,
  type NewLegalEntityValuationSettings,
} from '@/db/schema';

@Injectable()
export class ValuationSettingsDomainRepository extends PrimaryBaseRepository<typeof legalEntityValuationSettings> {
  constructor(database: PrimaryDatabaseService) {
    super(database, legalEntityValuationSettings);
  }

  // The settings a legal entity has saved, when it has saved any
  async findByLegalEntity(legalEntityId: string): Promise<LegalEntityValuationSettings | undefined> {
    const [row] = await this.db
      .select()
      .from(legalEntityValuationSettings)
      .where(eq(legalEntityValuationSettings.legalEntityId, legalEntityId));
    return row;
  }

  // Saves a legal entity's settings over the ones it had
  async save(
    settings: Pick<
      NewLegalEntityValuationSettings,
      'legalEntityId' | 'defaultPriceControl' | 'reportsFifo' | 'updatedBy'
    >,
  ): Promise<void> {
    const { legalEntityId, ...values } = settings;
    await this.db
      .insert(legalEntityValuationSettings)
      .values(settings)
      .onConflictDoUpdate({ target: legalEntityValuationSettings.legalEntityId, set: values });
  }
}
