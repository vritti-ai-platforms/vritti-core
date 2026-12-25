import { ApiProperty } from '@nestjs/swagger';

export class AssignedSalesOrgResponseDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;
  @ApiProperty({ example: 'Sanjeevani Online' })
  name: string;
  @ApiProperty({ example: 'sanjeevani-online' })
  code: string;
  @ApiProperty({ example: 'uuid-here', description: 'The legal entity the sales organization belongs to' })
  legalEntityId: string;
}
