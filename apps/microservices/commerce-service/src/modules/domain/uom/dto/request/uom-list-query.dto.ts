import { IsOptional, IsString, MaxLength } from 'class-validator';

// The measure whose units are listed, by its key; none lists the packing units
export class UomListQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  measure?: string;
}
