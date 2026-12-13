import { Card, CardContent } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { countryFlag } from '@vritti/quantum-ui/selects/iso-country';
import type { EntityDetails } from '@/schemas/entity-details';

interface OverviewTabProps {
  details: EntityDetails;
}

export const OverviewTab = ({ details }: OverviewTabProps) => (
  <Card>
    <CardContent className="flex flex-col gap-8 pt-6">
      <div>
        <h3 className="mb-4 text-sm font-semibold">Details</h3>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <DetailField label="Name" type="string" value={details.name} />
          <DetailField label="Code" type="string" value={details.code} mono />
          <DetailField
            label="Country"
            type="string"
            value={`${countryFlag(details.countryCode)} ${details.countryCode}`}
          />
          <DetailField label="Currency" type="string" value={details.currencyCode} mono />
        </div>
      </div>
    </CardContent>
  </Card>
);
