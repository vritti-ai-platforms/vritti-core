import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardHeader, CardSkeleton, CardTitle } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { Plus, UserRound } from 'lucide-react';
import { useSupplierOrderContacts } from '@/hooks/organization/suppliers';
import { ContactFunctionValues } from '@/schemas/companies';
import type { SupplierDetail } from '@/schemas/suppliers';
import { AddOrderContactDialog } from './forms/AddOrderContactDialog';

interface OrderContactTabProps {
  supplier: SupplierDetail;
}

// Who at the supplier company takes its orders: the company's contacts holding the Ordering function, or a way to give
// one of them that function
export const OrderContactTab = ({ supplier }: OrderContactTabProps) => {
  const addDialog = useDialog();
  const { data: contacts, isLoading } = useSupplierOrderContacts(supplier.id);

  if (isLoading) return <CardSkeleton />;

  return (
    <>
      {contacts && contacts.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {contacts.map((contact) => (
            <Card key={contact.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <CardTitle>{contact.childName}</CardTitle>
                {contact.functions.some((fn) => fn.function === ContactFunctionValues.ORDER && fn.isPrimary) && (
                  <Badge variant="success">Primary</Badge>
                )}
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-6">
                  <DetailField label="Job Title" type="string" value={contact.jobTitle} />
                  <DetailField label="Email" type="string" value={contact.childEmail} />
                  <DetailField label="Phone" type="string" value={contact.childPhone} mono />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Empty
          icon={<UserRound />}
          title="No order contact"
          description={`Pick who at ${supplier.partyName} takes this supplier's orders. Only the company's contacts can be picked; link people on its People tab.`}
          action={
            <Button
              permission={ORG_SUPPLIERS.edit}
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
            >
              Add Order Contact
            </Button>
          }
        />
      )}
      <Dialog
        handle={addDialog}
        icon={UserRound}
        title="Add Order Contact"
        description="Give one of the company's contacts the Ordering function."
        content={(close) => <AddOrderContactDialog supplier={supplier} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
