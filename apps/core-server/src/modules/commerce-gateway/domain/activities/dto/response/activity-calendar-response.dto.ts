import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ACTIVITY_CALENDAR_VIEWS, type ActivityCalendarView } from '@vritti/platform/activity';

export class ActivityCalendarSlotResponseDto {
  @ApiProperty({
    description: "The hour or day as the time zone's clock reads it: '2026-12-18' for a day, '2026-12-18T14' for 14:00",
    example: '2026-12-18',
  })
  period: string;

  @ApiProperty({ description: 'How many activities fell in it', example: 4 })
  count: number;
}

export class ActivityCalendarResponseDto {
  @ApiProperty({
    description:
      'How the history is counted, from the days its first and last activity fall on: HOURS under 3 days, DAYS up to 40, YEAR (one year of days at a time) beyond; NONE without activity',
    enum: ACTIVITY_CALENDAR_VIEWS,
  })
  view: ActivityCalendarView;

  @ApiPropertyOptional({ description: 'When the first activity happened (ISO 8601); absent for NONE' })
  first?: string;

  @ApiPropertyOptional({ description: 'When the last activity happened (ISO 8601); absent for NONE' })
  last?: string;

  @ApiPropertyOptional({ description: 'The year the slots cover; only for YEAR', example: 2026 })
  year?: number;

  @ApiPropertyOptional({
    description: 'The hours or days holding any activity, oldest first; absent for NONE',
    type: [ActivityCalendarSlotResponseDto],
  })
  slots?: ActivityCalendarSlotResponseDto[];
}
