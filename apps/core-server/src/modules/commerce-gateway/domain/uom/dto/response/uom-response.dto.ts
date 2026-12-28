import { ApiProperty } from '@nestjs/swagger';

export class OwnTwinResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  symbol: string;

  @ApiProperty({
    description:
      'Whether it is the same size: turning the standard unit on then takes it over, and is refused otherwise',
  })
  sameSize: boolean;
}

export class UomResponseDto {
  @ApiProperty({
    description: 'Its id; null for a unit of the standard list that is not turned on',
    type: String,
    nullable: true,
  })
  id: string | null;

  @ApiProperty({ description: 'Its code on electronic documents', type: String, nullable: true, example: 'KGM' })
  unCode: string | null;

  @ApiProperty({
    description: 'The id of its measure; null for a packing unit, or while it is not turned on',
    type: String,
    nullable: true,
  })
  measureId: string | null;

  @ApiProperty({ example: 'Kilogram' })
  name: string;

  @ApiProperty({ example: 'kg' })
  symbol: string;

  @ApiProperty({ description: 'Whether it is a unit of the standard list, not one of the organization’s own' })
  isStandard: boolean;

  @ApiProperty({ description: 'Whether the organization has it' })
  isOn: boolean;

  @ApiProperty({ description: 'Whether it is sized in no other unit' })
  isMain: boolean;

  @ApiProperty({ description: 'The unit it is sized in', type: String, nullable: true })
  baseUnitId: string | null;

  @ApiProperty({ description: 'The symbol of the unit it is sized in', type: String, nullable: true })
  baseSymbol: string | null;

  @ApiProperty({ description: 'uomQty of it are worth baseUomQty of the unit it is sized in: 1000 g = 1 kg is 1' })
  baseUomQty: number;

  @ApiProperty({ description: 'The other side of its size: 1000 g = 1 kg is 1000' })
  uomQty: number;

  @ApiProperty({
    description: 'What is added to a reading in it before its size applies (°F, K); null for any other unit',
    type: Number,
    nullable: true,
  })
  baseOffset: number | null;

  @ApiProperty({ description: 'How many decimals a quantity in it may have', minimum: 0, maximum: 3 })
  decimals: number;

  @ApiProperty({ description: 'Whether anything uses it, so it can not be turned off or deleted' })
  isUsed: boolean;

  @ApiProperty({
    description: "The organization's own unit that repeats this standard one, while it is not turned on",
    type: OwnTwinResponseDto,
    nullable: true,
  })
  ownTwin: OwnTwinResponseDto | null;
}
