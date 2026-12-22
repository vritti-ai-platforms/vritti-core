import { Injectable, Logger } from '@nestjs/common';
import { NatsClientService } from '@vritti/api-sdk/nats';

@Injectable()
export class UserActivityGatewayService {
  private readonly logger = new Logger(UserActivityGatewayService.name);

  constructor(private readonly nats: NatsClientService) {}

  // Asks commerce whether a user did anything recorded in the organization's activity logs
  async hasActivity(userId: string): Promise<boolean> {
    this.logger.log(`org.activities.findUserActivity — user: ${userId}`);
    const { hasActivity } = await this.nats.send<{ hasActivity: boolean }>(
      'commerce',
      'org.activities.findUserActivity',
      {
        userId,
      },
    );
    return hasActivity;
  }
}
