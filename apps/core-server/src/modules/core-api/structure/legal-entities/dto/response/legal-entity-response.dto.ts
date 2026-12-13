import { LegalEntityDto } from '@domain/legal-entity/dto/entity/legal-entity.dto';
import { ApiProperty } from '@nestjs/swagger';

export class LegalEntityResponseDto extends LegalEntityDto {
  @ApiProperty({
    description: "Registered legal name, kept on the legal entity's commerce party",
    example: 'Acme Pharma Private Limited',
  })
  legalName: string;
}
