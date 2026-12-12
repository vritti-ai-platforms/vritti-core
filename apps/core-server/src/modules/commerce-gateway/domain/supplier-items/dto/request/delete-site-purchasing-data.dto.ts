import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class DeleteSitePurchasingDataDto {
  @ApiProperty({ description: 'The purchasing organization whose site values to remove' })
  @IsUUID('7')
  purchasingOrganizationId: string;
}
