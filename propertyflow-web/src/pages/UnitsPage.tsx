import CrudPage, { type FieldDef } from '../components/CrudPage';
import { UNIT_STATUSES } from '../types';
import { formatMoney, humanizeEnum } from '../utils/format';

const fields: FieldDef[] = [
  {
    name: 'propertyId',
    label: 'Property',
    required: true,
    createOnly: true,
    remote: {
      path: '/properties',
      toOption: (r) => ({ value: r.id, label: String(r.propertyName) }),
    },
  },
  { name: 'unitNumber', label: 'Unit number', required: true },
  { name: 'floor', label: 'Floor', type: 'number', step: '1' },
  { name: 'rentAmount', label: 'Rent', type: 'number', step: '0.01', required: true },
  { name: 'maintenanceAmount', label: 'Maintenance', type: 'number', step: '0.01' },
  {
    name: 'status',
    label: 'Status',
    type: 'select',
    options: UNIT_STATUSES.map((s) => ({ value: s, label: humanizeEnum(s) })),
  },
];

export default function UnitsPage() {
  return (
    <CrudPage
      testId="units-page"
      title="Units"
      singular="unit"
      path="/units"
      fields={fields}
      columns={[
        { header: 'Unit', render: (r) => String(r.unitNumber) },
        {
          header: 'Property',
          render: (r) => String((r.property as { propertyName?: string } | null)?.propertyName ?? ''),
        },
        { header: 'Rent', render: (r) => formatMoney(r.rentAmount as string) },
        { header: 'Status', render: (r) => humanizeEnum(String(r.status)) },
      ]}
    />
  );
}
