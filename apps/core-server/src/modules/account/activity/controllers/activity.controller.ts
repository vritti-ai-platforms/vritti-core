import { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { Controller, Get, Logger, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import { SessionTypeValues } from '@/db/schema';
import { OrgId } from '@/security/decorators';
import { ApiFindCommerceActivity, ApiFindCommerceActivityCalendar } from '../docs/activity.docs';
import { ActivityService } from '../services/activity.service';

@ApiTags('Account - Activity')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@Controller('activities')
export class ActivityController {
  private readonly logger = new Logger(ActivityController.name);

  constructor(private readonly activityService: ActivityService) {}

  // Returns a page of the commerce activities the signed-in user did
  @Get('commerce')
  @ApiFindCommerceActivity()
  findCommercePage(
    @Query() query: ActivityPageQueryDto,
    @OrgId() orgId: string,
    @UserId() userId: string,
  ): Promise<ActivityPageResponseDto> {
    this.logger.log(`GET /account/activities/commerce - userId: ${userId}`);
    return this.activityService.findCommercePage(orgId, userId, query);
  }

  // Returns the signed-in user's commerce activity calendar
  @Get('commerce/calendar')
  @ApiFindCommerceActivityCalendar()
  findCommerceCalendar(
    @Query() query: ActivityCalendarQueryDto,
    @UserId() userId: string,
  ): Promise<ActivityCalendarResponseDto> {
    this.logger.log(`GET /account/activities/commerce/calendar - userId: ${userId}`);
    return this.activityService.findCommerceCalendar(userId, query);
  }
}
