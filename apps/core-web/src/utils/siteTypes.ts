import type { SiteType } from '@services/permissions.service';
import { Factory, type LucideIcon, Store, Warehouse } from 'lucide-react';

// The colours a workspace card or tile is drawn in: its side rail, icon tile, kind chip, hover glow and accent text
export interface WorkspaceAccent {
  rail: string;
  tile: string;
  kind: string;
  hover: string;
  text: string;
}

export const SITE_TYPE_ICONS: Record<SiteType, LucideIcon> = {
  OUTLET: Store,
  WAREHOUSE: Warehouse,
  PRODUCTION: Factory,
};

export const SITE_TYPE_LABELS: Record<SiteType, string> = {
  OUTLET: 'Outlet',
  WAREHOUSE: 'Warehouse',
  PRODUCTION: 'Production',
};

// Each site type in its own colour, as cloud-web draws them: outlets green, warehouses blue, production sites in the brand
// colour
export const SITE_TYPE_ACCENTS: Record<SiteType, WorkspaceAccent> = {
  OUTLET: {
    rail: 'bg-success',
    tile: 'bg-success/10 text-success-ink',
    kind: 'bg-success/10 text-success-ink border-success/25',
    hover: 'hover:border-success/40 hover:shadow-success/15',
    text: 'text-success-ink',
  },
  WAREHOUSE: {
    rail: 'bg-info',
    tile: 'bg-info/10 text-info-ink',
    kind: 'bg-info/10 text-info-ink border-info/25',
    hover: 'hover:border-info/40 hover:shadow-info/15',
    text: 'text-info-ink',
  },
  PRODUCTION: {
    rail: 'bg-primary',
    tile: 'bg-primary/10 text-primary-ink',
    kind: 'bg-primary/10 text-primary-ink border-primary/25',
    hover: 'hover:border-primary/40 hover:shadow-primary/15',
    text: 'text-primary-ink',
  },
};
