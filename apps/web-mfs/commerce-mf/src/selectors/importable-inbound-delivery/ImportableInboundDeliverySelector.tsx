import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { ImportableDeliverySelectSort, ImportableDeliverySelectSource } from '@/schemas/import-consignments';

export type ImportableInboundDeliverySelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  NoSelectFields,
  TKeys,
  ImportableDeliverySelectSource,
  NoAdditionalKeys,
  TClearable,
  ImportableDeliverySelectSort
> & {
  // Lists nothing until it is given
  siteId: string | undefined;
};

const DEFAULTS: SelectorDefaults<
  NoSelectFields,
  NoAdditionalKeys,
  ImportableDeliverySelectSource,
  ImportableDeliverySelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'deliveryNumber', descriptionKey: 'displayName' },
};

// A picker over a site's announced deliveries that nothing was received of and that no import consignment carries
export function ImportableInboundDeliverySelector<TKeys extends string = never, TClearable extends boolean = false>({
  siteId,
  fieldKeys,
  ...props
}: ImportableInboundDeliverySelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      ImportableDeliverySelectSource,
      TClearable,
      ImportableDeliverySelectSort
    >
      label="Inbound Deliveries"
      placeholder="Select inbound deliveries"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint={siteId ? 'commerce-api/select-api/importable-inbound-deliveries' : undefined}
      params={siteId ? { siteId } : undefined}
    />
  );
}
