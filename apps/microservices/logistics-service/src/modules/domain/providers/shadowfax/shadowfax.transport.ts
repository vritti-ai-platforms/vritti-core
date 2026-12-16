import { Logger } from '@nestjs/common';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { ShipmentAddress } from '@/db/schema';
import {
  SHADOWFAX_API_HOSTS,
  type ShadowfaxAuth,
  type ShadowfaxHttpService,
} from '@/providers/shadowfax/services/shadowfax-http.service';
import {
  type LogisticsProviderTransport,
  type ProviderAccountMode,
  type ProviderBooking,
  type ProviderBookingInput,
  ProviderCodeValues,
  type ProviderEstimate,
  type ProviderEstimateInput,
  type ProviderLabel,
  type ProviderServiceability,
  type ProviderServiceabilityRoute,
  type ProviderShipmentUpdate,
  type ProviderTracking,
  type ShadowfaxBookingOptions,
  type WebhookTestResult,
} from '../provider-transport';
import { clip, fingerprint, isRecord, parseJsonObject, readText } from '../webhook-payload';
import { mapShadowfaxStatus, shadowfaxCodeFromText } from './shadowfax-status';

const API_TOKEN_FIELD = 'api_token';

// The serviceability read the token is proved with: one pincode, one row. `service` names the leg of the journey
// (customer_delivery, customer_pickup, seller_pickup, seller_delivery, warehouse_pickup, warehouse_return); the tiers
// such as Regular, Surface or Marketplace come back in the answer and are refused here with 400 "Invalid Request"
const VERIFY_SERVICE = 'customer_delivery';
const PICKUP_SERVICE = 'seller_pickup';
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

const SCAN_TIME_FIELDS = ['created', ...CALLBACK_TIME_FIELDS];

const LABEL_FILE_TYPE = 'pdf';

// Shadowfax sends times as India's wall clock with no zone ("2026-11-23 17:25:24")
const ZONELESS_TIME = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2}(?:\.\d+)?)$/;

// Shadowfax answers a refused booking with HTTP 200 and `message: "Failure"`
interface ShadowfaxOrderResponse {
  message?: string;
  errors?: unknown;
  data?: {
    id?: number | string;
    awb_number?: string;
    status?: string;
    promised_delivery_date?: string | null;
    package_details?: { awb_number?: string; package_id?: string }[];
  } | null;
}

const MPS_CANCEL_RETRY_MS = 10_000;
const MPS_CANCEL_ATTEMPTS = 12;

const GRAMS_PER_KG = 1000;
const TEST_WEIGHT_GRAMS = 500;
const PAISE_PER_RUPEE = 100n;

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
export class ShadowfaxTransport implements LogisticsProviderTransport<ShadowfaxBookingOptions> {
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
      order_details: {
        client_order_id: clientOrderId,
        product_value: 100,
        payment_mode: 'prepaid',
        cod_amount: 0,
        order_service: 'Regular',
        actual_weight: toKilograms(TEST_WEIGHT_GRAMS),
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

  // Books one parcel with the chosen pickup and return types, sending amounts in rupees and the weight in kilograms
  async bookShipment(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    shipment: ProviderBookingInput,
    options: ShadowfaxBookingOptions,
  ): Promise<ProviderBooking> {
    if (shipment.packages.length > 1) {
      return this.bookMultiPackage(this.auth(credentials, mode), mode, shipment, options);
    }

    const body = {
      order_details: {
        client_order_id: shipment.reference,
        product_value: toRupees(shipment.declaredValue),
        payment_mode: shipment.paymentMode === 'COD' ? 'cod' : 'prepaid',
        cod_amount: shipment.paymentMode === 'COD' ? toRupees(shipment.codAmount) : 0,
        order_service: 'Regular',
        actual_weight: toKilograms(shipment.weightGrams),
      },
      customer_details: toShadowfaxAddress(shipment.deliveryAddress),
      pickup_details: { pickup_type: options.pickupType.toLowerCase(), ...toShadowfaxAddress(shipment.pickupAddress) },
      return_details: { return_type: options.returnType.toLowerCase(), ...toShadowfaxAddress(shipment.returnAddress) },
      product_details: shipment.items.map((item, index) => ({
        sku_name: item.name,
        sku_id: item.sku ?? `ITEM-${index + 1}`,
        price: toRupees(BigInt(item.price)),
        category: ITEM_CATEGORY,
        ...(item.commodityCode ? { hsn_code: item.commodityCode } : {}),
        invoice_no: shipment.invoiceNumber,
        additional_details: { quantity: item.quantity },
      })),
    };
    console.log(`[Shadowfax] booking ${shipment.reference} POST ${SHADOWFAX_API_HOSTS[mode]}/v3/clients/orders/`);
    console.log(`[Shadowfax] booking ${shipment.reference} request`, JSON.stringify(body, null, 2));
    const created = await this.http.post<ShadowfaxOrderResponse>(
      this.auth(credentials, mode),
      '/v3/clients/orders/',
      body,
    );
    console.log(`[Shadowfax] booking ${shipment.reference} response`, JSON.stringify(created, null, 2));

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
      packages: [],
    };
  }

  // Books several boxes as one prepaid order on the v2 orders call, which takes weights in kilograms
  private async bookMultiPackage(
    auth: ShadowfaxAuth,
    mode: ProviderAccountMode,
    shipment: ProviderBookingInput,
    options: ShadowfaxBookingOptions,
  ): Promise<ProviderBooking> {
    if (shipment.paymentMode === 'COD') {
      throw new BadRequestException({
        label: 'Multi-Package COD Unavailable',
        detail: 'Shadowfax multi-package booking takes prepaid orders only for now.',
      });
    }

    const boxes = [...shipment.packages].sort((a, b) => a.sequence - b.sequence);
    const values = splitEvenly(shipment.declaredValue, boxes.length);
    const parcels = boxes.map((box, index) => ({
      packageId: box.packageId,
      reference: `${shipment.reference}-${box.sequence}`,
      weightGrams: box.weightGrams,
      chargedWeightGrams: box.chargedWeightGrams,
      value: values[index],
    }));

    const body = {
      order_details: {
        client_order_id: shipment.reference,
        product_value: toRupees(shipment.declaredValue),
        payment_mode: 'prepaid',
        cod_amount: 0,
        order_service: 'Regular',
        actual_weight: toKilograms(boxes.reduce((sum, box) => sum + box.weightGrams, 0)),
        package_count: boxes.length,
      },
      customer_details: toShadowfaxAddress(shipment.deliveryAddress),
      pickup_details: { pickup_type: options.pickupType.toLowerCase(), ...toShadowfaxAddress(shipment.pickupAddress) },
      return_details: { return_type: options.returnType.toLowerCase(), ...toShadowfaxAddress(shipment.returnAddress) },
      product_details: shipment.items.map((item, index) => ({
        sku_name: item.name,
        sku_id: item.sku ?? `ITEM-${index + 1}`,
        price: toRupees(BigInt(item.price)),
        category: ITEM_CATEGORY,
        ...(item.commodityCode ? { hsn_code: item.commodityCode } : {}),
        invoice_no: shipment.invoiceNumber,
        additional_details: { quantity: item.quantity },
      })),
      package_details: parcels.map((parcel) => ({
        package_id: parcel.reference,
        actual_weight: toKilograms(parcel.weightGrams),
        volumetric_weight: toKilograms(parcel.chargedWeightGrams),
        product_value: toRupees(parcel.value),
      })),
    };
    console.log(`[Shadowfax] booking ${shipment.reference} POST ${SHADOWFAX_API_HOSTS[mode]}/v2/clients/orders/`);
    console.log(`[Shadowfax] booking ${shipment.reference} request`, JSON.stringify(body, null, 2));
    const created = await this.http.post<ShadowfaxOrderResponse>(auth, '/v2/clients/orders/', body);
    console.log(`[Shadowfax] booking ${shipment.reference} response`, JSON.stringify(created, null, 2));

    const awbNumber = created.data?.awb_number;
    if (created.message !== 'Success' || !awbNumber) {
      const reason = describeErrors(created.errors);
      this.logger.warn(`Booking ${shipment.reference} refused :: ${reason ?? created.message ?? 'no reason'}`);
      throw new BadRequestException({
        label: 'Booking Refused',
        detail: reason ? `Shadowfax refused the booking: ${reason}` : 'Shadowfax refused the booking.',
      });
    }

    const answered = new Map(
      (created.data?.package_details ?? []).map((entry) => [entry.package_id, entry.awb_number] as const),
    );
    const packages = parcels.flatMap((parcel) => {
      const boxAwb = answered.get(parcel.reference);
      return boxAwb ? [{ packageId: parcel.packageId, awbNumber: boxAwb }] : [];
    });
    if (packages.length < parcels.length) {
      this.logger.warn(
        `Booking ${shipment.reference} (${awbNumber}) answered ${packages.length} of ${parcels.length} package numbers`,
      );
      void this.cancelIncompleteBooking(auth, awbNumber);
      throw new BadRequestException({
        label: 'Booking Refused',
        detail: 'Shadowfax did not give a tracking number for every package, so the booking was called off.',
      });
    }

    this.logger.log(`Booked ${shipment.reference} as ${awbNumber} with ${packages.length} boxes (${mode})`);
    const promised = created.data?.promised_delivery_date ? new Date(created.data.promised_delivery_date) : null;
    return {
      awbNumber,
      providerOrderId: created.data?.id !== undefined ? String(created.data.id) : null,
      providerStatus: created.data?.status ?? 'new',
      labelUrl: null,
      trackingUrl: null,
      expectedDeliveryAt: promised && !Number.isNaN(promised.getTime()) ? promised : null,
      remarks: null,
      packages,
    };
  }

  // Cancels an order Shadowfax took without numbering every box, retrying while it is still processing it
  private async cancelIncompleteBooking(auth: ShadowfaxAuth, awbNumber: string): Promise<void> {
    for (let attempt = 1; attempt <= MPS_CANCEL_ATTEMPTS; attempt++) {
      try {
        await this.http.post<unknown>(auth, '/v3/clients/orders/cancel/', {
          request_id: awbNumber,
          cancel_remarks: 'Cancelled by the seller',
        });
        this.logger.log(`Incomplete booking ${awbNumber} cancelled`);
        return;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, MPS_CANCEL_RETRY_MS));
      }
    }
    this.logger.error(`Incomplete booking ${awbNumber} could not be cancelled and stays booked`);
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

  // Prices a parcel with Shadowfax's rate calculator after checking that both pincodes are served
  async estimateCharge(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    parcel: ProviderEstimateInput,
  ): Promise<ProviderEstimate> {
    const auth = this.auth(credentials, mode);
    const rateBody = {
      origin_pincode: Number(parcel.pickupPostalCode),
      destination_pincode: Number(parcel.deliveryPostalCode),
      service: RATE_SERVICE,
      weight: toKilograms(parcel.weightGrams),
      payment_mode: parcel.paymentMode === 'COD' ? 'cod' : 'prepaid',
    };
    console.log(`[Shadowfax] estimate POST ${SHADOWFAX_API_HOSTS[mode]}/v1/clients/rate_calculator/`);
    console.log('[Shadowfax] estimate request', JSON.stringify(rateBody, null, 2));
    const [delivers, rate, picksUp] = await Promise.all([
      this.readServed(auth, VERIFY_SERVICE, parcel.deliveryPostalCode),
      this.http.post<ShadowfaxRateResponse>(auth, '/v1/clients/rate_calculator/', rateBody),
      this.picksUpFrom(auth, parcel.pickupPostalCode),
    ]);
    console.log('[Shadowfax] estimate response', JSON.stringify(rate, null, 2));

    const unserviceable = !picksUp ? 'PICKUP' : !delivers ? 'DELIVERY' : null;
    if (unserviceable) {
      return { serviceable: false, unserviceable, amount: null, taxAmount: null, currency: RATE_CURRENCY };
    }

    const charge = toPaise(rate.shipping_rate);
    const tax = toPaise(rate.gst);
    return {
      serviceable: true,
      unserviceable: null,
      amount: charge === null ? null : charge + (tax ?? 0),
      taxAmount: charge === null ? null : tax,
      currency: RATE_CURRENCY,
    };
  }

  // Reads whether Shadowfax collects from the pickup pincode and delivers to the other; its serviceability answer
  // names no payment mode, so cash on delivery follows prepaid
  async checkServiceability(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    route: ProviderServiceabilityRoute,
  ): Promise<ProviderServiceability> {
    const auth = this.auth(credentials, mode);
    const [pickup, delivers] = await Promise.all([
      this.tryReadServed(auth, PICKUP_SERVICE, route.pickupPostalCode),
      this.tryReadServed(auth, VERIFY_SERVICE, route.deliveryPostalCode),
    ]);
    return { pickup, prepaid: delivers, cod: delivers };
  }

  // Reads each parcel's scans from Shadowfax's tracking API, one call per tracking number
  async trackShipment(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    awbNumbers: string[],
  ): Promise<ProviderTracking[]> {
    const auth = this.auth(credentials, mode);
    const failures: unknown[] = [];
    const answers = await Promise.all(
      [...new Set(awbNumbers)].map(async (awbNumber) => {
        try {
          const body = await this.http.get<unknown>(auth, `/v4/clients/orders/${encodeURIComponent(awbNumber)}/track/`);
          return readTracking(awbNumber, body);
        } catch (error) {
          failures.push(error);
          this.logger.warn(`Tracking read of ${awbNumber} failed :: ${describeFailure(error)}`);
          return null;
        }
      }),
    );

    const tracked = answers.filter((answer): answer is ProviderTracking => answer !== null);
    const outage = failures.find((failure) => !(failure instanceof NotFoundException));
    if (!tracked.length && outage) throw outage;
    return tracked;
  }

  // Asks Shadowfax for a link to each parcel's label, one call per tracking number
  async fetchLabels(
    credentials: Record<string, string>,
    mode: ProviderAccountMode,
    awbNumbers: string[],
  ): Promise<ProviderLabel[]> {
    const auth = this.auth(credentials, mode);
    const failures: unknown[] = [];
    const answers = await Promise.all(
      [...new Set(awbNumbers)].map(async (awbNumber) => {
        try {
          const body = await this.http.post<unknown>(auth, '/client/generate_label/', {
            awb_number: awbNumber,
            file_type: LABEL_FILE_TYPE,
          });
          const url = readLabelUrl(body);
          if (!url) this.logger.warn(`Label of ${awbNumber} was answered without a link`);
          return url ? { awbNumber, url } : null;
        } catch (error) {
          failures.push(error);
          this.logger.warn(`Label of ${awbNumber} refused :: ${describeFailure(error)}`);
          return null;
        }
      }),
    );

    const labels = answers.filter((answer): answer is ProviderLabel => answer !== null);
    if (labels.length) return labels;

    // Shadowfax could not be asked at all (unreachable, throttled, failing), which is not the same as having no label
    const outage = failures.find(
      (failure) => !(failure instanceof BadRequestException) && !(failure instanceof NotFoundException),
    );
    if (outage) throw outage;
    throw new BadRequestException({
      label: 'Labels Unavailable',
      detail:
        'Shadowfax gave no label link for this shipment. It issues a label only before the parcel is picked up and not for a cancelled one, so print it from the Shadowfax portal if it is still needed.',
    });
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

    const occurredAt = readTime(body, CALLBACK_TIME_FIELDS);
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
        coversShipment: true,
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

  // Asks whether Shadowfax collects from a seller at the pincode; a read that fails or cannot be read counts as yes
  private async picksUpFrom(auth: ShadowfaxAuth, pincode: string): Promise<boolean> {
    try {
      const served = await this.readServed(auth, PICKUP_SERVICE, pincode);
      if (served !== null) return served;
      this.logger.warn(`Pickup check of ${pincode} could not be read, so the pincode counts as served`);
    } catch (error) {
      this.logger.warn(`Pickup check of ${pincode} failed and counts as served :: ${describeFailure(error)}`);
    }
    return true;
  }

  // Reads whether Shadowfax serves the pincode on a leg; null when the read fails or cannot be read
  private async tryReadServed(auth: ShadowfaxAuth, service: string, pincode: string): Promise<boolean | null> {
    try {
      const served = await this.readServed(auth, service, pincode);
      if (served === null) this.logger.warn(`Serviceability (${service}) of ${pincode} could not be read`);
      return served;
    } catch (error) {
      this.logger.warn(`Serviceability (${service}) of ${pincode} failed :: ${describeFailure(error)}`);
      return null;
    }
  }

  // Reads whether Shadowfax serves the pincode on a leg of the journey; null when the answer is not a list of pincodes
  private async readServed(auth: ShadowfaxAuth, service: string, pincode: string): Promise<boolean | null> {
    const served = await this.http.get<ShadowfaxServiceabilityRow[]>(auth, '/v1/clients/serviceability/', {
      service,
      pincodes: pincode,
      count: 1,
    });
    if (!Array.isArray(served)) return null;
    const row = served.find((entry) => String(entry.code) === pincode);
    return Boolean(row?.services?.length);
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

// The time a callback or a scan carries, from the first of the given fields that reads as one; null when none does
function readTime(source: Record<string, unknown>, fields: string[]): Date | null {
  for (const field of fields) {
    const value = readText(source, field);
    if (!value) continue;
    const zoneless = ZONELESS_TIME.exec(value);
    const parsed = new Date(zoneless ? `${zoneless[1]}T${zoneless[2]}+05:30` : value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return null;
}

// Reads one tracking answer into the parcel's scans, oldest first; null when it carries neither order nor scan
function readTracking(awbNumber: string, body: unknown): ProviderTracking | null {
  if (!isRecord(body)) return null;
  const order = isRecord(body.order_details) ? body.order_details : null;
  const events = Array.isArray(body.tracking_details) ? body.tracking_details.filter(isRecord) : [];
  if (!order && !events.length) return null;

  // Each scan names its parcel; where the answer also lists scans of other parcels of the order, only this one's count
  const own = events.filter((event) => readText(event, 'awb_number') === awbNumber);
  const updates = (own.length ? own : events).flatMap((event) => readScan(awbNumber, event));
  // Shadowfax lists scans in the order they happened; they are sorted only when every one carries its time
  if (updates.every((update) => update.occurredAt)) {
    updates.sort((a, b) => (a.occurredAt?.getTime() ?? 0) - (b.occurredAt?.getTime() ?? 0));
  }

  return {
    awbNumber,
    updates,
    expectedDeliveryAt: order ? readTime(order, ['promised_delivery_date']) : null,
  };
}

// Reads one scan the way a callback is read, with the same key, so a scan stored from a callback is not stored again
function readScan(awbNumber: string, event: Record<string, unknown>): ProviderShipmentUpdate[] {
  const statusText = readText(event, 'status');
  const providerStatus = readText(event, 'status_id') ?? (statusText ? shadowfaxCodeFromText(statusText) : null);
  if (!providerStatus) return [];

  const occurredAt = readTime(event, SCAN_TIME_FIELDS);
  const moment = occurredAt ? occurredAt.toISOString() : fingerprint(JSON.stringify(event));
  return [
    {
      dedupeKey: clip(`${awbNumber}:${providerStatus}:${moment}`, 150) as string,
      awbNumber: clip(awbNumber, 100) as string,
      providerStatus: clip(providerStatus, 100) as string,
      providerStatusText: clip(statusText, 200),
      status: mapShadowfaxStatus(providerStatus),
      remarks: readText(event, 'remarks') ?? readText(event, 'comments'),
      location: clip(readText(event, 'location') ?? readText(event, 'current_location'), 200),
      occurredAt,
      coversShipment: false,
      raw: event,
    },
  ];
}

// Reads the link out of a label answer; null when it carries none, such as a file sent as bytes
function readLabelUrl(body: unknown): string | null {
  if (!isRecord(body) || !isRecord(body.data)) return null;
  const url = readText(body.data, 'label_url');
  return url && /^https?:\/\//i.test(url) ? url : null;
}

// A failed call as one line for the log; the problems the HTTP client throws carry no credential
function describeFailure(error: unknown): string {
  return error instanceof Error ? error.message : 'unknown failure';
}

// Minor units (paise) as rupees
function toRupees(minor: bigint): number {
  return Number(minor) / 100;
}

// Converts grams to the kilograms Shadowfax's order calls take
function toKilograms(grams: number): number {
  return grams / GRAMS_PER_KG;
}

// Splits an amount of minor units into equal parts of whole rupees, the remainder on the first
function splitEvenly(amount: bigint, parts: number): bigint[] {
  const share = (amount / PAISE_PER_RUPEE / BigInt(parts)) * PAISE_PER_RUPEE;
  const shares = Array.from({ length: parts }, () => share);
  shares[0] = amount - share * BigInt(parts - 1);
  return shares;
}

// Rupees as Shadowfax writes them ("59.00") in minor units; null when the value is no amount
function toPaise(rupees: string | number | undefined): number | null {
  const value = Number(rupees);
  if (rupees === undefined || rupees === '' || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}

// An address as Shadowfax takes it: a ten-digit contact number and a numeric pincode
function toShadowfaxAddress({ name, phone, address }: ShipmentAddress) {
  return {
    name,
    contact: phone.replace(/\D/g, '').slice(-10),
    address_line_1: address.line1,
    ...(address.line2 ? { address_line_2: address.line2 } : {}),
    city: address.city,
    state: address.region,
    pincode: Number(address.postalCode),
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
