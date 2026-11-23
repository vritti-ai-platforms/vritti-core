import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { forwardRef } from 'react';
import { SiteSupplierSelector, type SiteSupplierSelectorProps } from './SiteSupplierSelector';

// The suppliers enrolled at the session site — the only ones it can raise purchase orders and purchases with
export const EnrolledSiteSupplierSelector = forwardRef<
  HTMLButtonElement,
  DistributiveOmit<SiteSupplierSelectorProps, 'enrollmentStatus'>
>((props, ref) => <SiteSupplierSelector ref={ref} enrollmentStatus="ENROLLED" {...props} />);
EnrolledSiteSupplierSelector.displayName = 'EnrolledSiteSupplierSelector';
