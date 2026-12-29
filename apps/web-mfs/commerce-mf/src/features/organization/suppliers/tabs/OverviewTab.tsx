import { ORG_COMPANIES } from '@vritti/commerce-permissions/companies';
import { ORG_PEOPLE } from '@vritti/commerce-permissions/people';
import { useFeaturePath } from '@vritti/platform-ui';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { ExternalLink } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { NoTaxIdentityAlert } from '@/components/suppliers/NoTaxIdentityAlert';
import { TaxIdField } from '@/components/suppliers/TaxIdField';
import { type SupplierDetail, SupplierPartyTypeValues } from '@/schemas/suppliers';

interface OverviewTabProps {
  supplier: SupplierDetail;
}

export const OverviewTab = ({ supplier }: OverviewTabProps) => {
  const navigate = useNavigate();
  const isCompany = supplier.partyType === SupplierPartyTypeValues.COMPANY;
  const partyPath = useFeaturePath(
    isCompany ? ORG_COMPANIES.featureCode : ORG_PEOPLE.featureCode,
    buildSlug(supplier.partyName, supplier.partyId),
  );

  return (
    <div className="flex flex-col gap-6">
      <NoTaxIdentityAlert partyTaxId={supplier.partyTaxId} hasSalesTaxRegistration={supplier.hasSalesTaxRegistration} />
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <CardTitle>Details</CardTitle>
          {partyPath && (
            <Button
              variant="outline"
              size="sm"
              permission={isCompany ? ORG_COMPANIES.view : ORG_PEOPLE.view}
              startAdornment={<ExternalLink className="size-4" />}
              onClick={() => navigate(partyPath)}
            >
              View Details
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-6">
            <DetailField label="Name" type="string" value={supplier.partyName} />
            <DetailField label="Code" type="string" mono value={supplier.code} />
            <TaxIdField taxId={supplier.partyTaxId} taxIdType={supplier.partyTaxIdType} />
            <DetailField label="Purchasing Organizations" type="number" value={supplier.purchasingOrgCount} />
            <DetailField label="Legal Entities" type="number" value={supplier.legalEntityCount} />
            <DetailField
              label="Status"
              type="string"
              value={
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={supplier.isActive ? 'success' : 'outline'}>
                    {supplier.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                  {supplier.isCarrier && <Badge variant="secondary">Carrier</Badge>}
                  {supplier.isCustomsAgent && <Badge variant="secondary">Customs Agent</Badge>}
                  {supplier.isInsurer && <Badge variant="secondary">Insurer</Badge>}
                  {supplier.purchasingBlocked && <Badge variant="destructive">Purchasing Blocked</Badge>}
                  {supplier.postingBlocked && <Badge variant="destructive">Posting Blocked</Badge>}
                </div>
              }
            />
            <DetailField label="Notes" type="string" value={supplier.notes} className="col-span-2" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
