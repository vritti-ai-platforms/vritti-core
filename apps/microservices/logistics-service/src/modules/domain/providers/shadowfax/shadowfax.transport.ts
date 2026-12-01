import { Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { ShipmentAddress } from '@/db/schema';
import type { ShadowfaxAuth, ShadowfaxHttpService } from '@/providers/shadowfax/services/shadowfax-http.service';
import {
  type LogisticsProviderTransport,
  type ProviderAccountMode,
  type ProviderBooking,
  type ProviderBookingInput,
  ProviderCodeValues,
  type ProviderEstimate,
  type ProviderEstimateInput,
  type ProviderShipmentUpdate,
  type WebhookTestResult,
} from '../provider-transport';
import { clip, fingerprint, parseJsonObject, readText } from '../webhook-payload';
import { mapShadowfaxStatus, shadowfaxCodeFromText } from './shadowfax-status';

const API_TOKEN_FIELD = 'api_token';

// The serviceability read the token is proved with: one pincode, one row. `service` names the leg of the journey
// (customer_delivery, customer_pickup, seller_pickup, seller_delivery, warehouse_pickup, warehouse_return); the tiers
// such as Regular, Surface or Marketplace come back in the answer and are refused here with 400 "Invalid Request"
const VERIFY_SERVICE = 'customer_delivery';
const VERIFY_PINCODE = '560001';

// The dummy shipment a webhook test books: one cheap prepaid parcel between two addresses in a pincode Shadowfax's
// test system picks up from and delivers to
const TEST_PINCODE = 110001;
const TEST_SELLER = {
  name: 'Vritti Webhook Test',
  contact: '9999999998',
  address_line_1: 'Webhook test pickup, Connaught Place',
  city: 'NEW DELHI',
  state: 'Delhi',
  pincode: TEST_PINCODE,
};

// Shadowfax refuses to cancel an order it is still processing, for some tens of seconds after the booking, so the
// cancel is tried again this often and given up after this many tries
const TEST_CANCEL_RETRY_MS = 10_000;
const TEST_CANCEL_ATTEMPTS = 12;

// The fields a callback may carry the time of the status in. Shadowfax builds the callback body from a template its
// account manager sets up per client, so which of these arrives, if any, depends on that template
const CALLBACK_TIME_FIELDS = ['event_timestamp', 'last_updated', 'updated_time', 'timestamp'];

// Shadowfax sends times as India's wall clock with no zone ("2026-11-23 17:25:24")
const ZONELESS_TIME = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2}(?:\.\d+)?)$/;

// Shadowfax answers a refused booking with HTTP 200 and `message: "Failure"`
interface ShadowfaxOrderResponse {
  message?: string;
  errors?: unknown;
  data?: { id?: number | string; awb_number?: string; status?: string; promised_delivery_date?: string | null } | null;
}

// What the rate calculator answers: the charge and its GST apart, in rupees
interface ShadowfaxRateResponse {
  message?: string;
  shipping_rate?: string | number;
  gst?: string | number;
}

// One pincode of a serviceability read, with the tiers Shadowfax carries to it; a pincode it does not serve is left out
interface ShadowfaxServiceabilityRow {
  code?: number | string;
  services?: string[];
}

// The leg the rate calculator prices for a parcel going out to a customer
const RATE_SERVICE = 'forward';

// Shadowfax prices in rupees
const RATE_CURRENCY = 'INR';

// The category Shadowfax files every item under; our items carry none of their own
const ITEM_CATEGORY = 'General';

// Shadowfax's forward logistics API (developer.shadowfax.in), authenticated with the account's static API token
export class ShadowfaxTransport implements LogisticsProviderTransport {
  readonly code = ProviderCodeValues.SHADOWFAX;
  readonly credentialFields = [API_TOKEN_FIELD] as const;

  private readonly logger = new Logger(ShadowfaxTransport.name);

  constructor(private readonly http: ShadowfaxHttpService) {}

  // Proves the token works with a one-row serviceability read — Shadowfax has no whoami, and this read is cheap,
  // changes nothing, and is answered with 401 when the token is wrong or belongs to the other system
  async verifyCredentials(credentials: Record<string, string>, mode: ProviderAccountMode): Promise<void> {
    await this.http.get<unknown>(
      this.auth(credentials, mode),
      '/v1/clients/serviceability/',
      { service: VERIFY_SERVICE, pincodes: VERIFY_PINCODE, count: 1 },
      { credentialField: `credentials.${API_TOKEN_FIELD}` },
    );
    this.logger.log(`Credentials verified (${mode})`);
  }

  // Books a dummy shipment on the test system and cancels it as soon as Shadowfax allows. Both are status changes,
  // and Shadowfax sends an update to the registered webhook on each. The cancel runs after the answer, since
  // Shadowfax needs a while before it accepts one. Never run on the live system, where it would be a real booking
  async sendWebhookTest(credentials: Record<string, string>, mode: ProviderAccountMode): Promise<WebhookTestResult> {
    if (mode !== 'TEST') {
      throw new BadRequestException({
        label: 'Test Accounts Only',
        detail: "A webhook test books a shipment, so it only runs on Shadowfax's test system.",
      });
    }
    const auth = this.auth(credentials, mode);
    const clientOrderId = `VRITTI-WH-TEST-${Date.now()}`;

    const created = await this.http.post<ShadowfaxOrderResponse>(auth, '/v3/clients/orders/', {
      order_type: 'marketplace',
      order_details: {
        client_order_id: clientOrderId,
        product_value: 100,
        payment_mode: 'prepaid',
        cod_amount: 0,
        order_service: 'Regular',
        actual_weight: 500,
      },
      customer_details: {
        name: 'Webhook Test',
        contact: '9999999999',
        address_line_1: 'Webhook test delivery, Connaught Place',
        city: TEST_SELLER.city,
        state: TEST_SELLER.state,
        pincode: TEST_PINCODE,
      },
      pickup_details: { pickup_type: 'seller', ...TEST_SELLER },
      return_details: { return_type: 'seller', ...TEST_SELLER },
      product_details: [
        {
          sku_name: 'Webhook test item',
          sku_id: 'WH-TEST-1',
          price: 100,
          category: 'Test',
          hsn_code: '85183000',
          invoice_no: `INV-${clientOrderId}`,
        },
      ],
    });
    const reference = created.data?.awb_number;
    if (created.message !== 'Success' || !reference) {
      this.logger.warn(`Webhook test booking refused :: ${JSON.stringify(created.errors ?? created.message ?? null)}`);
      throw new BadRequestException({
        label: 'Provider Rejected Request',
        detail: 'Shadowfax did not accept the test shipment, so no update was sent. Please try again.',
      });
    }

    this.logger.log(`Webhook test shipment ${reference} booked`);
    void this.cancelTestShipment(auth, reference);
    return { reference };
  }

  // Books one parcel as a marketplace order: picked up from the seller, delivered to the customer, and returned to the
  // seller if it cannot be delivered. Shadowfax takes amounts in rupees and the weight in grams
  async bookShipment(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    shipment: ProviderBookingInput,
  ): Promise<ProviderBooking> {
    const created = await this.http.post<ShadowfaxOrderResponse>(this.auth(credentials, mode), '/v3/clients/orders/', {
      order_type: 'marketplace',
      order_details: {
        client_order_id: shipment.reference,
        product_value: toRupees(shipment.declaredValue),
        payment_mode: shipment.paymentMode === 'COD' ? 'cod' : 'prepaid',
        cod_amount: shipment.paymentMode === 'COD' ? toRupees(shipment.codAmount) : 0,
        order_service: 'Regular',
        actual_weight: shipment.weightGrams,
      },
      customer_details: toShadowfaxAddress(shipment.deliveryAddress),
      pickup_details: { pickup_type: 'seller', ...toShadowfaxAddress(shipment.pickupAddress) },
      return_details: { return_type: 'seller', ...toShadowfaxAddress(shipment.returnAddress) },
      product_details: shipment.items.map((item, index) => ({
        sku_name: item.name,
        sku_id: item.sku ?? `ITEM-${index + 1}`,
        price: toRupees(BigInt(item.price)),
        quantity: item.quantity,
        category: ITEM_CATEGORY,
        ...(item.hsnCode ? { hsn_code: item.hsnCode } : {}),
        invoice_no: shipment.invoiceNumber,
      })),
    });

    const awbNumber = created.data?.awb_number;
    if (created.message !== 'Success' || !awbNumber) {
      const reason = describeErrors(created.errors);
      this.logger.warn(`Booking ${shipment.reference} refused :: ${reason ?? created.message ?? 'no reason'}`);
      throw new BadRequestException({
        label: 'Booking Refused',
        detail: reason ? `Shadowfax refused the booking: ${reason}` : 'Shadowfax refused the booking.',
      });
    }

    this.logger.log(`Booked ${shipment.reference} as ${awbNumber} (${mode})`);
    const promised = created.data?.promised_delivery_date ? new Date(created.data.promised_delivery_date) : null;
    return {
      awbNumber,
      providerOrderId: created.data?.id !== undefined ? String(created.data.id) : null,
      providerStatus: created.data?.status ?? 'new',
      labelUrl: null,
      trackingUrl: null,
      expectedDeliveryAt: promised && !Number.isNaN(promised.getTime()) ? promised : null,
      remarks: null,
    };
  }

  // Cancels a parcel before pickup; Shadowfax refuses once the rider has it
  async cancelShipment(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    awbNumber: string,
  ): Promise<void> {
    await this.http.post<unknown>(this.auth(credentials, mode), '/v3/clients/orders/cancel/', {
      request_id: awbNumber,
      cancel_remarks: 'Cancelled by the seller',
    });
    this.logger.log(`Cancelled ${awbNumber} (${mode})`);
  }

  // Prices a parcel with Shadowfax's rate calculator, after a serviceability read says it delivers to the pincode.
  // The calculator takes the weight in grams and answers the charge and its GST in rupees
  async estimateCharge(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    parcel: ProviderEstimateInput,
  ): Promise<ProviderEstimate> {
    const auth = this.auth(credentials, mode);
    const [served, rate] = await Promise.all([
      this.http.get<ShadowfaxServiceabilityRow[]>(auth, '/v1/clients/serviceability/', {
        service: VERIFY_SERVICE,
        pincodes: parcel.deliveryPincode,
        count: 1,
      }),
      this.http.post<ShadowfaxRateResponse>(auth, '/v1/clients/rate_calculator/', {
        origin_pincode: Number(parcel.pickupPincode),
        destination_pincode: Number(parcel.deliveryPincode),
        service: RATE_SERVICE,
        weight: parcel.weightGrams,
        payment_mode: parcel.paymentMode === 'COD' ? 'cod' : 'prepaid',
      }),
    ]);

    const row = Array.isArray(served) ? served.find((entry) => String(entry.code) === parcel.deliveryPincode) : null;
    if (!row?.services?.length) return { serviceable: false, amount: null, taxAmount: null, currency: RATE_CURRENCY };

    const charge = toPaise(rate.shipping_rate);
    const tax = toPaise(rate.gst);
    return {
      serviceable: true,
      amount: charge === null ? null : charge + (tax ?? 0),
      taxAmount: charge === null ? null : tax,
      currency: RATE_CURRENCY,
    };
  }

  // Reads the one status a callback reports: the tracking number, the status code, and the wording, comments and hub
  // beside them, e.g. { awb_number, event: "delivered", status: "Delivered", comments, current_location,
  // event_timestamp }. Shadowfax does not sign a callback and never sends one twice. A callback that carries the time of
  // the status is keyed by it, so a repeat is stored once; one that carries no time is keyed by its body and the
  // moment it arrived, since the same status can honestly happen again (a second delivery attempt)
  parseWebhook(rawBody: string): ProviderShipmentUpdate[] {
    const body = parseJsonObject(rawBody);
    if (!body) return [];

    const awbNumber = readText(body, 'awb_number') ?? readText(body, 'awb');
    const statusText = readText(body, 'status');
    // Shadowfax's own callbacks carry the code as `event`; a template set up for a client may name it `status_id`
    const providerStatus =
      readText(body, 'event') ?? readText(body, 'status_id') ?? (statusText ? shadowfaxCodeFromText(statusText) : null);
    if (!awbNumber || !providerStatus) return [];

    const occurredAt = readCallbackTime(body);
    const moment = occurredAt ? occurredAt.toISOString() : `${fingerprint(rawBody)}:${Date.now()}`;
    return [
      {
        dedupeKey: clip(`${awbNumber}:${providerStatus}:${moment}`, 150) as string,
        awbNumber: clip(awbNumber, 100) as string,
        providerStatus: clip(providerStatus, 100) as string,
        providerStatusText: clip(statusText, 200),
        status: mapShadowfaxStatus(providerStatus),
        remarks: readText(body, 'comments') ?? readText(body, 'remarks'),
        location: clip(readText(body, 'current_location'), 200),
        occurredAt,
        raw: body,
      },
    ];
  }

  // Cancels a webhook test's dummy shipment, trying again while Shadowfax is still processing the booking. Runs
  // detached from the request, so a failure is only logged: the shipment then stays open on the test system
  private async cancelTestShipment(auth: ShadowfaxAuth, reference: string): Promise<void> {
    for (let attempt = 1; attempt <= TEST_CANCEL_ATTEMPTS; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, TEST_CANCEL_RETRY_MS));
      try {
        await this.http.post<unknown>(auth, '/v3/clients/orders/cancel/', {
          request_id: reference,
          cancel_remarks: 'Vritti webhook test',
        });
        this.logger.log(`Webhook test shipment ${reference} cancelled`);
        return;
      } catch {
        // The refusal is logged by the error mapper; the next try follows
      }
    }
    this.logger.warn(`Webhook test shipment ${reference} could not be cancelled and stays open on the test system`);
  }

  // Reads the token out of the credential set core decrypted for this one call
  private auth(credentials: Record<string, string>, mode: ProviderAccountMode): ShadowfaxAuth {
    const apiToken = credentials[API_TOKEN_FIELD];
    if (!apiToken) {
      throw new BadRequestException({
        label: 'Invalid Credentials',
        detail: 'Shadowfax needs an API token.',
        errors: [{ field: `credentials.${API_TOKEN_FIELD}`, message: 'Required' }],
      });
    }
    return { apiToken, mode };
  }
}

// The time of the status a callback reports, from whichever time field its template carries; null when none reads as
// a time
function readCallbackTime(body: Record<string, unknown>): Date | null {
  for (const field of CALLBACK_TIME_FIELDS) {
    const value = readText(body, field);
    if (!value) continue;
    const zoneless = ZONELESS_TIME.exec(value);
    const parsed = new Date(zoneless ? `${zoneless[1]}T${zoneless[2]}+05:30` : value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return null;
}

// Minor units (paise) as rupees
function toRupees(minor: bigint): number {
  return Number(minor) / 100;
}

// Rupees as Shadowfax writes them ("59.00") in minor units; null when the value is no amount
function toPaise(rupees: string | number | undefined): number | null {
  const value = Number(rupees);
  if (rupees === undefined || rupees === '' || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}

// An address as Shadowfax takes it: a ten-digit contact number and a numeric pincode
function toShadowfaxAddress(address: ShipmentAddress) {
  return {
    name: address.name,
    contact: address.phone.replace(/\D/g, '').slice(-10),
    address_line_1: address.line1,
    ...(address.line2 ? { address_line_2: address.line2 } : {}),
    city: address.city,
    state: address.state,
    pincode: Number(address.pincode),
  };
}

// Shadowfax's reasons for a refusal as one sentence; it sends them as text, a list, or fields mapped to lists
function describeErrors(errors: unknown): string | null {
  if (typeof errors === 'string') return errors.trim() || null;
  if (Array.isArray(errors))
    return (
      errors
        .map((entry) => describeErrors(entry))
        .filter(Boolean)
        .join('; ') || null
    );
  if (errors && typeof errors === 'object') {
    const parts = Object.entries(errors).map(([field, value]) => {
      const reason = describeErrors(value);
      return reason ? `${field}: ${reason}` : null;
    });
    return parts.filter(Boolean).join('; ') || null;
  }
  return null;
}
