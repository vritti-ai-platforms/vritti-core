import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq } from '@vritti/api-sdk/drizzle-orm';
import { type NewSupplierPoEnrollmentSiteTerm, paymentTerms, supplierPoEnrollmentSiteTerms } from '@/db/schema';

export type SupplierPoEnrollmentSiteTermRow = { siteId: string; paymentTermId: string; paymentTermName: string };

@Injectable()
export class SupplierPoEnrollmentSiteTermsDomainRepository extends PrimaryBaseRepository<
  typeof supplierPoEnrollmentSiteTerms
> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierPoEnrollmentSiteTerms);
  }

  // Sets the payment term a supplier's orders for a receiving site carry, replacing the site's earlier one
  async upsert(term: NewSupplierPoEnrollmentSiteTerm): Promise<void> {
    await this.db
      .insert(supplierPoEnrollmentSiteTerms)
      .values(term)
      .onConflictDoUpdate({
        target: [supplierPoEnrollmentSiteTerms.supplierPoEnrollmentId, supplierPoEnrollmentSiteTerms.receivingSiteId],
        set: { paymentTermId: term.paymentTermId, updatedAt: new Date() },
      });
  }

  // Returns the receiving sites with a payment term of their own on an enrollment
  findByEnrollment(supplierPoEnrollmentId: string): Promise<SupplierPoEnrollmentSiteTermRow[]> {
    return this.db
      .select({
        siteId: supplierPoEnrollmentSiteTerms.receivingSiteId,
        paymentTermId: supplierPoEnrollmentSiteTerms.paymentTermId,
        paymentTermName: paymentTerms.name,
      })
      .from(supplierPoEnrollmentSiteTerms)
      .innerJoin(paymentTerms, eq(paymentTerms.id, supplierPoEnrollmentSiteTerms.paymentTermId))
      .where(eq(supplierPoEnrollmentSiteTerms.supplierPoEnrollmentId, supplierPoEnrollmentId))
      .orderBy(asc(supplierPoEnrollmentSiteTerms.createdAt));
  }

  // Whether a payment term is published, or undefined when the organization has no such term
  async findTermPublished(paymentTermId: string): Promise<boolean | undefined> {
    const [term] = await this.db
      .select({ isPublished: paymentTerms.isPublished })
      .from(paymentTerms)
      .where(eq(paymentTerms.id, paymentTermId))
      .limit(1);
    return term?.isPublished;
  }

  // Removes a receiving site's own payment term, returning whether it had one
  async deleteForSite(supplierPoEnrollmentId: string, receivingSiteId: string): Promise<boolean> {
    const removed = await this.db
      .delete(supplierPoEnrollmentSiteTerms)
      .where(
        and(
          eq(supplierPoEnrollmentSiteTerms.supplierPoEnrollmentId, supplierPoEnrollmentId),
          eq(supplierPoEnrollmentSiteTerms.receivingSiteId, receivingSiteId),
        ),
      )
      .returning({ id: supplierPoEnrollmentSiteTerms.id });
    return removed.length > 0;
  }
}
