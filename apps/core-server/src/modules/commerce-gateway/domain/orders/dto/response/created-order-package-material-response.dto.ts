import { ApiProperty } from '@nestjs/swagger';

export class CreatedOrderPackageMaterialResponseDto {
  @ApiProperty({ description: "The package's material row" })
  id: string;
}
