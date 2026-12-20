import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsUUID, ValidateIf } from 'class-validator';

export class RestockQueryDto {
  @ApiPropertyOptional({
    description: 'Storage location at the outbound delivery’s site the material goes back to. Send this or wasted=true',
    format: 'uuid',
  })
  @ValidateIf((query: RestockQueryDto) => query.wasted !== true)
  @IsUUID('7', { message: 'Choose the storage location the material goes back to, or send wasted=true.' })
  restockLocationId?: string;

  @ApiPropertyOptional({
    description: 'Writes the material off as wasted instead of restocking it. Send this or restockLocationId',
    type: Boolean,
  })
  @ValidateIf((query: RestockQueryDto) => query.restockLocationId !== undefined && query.wasted !== undefined)
  @Transform(({ obj, key }) => obj[key] === 'true' || obj[key] === true)
  @IsIn([false], { message: 'Send either restockLocationId or wasted=true, not both.' })
  wasted?: boolean;
}
