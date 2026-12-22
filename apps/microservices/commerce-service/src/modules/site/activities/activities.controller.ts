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
export class SiteActivitiesController {
  private readonly logger = new Logger(SiteActivitiesController.name);

  constructor(private readonly activityLog: ActivityLogService) {}

  // Returns the newest activities of a record this workspace reads, before the saved jump point
  @MessagePattern({ cmd: 'site.activities.findPage' })
  findPage(@Payload() query: ActivityPageQueryDto): Promise<ActivityPageResult> {
    this.logger.log(`site.activities.findPage — ${query.subjectType}: ${query.subjectId}`);
    return this.activityLog.findPage(query);
  }

  // Returns a record's calendar: its first and last activity and its activities counted by the hour or the day
  @MessagePattern({ cmd: 'site.activities.findCalendar' })
  findCalendar(@Payload() query: ActivityCalendarQueryDto): Promise<ActivityCalendar> {
    this.logger.log(`site.activities.findCalendar — ${query.subjectType}: ${query.subjectId}`);
    return this.activityLog.findCalendar(query);
  }

  // Returns the newest activities anyone did in a feature's records this workspace reads, before the saved jump point
  @MessagePattern({ cmd: 'site.activities.findFeaturePage' })
  findFeaturePage(@Payload() query: FeatureActivityPageQueryDto): Promise<ActivityPageResult> {
    this.logger.log(`site.activities.findFeaturePage — feature: ${query.feature}`);
    return this.activityLog.findFeaturePage(query);
  }

  // Returns a feature's calendar: its first and last activity and its activities counted by the hour or the day
  @MessagePattern({ cmd: 'site.activities.findFeatureCalendar' })
  findFeatureCalendar(@Payload() query: FeatureActivityCalendarQueryDto): Promise<ActivityCalendar> {
    this.logger.log(`site.activities.findFeatureCalendar — feature: ${query.feature}`);
    return this.activityLog.findFeatureCalendar(query);
  }
}
