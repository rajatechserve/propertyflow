import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import {
  createProperty,
  createTenant,
  errorMessage,
  listProperties,
  listTenants,
} from '../api/client';
import { AppButton, Card, Field, Loading, Notice, ScreenFrame } from '../components/ui';
import type { Property, Tenant } from '../types';
import { colors } from '../theme';
import { validatePincode, validateTenantInput } from '../utils/validation';

type Kind = 'properties' | 'tenants';

const emptyProperty = {
  propertyName: '',
  propertyType: 'APARTMENT',
  address: '',
  city: '',
  state: '',
  pincode: '',
};

const emptyTenant = {
  firstName: '',
  lastName: '',
  mobileNumber: '',
  email: '',
};
const propertyTypes = ['APARTMENT', 'INDEPENDENT_HOUSE', 'COMMERCIAL', 'PG', 'HOSTEL'];

export function ResourceScreen({ kind }: { kind: Kind }) {
  const isProperties = kind === 'properties';
  const title = isProperties ? 'Properties' : 'Tenants';
  const [properties, setProperties] = useState<Property[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [propertyForm, setPropertyForm] = useState(emptyProperty);
  const [tenantForm, setTenantForm] = useState(emptyTenant);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      if (isProperties) {
        const page = await listProperties({ page: 1, limit: 50, search: appliedSearch });
        setProperties(page.items);
      } else {
        const page = await listTenants({ page: 1, limit: 50, search: appliedSearch });
        setTenants(page.items);
      }
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, isProperties]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit() {
    setError('');
    setNotice('');
    if (isProperties) {
      const required = [
        propertyForm.propertyName,
        propertyForm.address,
        propertyForm.city,
        propertyForm.state,
        propertyForm.pincode,
      ];
      if (required.some((value) => !value.trim()) || !validatePincode(propertyForm.pincode)) {
        setError('Complete every required field and enter a 6-digit pincode.');
        return;
      }
    } else {
      const validationError = validateTenantInput(tenantForm);
      if (validationError) {
        setError(validationError);
        return;
      }
    }
    setSaving(true);
    try {
      if (isProperties) {
        await createProperty(propertyForm);
        setPropertyForm(emptyProperty);
      } else {
        await createTenant({
          ...tenantForm,
          email: tenantForm.email.trim() || undefined,
        });
        setTenantForm(emptyTenant);
      }
      setShowForm(false);
      setNotice(`${isProperties ? 'Property' : 'Tenant'} added successfully.`);
      await load();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScreenFrame title={title} subtitle={`Search and manage your ${title.toLowerCase()}.`} onRefresh={() => void load()} refreshing={loading}>
      {error ? <Notice message={error} /> : null}
      {notice ? <Notice message={notice} tone="success" /> : null}
      <Field
        label={`Search ${title.toLowerCase()}`}
        value={search}
        onChangeText={setSearch}
        placeholder={isProperties ? 'Name, city or address' : 'Name, email or mobile'}
      />
      <AppButton title="Search" secondary onPress={() => setAppliedSearch(search.trim())} />
      <AppButton
        title={`${showForm ? 'Cancel' : `Add ${isProperties ? 'property' : 'tenant'}`}`}
        onPress={() => {
          setShowForm((value) => !value);
          setError('');
        }}
      />
      {showForm ? (
        <Card style={styles.form}>
          <Text style={styles.formTitle}>New {isProperties ? 'property' : 'tenant'}</Text>
          {isProperties ? (
            <>
              <Field
                label="Property name"
                value={propertyForm.propertyName}
                onChangeText={(value) => setPropertyForm({ ...propertyForm, propertyName: value })}
              />
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Property type ${propertyForm.propertyType.replace(/_/g, ' ')}. Tap to change.`}
                onPress={() => {
                  const index = propertyTypes.indexOf(propertyForm.propertyType);
                  const next = propertyTypes[(index + 1) % propertyTypes.length];
                  if (next) setPropertyForm({ ...propertyForm, propertyType: next });
                }}
                style={styles.typePicker}
              >
                <Text style={styles.typeLabel}>Property type</Text>
                <Text style={styles.typeValue}>
                  {propertyForm.propertyType.replace(/_/g, ' ')} · Tap to change
                </Text>
              </TouchableOpacity>
              <Field
                label="Address"
                value={propertyForm.address}
                onChangeText={(value) => setPropertyForm({ ...propertyForm, address: value })}
              />
              <Field
                label="City"
                value={propertyForm.city}
                onChangeText={(value) => setPropertyForm({ ...propertyForm, city: value })}
              />
              <Field
                label="State"
                value={propertyForm.state}
                onChangeText={(value) => setPropertyForm({ ...propertyForm, state: value })}
              />
              <Field
                label="Pincode"
                value={propertyForm.pincode}
                onChangeText={(value) => setPropertyForm({ ...propertyForm, pincode: value })}
                keyboardType="number-pad"
              />
            </>
          ) : (
            <>
              <Field
                label="First name"
                value={tenantForm.firstName}
                onChangeText={(value) => setTenantForm({ ...tenantForm, firstName: value })}
              />
              <Field
                label="Last name"
                value={tenantForm.lastName}
                onChangeText={(value) => setTenantForm({ ...tenantForm, lastName: value })}
              />
              <Field
                label="Mobile number"
                value={tenantForm.mobileNumber}
                onChangeText={(value) => setTenantForm({ ...tenantForm, mobileNumber: value.replace(/\D/g, '').slice(0, 10) })}
                keyboardType="phone-pad"
              />
              <Field
                label="Email (optional)"
                value={tenantForm.email}
                onChangeText={(value) => setTenantForm({ ...tenantForm, email: value })}
                keyboardType="email-address"
              />
            </>
          )}
          <AppButton title="Save" onPress={() => void submit()} disabled={saving} />
        </Card>
      ) : null}

      {loading ? <Loading /> : null}
      {!loading && isProperties && properties.length === 0 ? (
        <Notice message="No properties found. Add a property to get started." tone="info" />
      ) : null}
      {!loading && isProperties
        ? properties.map((property) => (
            <Card key={property.id}>
              <Text style={styles.cardTitle}>{property.propertyName}</Text>
              <Text style={styles.detail}>{property.propertyType.replace(/_/g, ' ')}</Text>
              <Text style={styles.detail}>{property.address}</Text>
              <Text style={styles.detail}>
                {property.city}, {property.state} {property.pincode}
              </Text>
            </Card>
          ))
        : null}
      {!loading && !isProperties && tenants.length === 0 ? (
        <Notice message="No tenants found. Add a tenant to get started." tone="info" />
      ) : null}
      {!loading && !isProperties
        ? tenants.map((tenant) => (
            <Card key={tenant.id}>
              <Text style={styles.cardTitle}>
                {tenant.firstName} {tenant.lastName}
              </Text>
              <Text style={styles.detail}>{tenant.mobileNumber}</Text>
              {tenant.email ? <Text style={styles.detail}>{tenant.email}</Text> : null}
            </Card>
          ))
        : null}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12, marginTop: 2 },
  formTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  cardTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  detail: { color: colors.muted, fontSize: 13 },
  typePicker: {
    gap: 7,
    minHeight: 55,
    padding: 11,
    justifyContent: 'center',
    borderRadius: 9,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typeLabel: { color: colors.text, fontSize: 13, fontWeight: '600' },
  typeValue: { color: colors.primary, fontSize: 13 },
});
