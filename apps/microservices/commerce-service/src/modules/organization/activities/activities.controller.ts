import { UserActivityQueryDto } from '@domain/activities/dto/request/user-activity-query.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import {
  type ActivityCalendar,
  ActivityCalendarQueryDto,
  ActivityLogService,
  ActivityPageQueryDto,
  type ActivityPageResult,
  FeatureActivityCalendarQueryDto,
  FeatureActivityPageQueryDto,
} from '@vritti/platform/activity/server';

@Controller()
export class OrgActivitiesController {
  private readonly logger = new Logger(OrgActivitiesController.name);

  constructor(private readonly activityLog: ActivityLogService) {}

  // Tells whether a user did anything recorded in the organization's activity log
  @MessagePattern({ cmd: 'org.activities.findUserActivity' })
  async findUserActivity(@Payload() query: UserActivityQueryDto): Promise<{ hasActivity: boolean }> {
    this.logger.log(`org.activities.findUserActivity — user: ${query.userId}`);
    return { hasActivity: await this.activityLog.hasActor(query.userId) };
  }

  // Returns the newest activities of a record this workspace reads, before the saved jump point
  @MessagePattern({ cmd: 'org.activities.findPage' })
  findPage(@Payload() query: ActivityPageQueryDto): Promise<ActivityPageResult> {
    this.logger.log(`org.activities.findPage — ${query.subjectType}: ${query.subjectId}`);
    return this.activityLog.findPage(query);
  }

  // Returns a record's calendar: its first and last activity and its activities counted by the hour or the day
  @MessagePattern({ cmd: 'org.activities.findCalendar' })
  findCalendar(@Payload() query: ActivityCalendarQueryDto): Promise<ActivityCalendar> {
    this.logger.log(`org.activities.findCalendar — ${query.subjectType}: ${query.subjectId}`);
    return this.activityLog.findCalendar(query);
  }

  // Returns the newest activities anyone did in a feature's records this workspace reads, before the saved jump point
  @MessagePattern({ cmd: 'org.activities.findFeaturePage' })
  findFeaturePage(@Payload() query: FeatureActivityPageQueryDto): Promise<ActivityPageResult> {
    this.logger.log(`org.activities.findFeaturePage — feature: ${query.feature}`);
    return this.activityLog.findFeaturePage(query);
  }

  // Returns a feature's calendar: its first and last activity and its activities counted by the hour or the day
  @MessagePattern({ cmd: 'org.activities.findFeatureCalendar' })
  findFeatureCalendar(@Payload() query: FeatureActivityCalendarQueryDto): Promise<ActivityCalendar> {
    this.logger.log(`org.activities.findFeatureCalendar — feature: ${query.feature}`);
    return this.activityLog.findFeatureCalendar(query);
  }
}
