import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BankAccountResponseDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;

  @ApiProperty({ example: 'uuid-here' })
  legalEntityId: string;

  @ApiProperty({ example: 'Acme Retail Pvt Ltd' })
  accountHolderName: string;

  @ApiProperty({ example: '123456789012' })
  accountNumber: string;

  @ApiPropertyOptional({
    description: 'IFSC of the branch; empty for an account added on the legal entity profile without one',
    example: 'HDFC0001234',
    nullable: true,
  })
  ifscCode: string | null;

  @ApiProperty({ example: 'HDFC Bank' })
  bankName: string;

  @ApiPropertyOptional({ example: 'MG Road, Bengaluru', nullable: true })
  branchName: string | null;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2024-01-15T10:30:00Z' })
  updatedAt: string;
}
