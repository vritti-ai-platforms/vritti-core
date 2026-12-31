import type { SelectorFilterComponent } from '@vritti/quantum-ui/Select';
import type { SupplierPicker } from '@/selectors/supplier';
import type {
  InboundDeliveryWritePermissions,
  UseAddInboundDeliveryLines,
  UseCancelInboundDelivery,
  UseCreateInboundDelivery,
  UseDeleteInboundDelivery,
  UseInboundDeliveriesTable,
  UseInboundDelivery,
  UseInboundDeliveryCounts,
  UseInboundDeliveryLinesTable,
  UseReceiptBlockers,
  UseRemoveInboundDeliveryLine,
  UseUpdateInboundDelivery,
  UseUpdateInboundDeliveryLine,
  UseUpdateInboundDeliveryStatus,
} from './types';

export interface InboundDeliveryMutationsBinding {
  permissions: InboundDeliveryWritePermissions;
  SupplierSelector: SupplierPicker;

  useCreate: UseCreateInboundDelivery;
  useUpdate: UseUpdateInboundDelivery;
  useUpdateStatus: UseUpdateInboundDeliveryStatus;
  useCancel: UseCancelInboundDelivery;
  useDelete: UseDeleteInboundDelivery;
  useAddLines: UseAddInboundDeliveryLines;
  useUpdateLine: UseUpdateInboundDeliveryLine;
  useRemoveLine: UseRemoveInboundDeliveryLine;
}

export interface InboundDeliveriesBinding {
  viewPermission: string;
  receivePermission: string;
  spansSites: boolean;
  SupplierFilter: SelectorFilterComponent;

  tableKey: readonly unknown[];
  tableSlug: string;
  linesTableKey: (id: string) => readonly unknown[];
  linesTableSlug: (id: string) => string;

  useTable: UseInboundDeliveriesTable;
  useInboundDelivery: UseInboundDelivery;
  useInboundDeliveryCounts: UseInboundDeliveryCounts;
  useReceiptBlockers: UseReceiptBlockers;
  useLinesTable: UseInboundDeliveryLinesTable;

  mutations?: InboundDeliveryMutationsBinding;
}
