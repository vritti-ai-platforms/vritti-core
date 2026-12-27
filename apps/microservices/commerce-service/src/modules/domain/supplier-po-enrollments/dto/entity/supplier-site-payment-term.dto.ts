import type { SupplierPoEnrollmentSiteTermRow } from '../../repositories/supplier-po-enrollment-site-terms.repository';

export class SupplierSitePaymentTermDto {
  siteId: string;
  paymentTermId: string;
  paymentTermName: string;

  // Shapes a receiving site's own payment term for what one of our own sites supplies it
  static from(row: SupplierPoEnrollmentSiteTermRow): SupplierSitePaymentTermDto {
    const dto = new SupplierSitePaymentTermDto();
    dto.siteId = row.siteId;
    dto.paymentTermId = row.paymentTermId;
    dto.paymentTermName = row.paymentTermName;
    return dto;
  }
}
