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
export class PoActivitiesController {
  private readonly logger = new Logger(PoActivitiesController.name);

  constructor(private readonly activityLog: ActivityLogService) {}

  // Returns the newest activities of a record this workspace reads, before the saved jump point
  @MessagePattern({ cmd: 'po.activities.findPage' })
  findPage(@Payload() query: ActivityPageQueryDto): Promise<ActivityPageResult> {
    this.logger.log(`po.activities.findPage — ${query.subjectType}: ${query.subjectId}`);
    return this.activityLog.findPage(query);
  }

  // Returns a record's calendar: its first and last activity and its activities counted by the hour or the day
  @MessagePattern({ cmd: 'po.activities.findCalendar' })
  findCalendar(@Payload() query: ActivityCalendarQueryDto): Promise<ActivityCalendar> {
    this.logger.log(`po.activities.findCalendar — ${query.subjectType}: ${query.subjectId}`);
    return this.activityLog.findCalendar(query);
  }

  // Returns the newest activities anyone did in a feature's records this workspace reads, before the saved jump point
  @MessagePattern({ cmd: 'po.activities.findFeaturePage' })
  findFeaturePage(@Payload() query: FeatureActivityPageQueryDto): Promise<ActivityPageResult> {
    this.logger.log(`po.activities.findFeaturePage — feature: ${query.feature}`);
    return this.activityLog.findFeaturePage(query);
  }

  // Returns a feature's calendar: its first and last activity and its activities counted by the hour or the day
  @MessagePattern({ cmd: 'po.activities.findFeatureCalendar' })
  findFeatureCalendar(@Payload() query: FeatureActivityCalendarQueryDto): Promise<ActivityCalendar> {
    this.logger.log(`po.activities.findFeatureCalendar — feature: ${query.feature}`);
    return this.activityLog.findFeatureCalendar(query);
  }
}
