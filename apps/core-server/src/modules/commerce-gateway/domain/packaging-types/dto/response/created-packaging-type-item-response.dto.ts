import { ApiProperty } from '@nestjs/swagger';

export class CreatedPackagingTypeItemResponseDto {
  @ApiProperty({ description: "The packaging type's new item row" })
  id: string;
}
