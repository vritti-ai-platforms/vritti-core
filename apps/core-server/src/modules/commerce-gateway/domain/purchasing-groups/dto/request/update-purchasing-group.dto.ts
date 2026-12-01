import { PartialType } from '@nestjs/swagger';
import { CreatePurchasingGroupDto } from './create-purchasing-group.dto';

export class UpdatePurchasingGroupDto extends PartialType(CreatePurchasingGroupDto) {}
