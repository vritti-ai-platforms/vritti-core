import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, ValidateNested } from 'class-validator';
import { NumberPropertyValueEntryDto } from './property-value-entries.dto';

export class SetPropertyAllowedNumbersDto {
  @ApiProperty({
    description:
      'Whether an offering may hold a number other than the ones listed. False needs at least one number listed.',
  })
  @IsBoolean()
  allowsOtherValues: boolean;

  @ApiProperty({
    description:
      'The whole list of numbers the property offers to pick from, each with its unit where the property measures in a unit group. An offering or variant keeps its own copy of the number it holds, so removing one here changes none of them.',
    type: [NumberPropertyValueEntryDto],
  })
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => NumberPropertyValueEntryDto)
  numbers: NumberPropertyValueEntryDto[];
}
