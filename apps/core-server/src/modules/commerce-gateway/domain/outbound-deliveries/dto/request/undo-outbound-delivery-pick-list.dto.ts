import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsOptional, ValidateNested } from 'class-validator';
import { MaterialReturnDto } from './material-return.dto';

export class UndoOutboundDeliveryPickListDto {
  @ApiPropertyOptional({
    description:
      'Where each listed package material goes as the order’s packages are deleted; material not listed goes back to where it came from',
    type: [MaterialReturnDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MaterialReturnDto)
  materialReturns?: MaterialReturnDto[];
}
