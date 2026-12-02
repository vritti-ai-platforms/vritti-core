import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetSupplierLeEnrollmentActiveDto {
  @ApiProperty({ description: 'Whether the supplier is active in this legal entity' })
  @IsBoolean()
  isActive: boolean;
}
