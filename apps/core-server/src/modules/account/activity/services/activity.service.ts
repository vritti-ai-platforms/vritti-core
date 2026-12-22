import { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { ActivitiesGatewayService } from '@commerce/activities/services/activities-gateway.service';
import { Injectable } from '@nestjs/common';

@Injectable()
export class ActivityService {
  constructor(private readonly activitiesGatewayService: ActivitiesGatewayService) {}

  // Returns a page of the commerce activities the signed-in user did, as their saved context asks
  findCommercePage(orgId: string, userId: string, query: ActivityPageQueryDto): Promise<ActivityPageResponseDto> {
    return this.activitiesGatewayService.findUserPage(orgId, userId, query);
  }

  // Returns the signed-in user's commerce activity calendar
  findCommerceCalendar(userId: string, query: ActivityCalendarQueryDto): Promise<ActivityCalendarResponseDto> {
    return this.activitiesGatewayService.findUserCalendar(userId, query);
  }
}
