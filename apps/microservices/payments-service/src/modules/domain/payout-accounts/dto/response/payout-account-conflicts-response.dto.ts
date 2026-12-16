export class PayoutAccountHolderDto {
  legalEntityId: string;
}

export class PayoutAccountConflictsResponseDto {
  gatewayCodeTaken: boolean;
  gatewayAccountHolder: PayoutAccountHolderDto | null;
}
