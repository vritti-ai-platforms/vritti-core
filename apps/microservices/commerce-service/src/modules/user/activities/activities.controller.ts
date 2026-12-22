import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import {
  type ActivityCalendar,
  ActivityLogService,
  type ActivityPageResult,
  UserActivityCalendarQueryDto,
  UserActivityPageQueryDto,
} from '@vritti/platform/activity/server';

@Controller()
export class UserActivitiesController {
  private readonly logger = new Logger(UserActivitiesController.name);

  constructor(private readonly activityLog: ActivityLogService) {}

  // Returns the newest activities a user did in the records this workspace reads, before the saved jump point
  @MessagePattern({ cmd: 'user.activities.findPage' })
  findPage(@Payload() query: UserActivityPageQueryDto): Promise<ActivityPageResult> {
    this.logger.log(`user.activities.findPage — user: ${query.actorId}`);
    return this.activityLog.findUserPage(query);
  }

  // Returns a user's calendar in the saved features: their first and last activity and their activities by the hour or day
  @MessagePattern({ cmd: 'user.activities.findCalendar' })
  findCalendar(@Payload() query: UserActivityCalendarQueryDto): Promise<ActivityCalendar> {
    this.logger.log(`user.activities.findCalendar — user: ${query.actorId}`);
    return this.activityLog.findUserCalendar(query);
  }
}
