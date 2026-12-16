import { ApiProperty } from '@nestjs/swagger';

export class LogisticsProviderAccountVerificationDto {
  @ApiProperty({ description: 'When the credentials passed the provider check', example: '2024-01-15T10:30:00Z' })
  verifiedAt: string;
}

export class LogisticsProviderAccountVerificationResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ example: 'Main verified successfully.' })
  message: string;

  @ApiProperty({ type: LogisticsProviderAccountVerificationDto })
  data: LogisticsProviderAccountVerificationDto;
}
