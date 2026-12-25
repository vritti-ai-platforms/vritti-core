import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetActiveInternalDto {
  @ApiProperty({ description: "An inactive division or channel can't be picked for new sales areas", example: true })
  @IsBoolean()
  isActive: boolean;
}
