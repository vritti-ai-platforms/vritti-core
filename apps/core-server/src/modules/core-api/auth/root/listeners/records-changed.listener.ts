import { Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import { BroadcastService } from '@vritti/api-sdk/jetstream';
import {
  COMMERCE_ACTIVITY_FEATURE_OF_SUBJECT,
  COMMERCE_ACTIVITY_VIEW_OF_SUBJECT,
  isCommerceActivitySubjectType,
} from '@vritti/commerce-activities';
import {
  type ChangedRecord,
  RECORDS_CHANGED,
  type RecordsChanged,
  type RecordsChangedEvent,
} from '@vritti/platform/activity';
import { AuthStatusSseService } from '../services/auth-status-sse.service';
import { mayViewRecord } from '../services/record-access';

// Tells signed-in clients which records others changed, each only those it may view
@Injectable()
export class RecordsChangedListener implements OnApplicationBootstrap {
  constructor(
    private readonly broadcast: BroadcastService,
    private readonly sseService: AuthStatusSseService,
  ) {}

  onApplicationBootstrap(): void {
    this.broadcast.subscribe<RecordsChanged>(RECORDS_CHANGED, (change) => this.tell(change));
  }

  // Sends the change to the organization's connections, except the session that made it
  private tell({ service, organizationId, sessionId, records }: RecordsChanged): void {
    for (const connection of this.sseService.connectionsOf(organizationId)) {
      if (connection.sessionId === sessionId) continue;
      const visible = records.filter((record) => {
        const permission = viewPermissionOf(service, record);
        return permission !== undefined && mayViewRecord(connection.access, permission, record);
      });
      if (visible.length === 0) continue;
      const event: RecordsChangedEvent = { service, records: visible.map(({ type, id }) => ({ type, id })) };
      connection.subject.next({ type: RECORDS_CHANGED, data: JSON.stringify(event) });
    }
  }
}

// The permission that shows a service's record, as `feature.permission`; none for a record type it does not name
function viewPermissionOf(service: string, { type }: ChangedRecord): string | undefined {
  if (service !== 'commerce' || !isCommerceActivitySubjectType(type)) return undefined;
  return `${COMMERCE_ACTIVITY_FEATURE_OF_SUBJECT[type]}.${COMMERCE_ACTIVITY_VIEW_OF_SUBJECT[type]}`;
}
