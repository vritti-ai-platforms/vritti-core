import { UserDomainService } from '@domain/user/services/user.service';
import { Injectable } from '@nestjs/common';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { UserActivityGatewayService } from '@/modules/commerce-gateway/domain/activities/services/user-activity-gateway.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly userService: UserDomainService,
    private readonly userActivity: UserActivityGatewayService,
  ) {}

  // Deletes a portal user who has done nothing recorded; one with activity stays, so the history keeps who did it, and is
  // suspended instead
  async deleteFromCloud(orgId: string, id: string): Promise<SuccessResponseDto> {
    if (await this.userActivity.hasActivity(id)) {
      throw new ConflictException({
        label: 'Has Activity',
        detail:
          "This user has recorded activity, so they can't be deleted. Suspend them instead to block their sign-in.",
      });
    }
    return this.userService.deleteFromCloud(orgId, id);
  }
}
