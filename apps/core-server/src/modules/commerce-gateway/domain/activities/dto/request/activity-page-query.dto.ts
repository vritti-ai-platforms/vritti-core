import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsUUID, Max, Min, ValidateIf } from 'class-validator';

export class ActivityPageQueryDto {
  @ApiPropertyOptional({
    description:
      'The oldest activity the feed already shows; the page then holds the next older ones. Sent with limit; without both, the first page loads the newest 50 before the saved jump point (or now)',
  })
  @ValidateIf((query: ActivityPageQueryDto) => query.limit !== undefined)
  @IsUUID()
  lastId?: string;

  @ApiPropertyOptional({ description: 'How many older activities to load after lastId', minimum: 1, maximum: 100 })
  @ValidateIf((query: ActivityPageQueryDto) => query.lastId !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
