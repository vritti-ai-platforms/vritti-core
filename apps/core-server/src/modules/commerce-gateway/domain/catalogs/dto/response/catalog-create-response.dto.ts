import { ApiProperty } from '@nestjs/swagger';

export class CatalogCreateResponseDto {
  @ApiProperty() id: string;
}
