import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetPricingActiveDto {
  @ApiProperty({ description: 'Whether it can be used' })
  @IsBoolean()
  isActive: boolean;
}
