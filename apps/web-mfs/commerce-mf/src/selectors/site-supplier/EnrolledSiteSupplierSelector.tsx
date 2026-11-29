import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { SupplierEnrollmentStatusValues } from '@/schemas/supplier-enrollments';
import { SiteSupplierSelector, type SiteSupplierSelectorProps } from './SiteSupplierSelector';

export type EnrolledSiteSupplierSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = DistributiveOmit<SiteSupplierSelectorProps<TKeys, TClearable>, 'enrollmentStatus'>;

// The suppliers enrolled at the session site — the only ones it can raise purchase orders and purchases with
export function EnrolledSiteSupplierSelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: EnrolledSiteSupplierSelectorProps<TKeys, TClearable>,
) {
  return (
    <SiteSupplierSelector<TKeys, TClearable> {...props} enrollmentStatus={SupplierEnrollmentStatusValues.ENROLLED} />
  );
}
