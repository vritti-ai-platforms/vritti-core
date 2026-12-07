import { ORG_PACKAGING_TYPES } from '@vritti/commerce-permissions/packaging-types';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageContent, PageContentPanel } from '@vritti/quantum-ui/PageContent';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import { Package, Plus } from 'lucide-react';
import { useState } from 'react';
import { PackagingTypeDetailPanel, PackagingTypesListPanel } from './components';
import { AddPackagingTypeDialog } from './forms/AddPackagingTypeDialog';

export const PackagingTypesPage = () => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const addDialog = useDialog();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Packaging Types"
        description="The packages your team packs orders in, each with a default size and the packaging items it uses."
        actions={
          <Button
            onClick={addDialog.open}
            startAdornment={<Plus className="size-4" />}
            permission={ORG_PACKAGING_TYPES.add}
          >
            Add Packaging Type
          </Button>
        }
      />

      <PageContent>
        <PermissionGate
          permission={ORG_PACKAGING_TYPES.view}
          fallback={({ reason, title, tip }) => (
            <PageContentPanel
              isEmpty
              emptyState={<Empty icon={<PermissionLockIcon reason={reason} />} title={title} description={tip} />}
            />
          )}
        >
          <PackagingTypesListPanel selectedId={selectedId} onSelect={setSelectedId} onAdd={addDialog.open} />
          <PackagingTypeDetailPanel packagingTypeId={selectedId} onDeleted={() => setSelectedId(null)} />
        </PermissionGate>
      </PageContent>

      <Dialog
        handle={addDialog}
        icon={Package}
        title="Add Packaging Type"
        description="Give the packaging type a code, a name and the size of one package. Add its items next."
        content={(close) => (
          <AddPackagingTypeDialog
            onSuccess={(id) => {
              setSelectedId(id);
              close();
            }}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
