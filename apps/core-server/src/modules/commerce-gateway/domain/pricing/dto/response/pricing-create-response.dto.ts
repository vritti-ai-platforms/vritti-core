import { ApiProperty } from '@nestjs/swagger';

export class PricingCreateResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
}
