import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsTimeZone, Max, Min } from 'class-validator';

export class ActivityCalendarQueryDto {
  @ApiProperty({
    description: 'IANA time zone whose clock splits the hours and days (the workspace time zone the app shows)',
    example: 'Asia/Kolkata',
  })
  @IsTimeZone()
  timeZone: string;

  @ApiPropertyOptional({
    description:
      'Year a history longer than 40 days shows; the last activity’s year when not sent or the history has no such year',
    example: 2026,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1970)
  @Max(9999)
  year?: number;
}
