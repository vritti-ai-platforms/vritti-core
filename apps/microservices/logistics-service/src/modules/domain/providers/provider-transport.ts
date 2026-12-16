import type { ShipmentAddress, ShipmentItem, ShipmentPaymentMode, ShipmentStatus } from '@/db/schema';

export const ProviderCodeValues = {
  SHADOWFAX: 'shadowfax' as const,
  DELHIVERY: 'delhivery' as const,
};

// Which of a provider's systems an account belongs to; set on the organization's account in core
export const ProviderAccountModeValues = ['TEST', 'LIVE'] as const;
export type ProviderAccountMode = (typeof ProviderAccountModeValues)[number];

export const ShipmentPickupTypeValues = ['SELLER', 'WAREHOUSE'] as const;
export type ShipmentPickupType = (typeof ShipmentPickupTypeValues)[number];

export const ShipmentReturnTypeValues = ['SELLER', 'ORIGIN'] as const;
export type ShipmentReturnType = (typeof ShipmentReturnTypeValues)[number];

export interface ProviderDescriptor {
  code: string;
  credentialFields: string[];
}

// One logistics provider behind the service. It grows with the shipment flow — booking, cancelling, tracking,
// labels and webhooks join here once the generic flow is settled; today a provider can only prove an account works
export interface LogisticsProviderTransport {
  readonly code: string;
  readonly credentialFields: readonly string[];
  // Proves the credentials work on the given system; throws the provider's rejection as a problem
  verifyCredentials(credentials: Record<string, string>, mode: ProviderAccountMode): Promise<void>;
  // Makes the provider send an update to the account's registered webhook, by booking a dummy shipment on its test
  // system and cancelling it at once. Answers the provider's reference for that shipment
  sendWebhookTest(credentials: Record<string, string>, mode: ProviderAccountMode): Promise<WebhookTestResult>;
  // Reads the updates a webhook delivery carries. A body the provider's format does not explain yields none, and
  // never throws: the delivery is still kept as received
  parseWebhook(rawBody: string, headers: Record<string, string>): ProviderShipmentUpdate[];
  // Books one parcel. A refusal is thrown as the provider's problem, and nothing is booked
  bookShipment(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    shipment: ProviderBookingInput,
  ): Promise<ProviderBooking>;
  // Cancels a parcel the provider has not picked up yet
  cancelShipment(credentials: Record<string, string>, mode: ProviderAccountMode, awbNumber: string): Promise<void>;
  // Asks what carrying a parcel between two postal codes would cost. Books nothing
  estimateCharge(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    parcel: ProviderEstimateInput,
  ): Promise<ProviderEstimate>;
  // Asks whether the provider collects from one postal code and delivers to another, prepaid and cash on delivery. Never
  // throws for a provider that fails: a part it could not answer is null
  checkServiceability(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    route: ProviderServiceabilityRoute,
  ): Promise<ProviderServiceability>;
  // Reads where each parcel stands from the provider's tracking API
  trackShipment(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    awbNumbers: string[],
  ): Promise<ProviderTracking[]>;
  // Fetches the printable label of each parcel
  fetchLabels(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    awbNumbers: string[],
  ): Promise<ProviderLabel[]>;
}

export interface ProviderTracking {
  awbNumber: string;
  updates: ProviderShipmentUpdate[];
  expectedDeliveryAt: Date | null;
}

export interface ProviderLabel {
  awbNumber: string;
  url: string;
}

// The parcel a provider is asked to price
export interface ProviderEstimateInput {
  pickupPostalCode: string;
  deliveryPostalCode: string;
  weightGrams: number;
  paymentMode: ShipmentPaymentMode;
}

export type ProviderUnserviceableEnd = 'PICKUP' | 'DELIVERY';

// What a provider would charge for a parcel. Amounts are in minor units of the currency
export interface ProviderEstimate {
  serviceable: boolean;
  unserviceable: ProviderUnserviceableEnd | null;
  // The charge with its tax; null when the provider gave no price
  amount: number | null;
  // The tax inside the charge; null when the provider does not say
  taxAmount: number | null;
  currency: string;
}

export interface ProviderServiceabilityRoute {
  pickupPostalCode: string;
  deliveryPostalCode: string;
}

export interface ProviderServiceability {
  pickup: boolean | null;
  prepaid: boolean | null;
  cod: boolean | null;
}

// What a provider is asked to carry. Amounts are in minor units of the currency
export interface ProviderBookingInput {
  // Our own reference for the booking, unique per try, which the provider keeps as its client order id
  reference: string;
  invoiceNumber: string;
  paymentMode: ShipmentPaymentMode;
  codAmount: bigint;
  declaredValue: bigint;
  currency: string;
  weightGrams: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  pickupAddress: ShipmentAddress;
  deliveryAddress: ShipmentAddress;
  returnAddress: ShipmentAddress;
  items: ShipmentItem[];
  // The site the parcel is collected from, for a provider that keeps its own record of pickup places
  siteId: string | null;
  // When the provider is asked to collect, as India's wall clock (YYYY-MM-DD and HH:mm); null when the provider
  // collects without being asked
  pickupDate: string | null;
  pickupTime: string | null;
  // A contact email for the pickup place, for a provider that needs one to register it
  pickupEmail: string | null;
  pickupType: ShipmentPickupType;
  returnType: ShipmentReturnType;
  packages: ProviderBookingPackage[];
}

export interface ProviderBookingPackage {
  packageId: string;
  sequence: number;
  weightGrams: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  chargedWeightGrams: number;
}

export interface ProviderBookedPackage {
  packageId: string;
  awbNumber: string;
}

// What a provider answers for a parcel it accepted
export interface ProviderBooking {
  awbNumber: string;
  providerOrderId: string | null;
  // The provider's status code for a new booking
  providerStatus: string;
  labelUrl: string | null;
  trackingUrl: string | null;
  expectedDeliveryAt: Date | null;
  // What staff should know about the booking beyond its number, such as the pickup the provider agreed to; null when
  // there is nothing to add
  remarks: string | null;
  packages: ProviderBookedPackage[];
}

// One status a provider reported for a shipment, in a shape every provider's webhook and tracking read is turned into
export interface ProviderShipmentUpdate {
  // What makes this update unique within an organization, so the same delivery arriving twice is stored once
  dedupeKey: string;
  awbNumber: string;
  // The provider's own status code and wording, as received
  providerStatus: string;
  providerStatusText: string | null;
  // Our status the provider's one maps to; null when it says nothing about where the parcel stands
  status: ShipmentStatus | null;
  remarks: string | null;
  location: string | null;
  // When it happened at the provider; null when the update does not say, and the time it reached us stands in
  occurredAt: Date | null;
  coversShipment: boolean;
  // The part of the delivery this update was read from
  raw: unknown;
}

export interface WebhookTestResult {
  // The provider's own number for the dummy shipment, for staff to quote to the provider if no update arrives
  reference: string;
}
