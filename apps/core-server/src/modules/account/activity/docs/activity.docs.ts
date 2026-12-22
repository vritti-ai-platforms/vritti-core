import { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';

export function ApiFindCommerceActivity() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get my commerce activity',
      description:
        "Returns the newest commerce activities the signed-in user did in the records the workspace reads, as their saved context asks (context state, slug commerce-user-activity): the newest 50 before the point the feed jumped to (a createdAt lt condition; none means now), or with lastId and limit the next older ones. The features come from a feature isAnyOf condition. Each activity names its record as it was then, so a deleted record's activity still reads.",
    }),
    ApiResponse({ status: 200, description: 'Activity retrieved.', type: ActivityPageResponseDto }),
    ApiResponse({ status: 401, description: 'Unauthorized - Invalid or missing authentication' }),
  );
}

export function ApiFindCommerceActivityCalendar() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get my commerce activity calendar',
      description:
        'Returns the first and last activity in the saved filters and the activities counted on the clock of the time zone asked for: by the hour when the history spans under 3 days (HOURS), by the day up to 40 days (DAYS), otherwise by the day over one year (YEAR: the year asked for, else the last activity’s). Only hours or days holding activity are listed; view is NONE while there is none.',
    }),
    ApiResponse({ status: 200, description: 'Calendar retrieved.', type: ActivityCalendarResponseDto }),
    ApiResponse({ status: 401, description: 'Unauthorized - Invalid or missing authentication' }),
  );
}
