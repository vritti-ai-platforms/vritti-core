import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { IsLeSite } from '@/security/validators/is-le-site.validator';
import { CreateDirectReceiptDto } from './create-direct-receipt.dto';

export class LeCreateDirectReceiptDto extends CreateDirectReceiptDto {
  @ApiProperty({ description: "The legal entity's site the goods are received at" })
  @IsUUID('7')
  @IsLeSite()
  siteId: string;
}
