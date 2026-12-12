import { ProviderRegistry } from '@domain/providers/provider-registry';
import type { ShipmentPackageDto } from '@domain/shipment-packages/dto/entity/shipment-package.dto';
import type { ShipmentEventDto } from '@domain/shipments/dto/entity/shipment.dto';
import { WebhookEventsDomainRepository } from '@domain/webhook-events/repositories/webhook-events.repository';
import { Injectable } from '@nestjs/common';
import type { Shipment, WebhookEvent } from '@/db/schema';

@Injectable()
export class ShipmentHistoryService {
  constructor(
    private readonly registry: ProviderRegistry,
    private readonly webhookEvents: WebhookEventsDomainRepository,
  ) {}

  // Reads what the provider reported about each shipment, oldest first
  async historyOf(
    rows: Shipment[],
    packages: Map<string, ShipmentPackageDto[]>,
  ): Promise<Map<string, ShipmentEventDto[]>> {
    const history = new Map<string, ShipmentEventDto[]>();
    const awbNumbers = rows.flatMap((row) => trackingNumbersOf(row, packages.get(row.id) ?? []));
    const events = await this.webhookEvents.findProcessedByAwbNumbers(awbNumbers);

    for (const row of rows) {
      const own = packages.get(row.id) ?? [];
      const read = events
        .filter((event) => event.accountId === row.accountId)
        .flatMap((event) => {
          if (!event.awbNumber) return [];
          const packageSequence = packageSequenceOf(row, own, event.awbNumber);
          if (packageSequence === undefined) return [];
          return this.readEvent(row, own, event, packageSequence);
        });
      history.set(
        row.id,
        read.sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime()),
      );
    }
    return history;
  }

  // Reads when the provider last sent an update about each shipment; a shipment it never wrote about has no entry
  async lastUpdatesOf(rows: Shipment[], packages: Map<string, ShipmentPackageDto[]>): Promise<Map<string, Date>> {
    const lastUpdates = new Map<string, Date>();
    const awbNumbers = rows.flatMap((row) => trackingNumbersOf(row, packages.get(row.id) ?? []));
    const received = await this.webhookEvents.findLastReceivedByAwbNumbers([...new Set(awbNumbers)]);

    for (const row of rows) {
      const own = trackingNumbersOf(row, packages.get(row.id) ?? []);
      for (const entry of received) {
        if (entry.accountId !== row.accountId || !entry.awbNumber || !entry.receivedAt) continue;
        if (!own.includes(entry.awbNumber)) continue;
        const held = lastUpdates.get(row.id);
        if (!held || held < entry.receivedAt) lastUpdates.set(row.id, entry.receivedAt);
      }
    }
    return lastUpdates;
  }

  // Maps one stored update to a history event of each package it is about; none when it carries no status
  private readEvent(
    shipment: Shipment,
    packages: ShipmentPackageDto[],
    event: WebhookEvent,
    packageSequence: number | null,
  ): ShipmentEventDto[] {
    const [update] = this.registry.resolve(shipment.providerCode).parseWebhook(JSON.stringify(event.payload), {});
    if (!update?.status) return [];
    const read = {
      status: update.status,
      providerStatus: update.providerStatus,
      providerStatusText: update.providerStatusText,
      remarks: update.remarks,
      location: update.location,
      occurredAt: update.occurredAt ?? event.receivedAt,
    };

    const coversAll = update.coversShipment && packages.length > 1 && event.awbNumber === shipment.awbNumber;
    if (!coversAll) return [{ ...read, id: event.id, packageSequence }];
    return packages.map((item) => ({ ...read, id: `${event.id}:${item.sequence}`, packageSequence: item.sequence }));
  }
}

// Lists every tracking number a shipment travels under
export function trackingNumbersOf(shipment: Shipment, packages: ShipmentPackageDto[]): string[] {
  const numbers = new Set<string>();
  for (const item of packages) {
    if (item.awbNumber) numbers.add(item.awbNumber);
  }
  if (shipment.awbNumber) numbers.add(shipment.awbNumber);
  return [...numbers];
}

// Finds the package sequence a tracking number belongs to; null without package rows, undefined when not this shipment's
export function packageSequenceOf(
  shipment: Shipment,
  packages: ShipmentPackageDto[],
  awbNumber: string,
): number | null | undefined {
  const matched = packages.find((item) => item.awbNumber === awbNumber);
  if (matched) return matched.sequence;
  if (awbNumber !== shipment.awbNumber) return undefined;
  return packages[0]?.sequence ?? null;
}
