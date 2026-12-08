import CrudPage, { type FieldDef } from '../components/CrudPage';
import { fullName } from '../utils/format';

const fields: FieldDef[] = [
  { name: 'firstName', label: 'First name', required: true },
  { name: 'lastName', label: 'Last name', required: true },
  { name: 'mobileNumber', label: 'Mobile', required: true },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'aadhaarNumber', label: 'Aadhaar' },
  { name: 'panNumber', label: 'PAN' },
  { name: 'emergencyContact', label: 'Emergency contact' },
  { name: 'address', label: 'Address', type: 'multiline' },
];

export default function TenantsPage() {
  return (
    <CrudPage
      testId="tenants-page"
      title="Tenants"
      singular="tenant"
      path="/tenants"
      fields={fields}
      columns={[
        { header: 'Name', render: (r) => fullName(r as never) },
        { header: 'Mobile', render: (r) => String(r.mobileNumber) },
        { header: 'Email', render: (r) => String(r.email ?? '') },
      ]}
    />
  );
}
