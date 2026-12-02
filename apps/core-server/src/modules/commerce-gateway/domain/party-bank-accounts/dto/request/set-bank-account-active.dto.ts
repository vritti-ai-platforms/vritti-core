import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetBankAccountActiveDto {
  @ApiProperty({ description: 'Active accounts can be picked as a pay-to account; the primary must stay active' })
  @IsBoolean()
  isActive: boolean;
}
