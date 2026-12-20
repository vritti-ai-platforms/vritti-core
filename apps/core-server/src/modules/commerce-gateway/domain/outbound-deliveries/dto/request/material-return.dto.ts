import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUUID, ValidateIf } from 'class-validator';

export class MaterialReturnDto {
  @ApiProperty({ description: 'The package material being returned' })
  @IsUUID('7')
  @IsNotEmpty()
  materialId: string;

  @ApiProperty({
    description:
      'Storage location at the outbound delivery’s site the material goes back to; null writes it off as wasted',
    type: String,
    nullable: true,
  })
  @ValidateIf((_, value) => value !== null)
  @IsUUID('7')
  restockLocationId: string | null;
}
