export interface SiteOption {
  value: string;
  label: string;
  description?: string;
}

export type SiteSelectSource = 'id' | 'name' | 'code';

export type SiteSelectSort = 'order' | 'name' | 'code';
