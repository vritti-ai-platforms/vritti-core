import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetActiveInternalDto {
  @ApiProperty({ description: 'Whether the sales organization or sales area is in use', example: true })
  @IsBoolean()
  isActive: boolean;
}
