import { Injectable } from '@nestjs/common';
import type {
  CommerceActivityEntryOf,
  CommerceActivitySubject,
  CommerceActivitySubjectType,
} from '@vritti/commerce-activities';
import type { ActivityActor } from '@vritti/platform/activity';
import { ActivityLogService } from '@vritti/platform/activity/server';

export interface CommerceActivityToRecord<TType extends CommerceActivitySubjectType> {
  subject: CommerceActivitySubject<TType>;
  entry: CommerceActivityEntryOf<TType>;
  actor?: ActivityActor;
}

@Injectable()
export class ActivitiesDomainService {
  constructor(private readonly activityLog: ActivityLogService) {}

  // Records what was done to a record, by the request's user unless an actor is named, in the caller's transaction
  record<TType extends CommerceActivitySubjectType>(
    subject: CommerceActivitySubject<TType>,
    entry: CommerceActivityEntryOf<TType>,
    actor?: ActivityActor,
  ): Promise<void> {
    return this.activityLog.record(subject, entry, actor);
  }

  // Records what was done to several records of one type in one statement, in the caller's transaction
  recordMany<TType extends CommerceActivitySubjectType>(activities: CommerceActivityToRecord<TType>[]): Promise<void> {
    return this.activityLog.recordMany(activities);
  }
}
