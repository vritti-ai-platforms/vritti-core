import { ApiProperty } from '@nestjs/swagger';

export class UomMeasureResponseDto {
  @ApiProperty({
    description: "What requests name the measure by: a standard measure's code, or an own measure's id",
    example: 'WEIGHT',
  })
  key: string;

  @ApiProperty({
    description: 'Its id; null for a standard measure none of whose units are turned on',
    type: String,
    nullable: true,
  })
  id: string | null;

  @ApiProperty({ description: 'Its code in the standard list; null for an own measure', type: String, nullable: true })
  standardCode: string | null;

  @ApiProperty({ example: 'Weight' })
  name: string;

  @ApiProperty({
    description: 'The unit every other one is sized in; null for an own measure with no units yet',
    type: String,
    nullable: true,
    example: 'kg',
  })
  mainUnitSymbol: string | null;

  @ApiProperty({ description: 'How many of its units the organization has' })
  unitsOn: number;

  @ApiProperty({ description: 'Whether it can be deleted: only an own measure with no units nothing uses' })
  canDelete: boolean;
}
