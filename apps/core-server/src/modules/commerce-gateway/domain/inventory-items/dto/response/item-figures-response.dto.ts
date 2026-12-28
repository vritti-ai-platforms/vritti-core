import { ApiProperty } from '@nestjs/swagger';

export class ItemFigureResponseDto {
  @ApiProperty() value: number;

  @ApiProperty({
    description: 'The unit it was entered in; null for the small unit (g, ml)',
    type: String,
    nullable: true,
  })
  uomId: string | null;

  @ApiProperty({ example: 'kg' }) symbol: string;
}

export class ItemSizeResponseDto {
  @ApiProperty({ type: Number, nullable: true }) length: number | null;
  @ApiProperty({ type: Number, nullable: true }) width: number | null;
  @ApiProperty({ type: Number, nullable: true }) height: number | null;

  @ApiProperty({ description: 'The unit it was entered in; null for millimetres', type: String, nullable: true })
  uomId: string | null;

  @ApiProperty({ example: 'cm' }) symbol: string;
}

export class PackFiguresResponseDto {
  @ApiProperty({ type: ItemFigureResponseDto, nullable: true }) weight: ItemFigureResponseDto | null;
  @ApiProperty({ type: ItemFigureResponseDto, nullable: true }) volume: ItemFigureResponseDto | null;
  @ApiProperty({ type: ItemSizeResponseDto, nullable: true }) size: ItemSizeResponseDto | null;
}

export class ItemFiguresResponseDto extends PackFiguresResponseDto {
  @ApiProperty({ type: ItemFigureResponseDto, nullable: true }) netWeight: ItemFigureResponseDto | null;
}
