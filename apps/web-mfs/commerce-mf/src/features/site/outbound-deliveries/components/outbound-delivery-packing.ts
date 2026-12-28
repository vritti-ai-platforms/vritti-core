import Decimal from '@vritti/quantum-ui/decimal';
import type { Formatters } from '@vritti/quantum-ui/hooks';
import {
  type OutboundDeliveryPackage,
  type OutboundDeliveryPackageMaterial,
  type OutboundDeliveryPick,
  type OutboundDeliveryPickLine,
  outboundDeliveryPickLeft,
} from '@/schemas/outbound-deliveries';

export interface PackingZonePick {
  line: OutboundDeliveryPickLine;
  pick: OutboundDeliveryPick;
  left: number;
}

export interface PackingZone {
  key: string;
  name: string | null;
  picks: PackingZonePick[];
  total: number;
  packed: number;
}

// The delivery's held picks grouped by the zone they are picked from, in walking order: zones by their sort order (picks
// outside any zone last), then picks by their location's sort order
export function packingZones(lines: OutboundDeliveryPickLine[]): PackingZone[] {
  const picks = lines
    .flatMap((line) => line.picks.map((pick) => ({ line, pick, left: outboundDeliveryPickLeft(pick) })))
    .filter(({ pick }) => !pick.packedAt && !pick.issuedAt)
    .sort(
      (a, b) =>
        (a.pick.zoneSortOrder ?? Number.MAX_SAFE_INTEGER) - (b.pick.zoneSortOrder ?? Number.MAX_SAFE_INTEGER) ||
        (a.pick.zoneName ?? '').localeCompare(b.pick.zoneName ?? '') ||
        a.pick.locationSortOrder - b.pick.locationSortOrder,
    );

  const zones: PackingZone[] = [];
  for (const entry of picks) {
    const key = `${entry.pick.zoneSortOrder ?? ''}:${entry.pick.zoneName ?? ''}`;
    let zone = zones.find((candidate) => candidate.key === key);
    if (!zone) {
      zone = { key, name: entry.pick.zoneName, picks: [], total: 0, packed: 0 };
      zones.push(zone);
    }
    zone.picks.push(entry);
    zone.total = new Decimal(zone.total).plus(entry.pick.quantity).toNumber();
    zone.packed = new Decimal(zone.packed).plus(entry.pick.packedQuantity).toNumber();
  }
  return zones;
}

// The package scans go into: the one chosen while it is open; once it is sealed, the next open package after it, else
// the first open one; none when every package is sealed
export function scanTarget(
  packages: OutboundDeliveryPackage[],
  chosenId: string | null,
): OutboundDeliveryPackage | null {
  const open = packages.filter((pkg) => !pkg.sealedAt);
  const chosen = packages.find((pkg) => pkg.id === chosenId);
  if (chosen && !chosen.sealedAt) return chosen;
  return (chosen && open.find((pkg) => pkg.sequence > chosen.sequence)) ?? open[0] ?? null;
}

// How much stock a package holds, its items' quantities added up
export function packageUnits(pkg: OutboundDeliveryPackage): number {
  return pkg.items.reduce((sum, item) => sum.plus(item.quantity), new Decimal(0)).toNumber();
}

// A package's items as one line per item name, so stock from several lots or bins reads once
export function packageItemLines(
  pkg: OutboundDeliveryPackage,
): { name: string; quantity: number; uomSymbol: string | null }[] {
  const lines: { name: string; quantity: number; uomSymbol: string | null }[] = [];
  for (const item of pkg.items) {
    const line = lines.find((candidate) => candidate.name === item.name);
    if (line) line.quantity = new Decimal(line.quantity).plus(item.quantity).toNumber();
    else lines.push({ name: item.name, quantity: item.quantity, uomSymbol: item.uomSymbol });
  }
  return lines;
}

// The charged weight of the sealed packages, added up; null while none is sealed
export function sealedChargedGrams(packages: OutboundDeliveryPackage[]): number | null {
  const sealed = packages.filter((pkg) => pkg.sealedAt && pkg.chargedWeightGrams !== null);
  if (sealed.length === 0) return null;
  return sealed.reduce((sum, pkg) => sum + (pkg.chargedWeightGrams ?? 0), 0);
}

// A label scanned at the station names one of the delivery's packages
export function packageByLabel(packages: OutboundDeliveryPackage[], code: string): OutboundDeliveryPackage | undefined {
  const value = code.trim().toLowerCase();
  return packages.find((pkg) => pkg.label.toLowerCase() === value);
}

// What a package is packed in: its packaging type, or the item's own packaging when it has none
export function packageTypeName(pkg: OutboundDeliveryPackage): string {
  return pkg.packagingTypeName ?? "Item's own packaging";
}

// A package's size as "30 × 25 × 20 cm"; null until all three are known
export function packageSizeText(fmt: Formatters, pkg: OutboundDeliveryPackage): string | null {
  const size = sizeText(fmt, pkg.length, pkg.width, pkg.height);
  return size === null ? null : `${size} cm`;
}

// A weight in grams read in kg
export function kgText(fmt: Formatters, grams: number): string {
  return `${fmt.number(new Decimal(grams).div(1000).toNumber()).primary} kg`;
}

// A size in cm as "30 × 25 × 20"; null until all three are known
export function sizeText(fmt: Formatters, length: number | null, width: number | null, height: number | null) {
  if (length === null || width === null || height === null) return null;
  return `${fmt.number(length).primary} × ${fmt.number(width).primary} × ${fmt.number(height).primary}`;
}

// An amount of stock with its unit, e.g. "1.5 m"
export function amountText(fmt: Formatters, quantity: number, uomSymbol: string | null): string {
  return `${fmt.number(quantity).primary}${uomSymbol ? ` ${uomSymbol}` : ''}`;
}

// A package's items on one line, e.g. "Mixer Grinder × 1 pcs, Kichidi Mix × 2 pcs"
export function packageItemsSummary(fmt: Formatters, pkg: OutboundDeliveryPackage): string {
  return packageItemLines(pkg)
    .map((line) => `${line.name} × ${amountText(fmt, line.quantity, line.uomSymbol)}`)
    .join(', ');
}

// A package's packaging material on one line, e.g. "1 pcs × Carton S, 1.5 m × Bubble wrap"
export function materialSummary(fmt: Formatters, materials: OutboundDeliveryPackageMaterial[]): string {
  if (materials.length === 0) return 'No packaging material';
  return materials
    .map((material) => `${amountText(fmt, material.quantity, material.uomSymbol)} × ${material.name}`)
    .join(', ');
}

// An amount in its unit, with what it weighs for stock counted in pieces, such as "8 wheel (66.019 kg)"
export function amountWithWeight(
  fmt: Formatters,
  amount: {
    quantity: number;
    uomSymbol: string | null;
    weighedQuantity: number | null;
    weighedUomSymbol: string | null;
  },
): string {
  const counted = amountText(fmt, amount.quantity, amount.uomSymbol);
  if (amount.weighedQuantity === null) return counted;
  return `${counted} (${amountText(fmt, amount.weighedQuantity, amount.weighedUomSymbol)})`;
}
