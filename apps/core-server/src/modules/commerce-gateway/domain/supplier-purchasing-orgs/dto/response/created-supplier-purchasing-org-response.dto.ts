import { ApiProperty } from '@nestjs/swagger';

export class CreatedSupplierPurchasingOrgResponseDto {
  @ApiProperty({ description: "The supplier's new purchasing organization record" })
  id: string;
}
