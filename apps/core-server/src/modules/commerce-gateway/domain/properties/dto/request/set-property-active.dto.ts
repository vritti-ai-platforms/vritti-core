import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetPropertyActiveDto {
  @ApiProperty({ description: 'Whether the property is offered to categories and offerings', example: true })
  @IsBoolean()
  isActive: boolean;
}
