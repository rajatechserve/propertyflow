import CrudPage, { type FieldDef, type Row } from '../components/CrudPage';
import { PROPERTY_TYPES } from '../types';
import { humanizeEnum } from '../utils/format';

const fields: FieldDef[] = [
  { name: 'propertyName', label: 'Name', required: true },
  {
    name: 'propertyType',
    label: 'Type',
    type: 'select',
    required: true,
    options: PROPERTY_TYPES.map((t) => ({ value: t, label: humanizeEnum(t) })),
  },
  { name: 'address', label: 'Address', required: true },
  { name: 'city', label: 'City', required: true },
  { name: 'state', label: 'State', required: true },
  { name: 'pincode', label: 'Pincode', required: true },
  { name: 'description', label: 'Description', type: 'multiline' },
];

export default function PropertiesPage() {
  return (
    <CrudPage
      testId="properties-page"
      title="Properties"
      singular="property"
      path="/properties"
      fields={fields}
      columns={[
        { header: 'Name', render: (r: Row) => String(r.propertyName) },
        { header: 'Type', render: (r) => humanizeEnum(String(r.propertyType)) },
        { header: 'City', render: (r) => String(r.city) },
        { header: 'State', render: (r) => String(r.state) },
      ]}
    />
  );
}
