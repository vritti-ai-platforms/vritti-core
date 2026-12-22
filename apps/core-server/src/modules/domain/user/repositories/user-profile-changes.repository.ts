import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { desc, eq } from '@vritti/api-sdk/drizzle-orm';
import { type NewUserProfileChange, type UserProfileChange, userProfileChanges } from '@/db/schema';

@Injectable()
export class UserProfileChangesDomainRepository extends PrimaryBaseRepository<typeof userProfileChanges> {
  constructor(database: PrimaryDatabaseService) {
    super(database, userProfileChanges);
  }

  // Records a change to a user's name or email
  async insert(row: NewUserProfileChange): Promise<void> {
    await this.db.insert(userProfileChanges).values(row);
  }

  // Returns every recorded change to a user's name and email, the newest first
  findByUser(userId: string): Promise<UserProfileChange[]> {
    return this.db
      .select()
      .from(userProfileChanges)
      .where(eq(userProfileChanges.userId, userId))
      .orderBy(desc(userProfileChanges.id));
  }
}
