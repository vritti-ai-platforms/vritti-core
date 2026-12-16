export type DeliveryStatusValue = 'DELIVERABLE' | 'NOT_DELIVERABLE' | 'UNKNOWN';

export interface DeliveryCheckResponseDto {
  siteId: string;
  postalCode: string;
  status: DeliveryStatusValue;
  codAvailable: boolean;
}

export interface ProviderServiceabilityResponseDto {
  pickup: boolean | null;
  prepaid: boolean | null;
  cod: boolean | null;
}
