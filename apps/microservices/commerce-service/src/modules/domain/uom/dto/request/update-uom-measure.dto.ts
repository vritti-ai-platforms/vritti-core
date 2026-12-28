import { IsUUID } from 'class-validator';
import { CreateUomMeasureDto } from './create-uom-measure.dto';

export class UpdateUomMeasureDto extends CreateUomMeasureDto {
  @IsUUID('7')
  id: string;
}
