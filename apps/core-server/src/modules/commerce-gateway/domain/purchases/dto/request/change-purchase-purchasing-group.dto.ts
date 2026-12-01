import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class ChangePurchasePurchasingGroupDto {
  @ApiProperty({
    description: "The caller's purchasing group (desk) that handles the purchase; null for none",
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId: string | null;
}
