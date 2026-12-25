import { ApiProperty } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsUUID } from 'class-validator';

export class SetSalesOrganizationDivisionsInternalDto {
  @ApiProperty({ description: 'The divisions the sales organization sells', type: [String] })
  @IsArray()
  @ArrayUnique()
  @IsUUID('7', { each: true })
  divisionIds: string[];
}
