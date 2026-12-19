import { Badge } from '@vritti/quantum-ui/Badge';
import { type SelectedOption, SelectOptionRow, type SingleSelectOptionRenderProps } from '@vritti/quantum-ui/Select';
import { SITE_TYPE_LABELS, type SiteSelectFields } from '@/schemas/sites';

// A site row: its name over its code, with its type beside them
export const SiteOptionRow = (row: SingleSelectOptionRenderProps<SelectedOption<SiteSelectFields, 'type'>>) => (
  <SelectOptionRow
    {...row}
    endAdornment={<Badge variant="outline">{SITE_TYPE_LABELS[row.option.additionals.type]}</Badge>}
  />
);
