import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetSupplierLegalEntityActiveDto {
  @ApiProperty({ description: 'Whether the supplier is active in this legal entity' })
  @IsBoolean()
  isActive: boolean;
}
