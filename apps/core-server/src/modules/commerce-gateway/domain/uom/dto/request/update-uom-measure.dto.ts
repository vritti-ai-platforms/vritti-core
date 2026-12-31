import { PickType } from '@nestjs/swagger';
import { CreateUomMeasureDto } from './create-uom-measure.dto';

export class UpdateUomMeasureDto extends PickType(CreateUomMeasureDto, ['name'] as const) {}
