import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class DirectReceiptOpenLinesQueryDto {
  @ApiProperty({ description: "A purchasing organization serving the site whose purchases' allocations to list" })
  @IsUUID('7')
  purchasingOrganizationId: string;

  @ApiProperty({ description: 'Supplier whose released allocations a direct receipt may still receive' })
  @IsUUID('7')
  supplierId: string;
}
