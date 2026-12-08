import CrudPage, { type FieldDef } from '../components/CrudPage';
import { AGREEMENT_STATUSES } from '../types';
import { formatDate, formatMoney, fullName, humanizeEnum } from '../utils/format';

const fields: FieldDef[] = [
  {
    name: 'tenantId',
    label: 'Tenant',
    required: true,
    createOnly: true,
    remote: { path: '/tenants', toOption: (r) => ({ value: r.id, label: fullName(r as never) }) },
  },
  {
    name: 'propertyId',
    label: 'Property',
    required: true,
    createOnly: true,
    remote: { path: '/properties', toOption: (r) => ({ value: r.id, label: String(r.propertyName) }) },
  },
  {
    name: 'unitId',
    label: 'Unit',
    required: true,
    createOnly: true,
    remote: { path: '/units', toOption: (r) => ({ value: r.id, label: String(r.unitNumber) }) },
  },
  { name: 'startDate', label: 'Start date', type: 'date', required: true },
  { name: 'endDate', label: 'End date', type: 'date', required: true },
  { name: 'monthlyRent', label: 'Monthly rent', type: 'number', step: '0.01', required: true },
  { name: 'securityDeposit', label: 'Security deposit', type: 'number', step: '0.01', required: true },
  { name: 'dueDay', label: 'Due day', type: 'number', step: '1', required: true },
  {
    name: 'status',
    label: 'Status',
    type: 'select',
    options: AGREEMENT_STATUSES.map((s) => ({ value: s, label: humanizeEnum(s) })),
  },
];

export default function AgreementsPage() {
  return (
    <CrudPage
      testId="agreements-page"
      title="Agreements"
      singular="agreement"
      path="/agreements"
      fields={fields}
      columns={[
        {
          header: 'Tenant',
          render: (r) => (r.tenant ? fullName(r.tenant as never) : ''),
        },
        {
          header: 'Property',
          render: (r) => String((r.property as { propertyName?: string } | null)?.propertyName ?? ''),
        },
        { header: 'Unit', render: (r) => String((r.unit as { unitNumber?: string } | null)?.unitNumber ?? '') },
        { header: 'Rent', render: (r) => formatMoney(r.monthlyRent as string) },
        { header: 'Ends', render: (r) => formatDate(r.endDate as string) },
        { header: 'Status', render: (r) => humanizeEnum(String(r.status)) },
      ]}
    />
  );
}
