export class LogisticsProviderAccountVerificationDto {
  verifiedAt: string;
}

export class LogisticsProviderAccountVerificationResponseDto {
  success: boolean;
  message: string;
  data: LogisticsProviderAccountVerificationDto;
}
