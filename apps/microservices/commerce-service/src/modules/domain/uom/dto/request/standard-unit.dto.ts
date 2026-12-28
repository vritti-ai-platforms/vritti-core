import { IsString, MaxLength } from 'class-validator';

export class StandardUnitDto {
  @IsString()
  @MaxLength(3)
  unCode: string;
}
