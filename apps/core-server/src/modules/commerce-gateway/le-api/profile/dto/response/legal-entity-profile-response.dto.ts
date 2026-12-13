import { CompanyResponseDto } from '@commerce/parties/dto/response/company-response.dto';
import { ApiProperty } from '@nestjs/swagger';

export class LegalEntityProfileResponseDto extends CompanyResponseDto {
  @ApiProperty({ description: 'The legal entity this profile is' })
  legalEntityId: string;

  @ApiProperty({ description: "The legal entity's name, kept in the organization structure", example: 'Acme Retail' })
  name: string;

  @ApiProperty({ description: "The legal entity's code", example: 'acme-retail' })
  code: string;

  @ApiProperty({ description: "The legal entity's base currency", example: 'INR' })
  currencyCode: string;
}
