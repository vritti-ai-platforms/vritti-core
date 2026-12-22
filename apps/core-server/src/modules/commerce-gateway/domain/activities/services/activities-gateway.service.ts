import { AppDomainService } from '@domain/app/services/app.service';
import { UserDomainService } from '@domain/user/services/user.service';
import { Injectable, Logger } from '@nestjs/common';
import { ContextStateService } from '@vritti/api-sdk/context-state';
import { NatsClientService } from '@vritti/api-sdk/nats';
import {
  type CommerceActivityFeature,
  type CommerceActivityScope,
  type CommerceActivitySubject,
  featureActivitySlug,
  USER_ACTIVITY_SLUG,
} from '@vritti/commerce-activities';
import { activityActorIds, activitySlug, withActorNames } from '@vritti/platform/activity';
import {
  ACTIVITY_PAGE_SIZE,
  type ActivityFeedContinuation,
  activityFeedQuery,
  type RecordedActivityActor,
} from '@vritti/platform/activity/server';
import type { ActivityCalendarQueryDto } from '../dto/request/activity-calendar-query.dto';
import type { ActivityPageQueryDto } from '../dto/request/activity-page-query.dto';
import type { ActivityCalendarResponseDto } from '../dto/response/activity-calendar-response.dto';
import type { ActivityPageResponseDto } from '../dto/response/activity-response.dto';

type UnnamedActivityPage = Omit<ActivityPageResponseDto, 'activities'> & {
  activities: (Omit<ActivityPageResponseDto['activities'][number], 'actor'> & { actor: RecordedActivityActor })[];
};

@Injectable()
export class ActivitiesGatewayService {
  private readonly logger = new Logger(ActivitiesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly contextStateService: ContextStateService,
    private readonly userService: UserDomainService,
    private readonly appService: AppDomainService,
  ) {}

  // Returns a record's newest activities before the saved jump point, each naming who did it
  async findPage(
    scope: CommerceActivityScope,
    orgId: string,
    userId: string,
    subject: CommerceActivitySubject,
    query: ActivityPageQueryDto,
  ): Promise<ActivityPageResponseDto> {
    this.logger.log(`${scope}.activities.findPage — ${subject.type}: ${subject.id}`);
    const conditions = await this.contextStateService.getContextState(
      userId,
      activitySlug(`commerce-${scope}`, subject),
    );
    const page = await this.nats.send<UnnamedActivityPage>(
      'commerce',
      `${scope}.activities.findPage`,
      activityFeedQuery(subject, conditions, ActivitiesGatewayService.continuationOf(query)),
    );
    return { ...page, activities: await this.named(orgId, page.activities) };
  }

  // Returns the newest activities anyone did in a feature's records before the saved jump point, each naming who did it
  async findFeaturePage(
    scope: CommerceActivityScope,
    orgId: string,
    userId: string,
    feature: CommerceActivityFeature,
    query: ActivityPageQueryDto,
  ): Promise<ActivityPageResponseDto> {
    this.logger.log(`${scope}.activities.findFeaturePage — feature: ${feature}`);
    const conditions = await this.contextStateService.getContextState(userId, featureActivitySlug(scope, feature));
    const page = await this.nats.send<UnnamedActivityPage>('commerce', `${scope}.activities.findFeaturePage`, {
      feature,
      conditions,
      ...ActivitiesGatewayService.pageOf(query),
    });
    return { ...page, activities: await this.named(orgId, page.activities) };
  }

  // Returns a feature's calendar in the user's saved context and the asked time zone
  async findFeatureCalendar(
    scope: CommerceActivityScope,
    userId: string,
    feature: CommerceActivityFeature,
    query: ActivityCalendarQueryDto,
  ): Promise<ActivityCalendarResponseDto> {
    this.logger.log(`${scope}.activities.findFeatureCalendar — feature: ${feature}`);
    const conditions = await this.contextStateService.getContextState(userId, featureActivitySlug(scope, feature));
    return this.nats.send('commerce', `${scope}.activities.findFeatureCalendar`, {
      feature,
      conditions,
      ...ActivitiesGatewayService.calendarOf(query),
    });
  }

  // Returns the newest activities the signed-in user did before the saved jump point, in their saved features
  async findUserPage(orgId: string, userId: string, query: ActivityPageQueryDto): Promise<ActivityPageResponseDto> {
    this.logger.log(`user.activities.findPage — user: ${userId}`);
    const conditions = await this.contextStateService.getContextState(userId, USER_ACTIVITY_SLUG);
    const page = await this.nats.send<UnnamedActivityPage>('commerce', 'user.activities.findPage', {
      actorId: userId,
      conditions,
      ...ActivitiesGatewayService.pageOf(query),
    });
    return { ...page, activities: await this.named(orgId, page.activities) };
  }

  // Returns the signed-in user's calendar in their saved features, counted by the hour or the day in the asked time zone
  async findUserCalendar(userId: string, query: ActivityCalendarQueryDto): Promise<ActivityCalendarResponseDto> {
    this.logger.log(`user.activities.findCalendar — user: ${userId}`);
    const conditions = await this.contextStateService.getContextState(userId, USER_ACTIVITY_SLUG);
    return this.nats.send('commerce', 'user.activities.findCalendar', {
      actorId: userId,
      conditions,
      ...ActivitiesGatewayService.calendarOf(query),
    });
  }

  // Returns a record's calendar in the user's saved context and the asked time zone
  async findCalendar(
    scope: CommerceActivityScope,
    userId: string,
    subject: CommerceActivitySubject,
    query: ActivityCalendarQueryDto,
  ): Promise<ActivityCalendarResponseDto> {
    this.logger.log(`${scope}.activities.findCalendar — ${subject.type}: ${subject.id}`);
    const conditions = await this.contextStateService.getContextState(
      userId,
      activitySlug(`commerce-${scope}`, subject),
    );
    return this.nats.send('commerce', `${scope}.activities.findCalendar`, {
      subjectType: subject.type,
      subjectId: subject.id,
      conditions,
      ...ActivitiesGatewayService.calendarOf(query),
    });
  }

  // Names who did each activity from one batched lookup of the users and one of the apps
  private async named(orgId: string, activities: UnnamedActivityPage['activities']) {
    const { userIds, appIds } = activityActorIds(activities);
    const [users, apps] = await Promise.all([
      userIds.length > 0 ? this.userService.findNamesByIds(orgId, userIds) : new Map<string, string>(),
      appIds.length > 0 ? this.appService.findNamesByIds(orgId, appIds) : new Map<string, string>(),
    ]);
    return withActorNames(activities, { users, apps });
  }

  // Returns where the next page starts when the feed asks for one: after the oldest activity it shows
  private static continuationOf(query: ActivityPageQueryDto): ActivityFeedContinuation | undefined {
    return query.lastId !== undefined && query.limit !== undefined
      ? { lastId: query.lastId, limit: query.limit }
      : undefined;
  }

  // Returns the page to load: the next one after the feed's last activity, or the first
  private static pageOf(query: ActivityPageQueryDto): { limit: number; lastId?: string } {
    const continuation = ActivitiesGatewayService.continuationOf(query);
    return continuation === undefined ? { limit: ACTIVITY_PAGE_SIZE } : continuation;
  }

  // Returns the time zone the calendar counts in and the year it asked for, if any
  private static calendarOf(query: ActivityCalendarQueryDto): { timeZone: string; year?: number } {
    return query.year === undefined ? { timeZone: query.timeZone } : { timeZone: query.timeZone, year: query.year };
  }
}
