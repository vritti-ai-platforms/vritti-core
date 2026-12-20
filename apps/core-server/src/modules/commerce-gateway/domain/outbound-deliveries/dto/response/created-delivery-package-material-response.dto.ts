import { ApiProperty } from '@nestjs/swagger';

export class CreatedDeliveryPackageMaterialResponseDto {
  @ApiProperty({ description: "The package's material row" })
  id: string;
}
