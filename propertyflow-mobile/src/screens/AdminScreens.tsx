import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, Loading, Notice, ScreenFrame } from '../components/ui';
import { money, useList } from '../hooks';
import { colors } from '../theme';

export type AdminResource = 'users' | 'organizations' | 'plans' | 'subscriptions';

type AdminUser = {
  id: string;
  email: string;
  fullName?: string | null;
  role: string;
  status: string;
  organizationUsers?: { organization: { name: string } }[];
};

type AdminOrganization = {
  id: string;
  name: string;
  slug: string;
  users?: { user: { email: string } }[];
};

type AdminPlan = {
  id: string;
  name: string;
  description?: string | null;
  monthlyPrice: string;
  annualPrice?: string | null;
  maxProperties?: number | null;
  maxUnits?: number | null;
  isActive: boolean;
};

type AdminSubscription = {
  id: string;
  status: string;
  startsAt: string;
  renewsAt?: string | null;
  plan: { name: string };
  organization: { name: string; users?: { user: { email: string } }[] };
};

const config: Record<
  AdminResource,
  { title: string; subtitle: string; path: string }
> = {
  users: {
    title: 'User administration',
    subtitle: 'Property owners, tenants and platform administrators.',
    path: '/admin/users',
  },
  organizations: {
    title: 'Organizations',
    subtitle: 'Managed property organizations and their owners.',
    path: '/admin/organizations',
  },
  plans: {
    title: 'Subscription plans',
    subtitle: 'Pricing and limits available to property owners.',
    path: '/admin/subscription-plans',
  },
  subscriptions: {
    title: 'Owner subscriptions',
    subtitle: 'Current organization billing and renewal status.',
    path: '/admin/subscriptions',
  },
};

export function AdminScreen({ resource }: { resource: AdminResource }) {
  const settings = config[resource];
  const list = useList<AdminUser | AdminOrganization | AdminPlan | AdminSubscription>(settings.path);

  return (
    <ScreenFrame
      title={settings.title}
      subtitle={settings.subtitle}
      refreshing={list.loading}
      onRefresh={() => void list.load()}
    >
      {list.error ? <Notice message={list.error} /> : null}
      {list.loading ? <Loading /> : null}
      {!list.loading && list.items.length === 0 ? (
        <Notice tone="info" message={`No ${settings.title.toLowerCase()} found.`} />
      ) : null}
      {list.items.map((item) => (
        <Card key={item.id}>
          {resource === 'users' ? renderUser(item as AdminUser) : null}
          {resource === 'organizations' ? renderOrganization(item as AdminOrganization) : null}
          {resource === 'plans' ? renderPlan(item as AdminPlan) : null}
          {resource === 'subscriptions' ? renderSubscription(item as AdminSubscription) : null}
        </Card>
      ))}
    </ScreenFrame>
  );
}

function StatusBadge({ value, positive = true }: { value: string; positive?: boolean }) {
  return (
    <View style={[styles.badge, positive ? styles.positiveBadge : styles.neutralBadge]}>
      <Text style={[styles.badgeText, !positive && styles.neutralBadgeText]}>
        {value.replace(/_/g, ' ')}
      </Text>
    </View>
  );
}

function renderUser(user: AdminUser) {
  const organization = user.organizationUsers?.[0]?.organization?.name;
  return (
    <>
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={styles.title}>{user.fullName || user.email}</Text>
          <Text style={styles.meta}>{user.email}</Text>
        </View>
        <StatusBadge value={user.status} positive={user.status === 'ACTIVE'} />
      </View>
      <Text style={styles.detail}>Role · {displayRole(user.role)}</Text>
      {organization ? <Text style={styles.detail}>Organization · {organization}</Text> : null}
    </>
  );
}

function renderOrganization(organization: AdminOrganization) {
  const owner = organization.users?.[0]?.user.email;
  return (
    <>
      <Text style={styles.title}>{organization.name}</Text>
      <Text style={styles.meta}>/{organization.slug}</Text>
      <Text style={styles.detail}>{owner ? `Owner · ${owner}` : 'No active owner assigned'}</Text>
    </>
  );
}

function renderPlan(plan: AdminPlan) {
  return (
    <>
      <View style={styles.headingRow}>
        <Text style={styles.title}>{plan.name}</Text>
        <StatusBadge value={plan.isActive ? 'ACTIVE' : 'INACTIVE'} positive={plan.isActive} />
      </View>
      {plan.description ? <Text style={styles.detail}>{plan.description}</Text> : null}
      <View style={styles.priceRow}>
        <Text style={styles.price}>{money(plan.monthlyPrice)}<Text style={styles.period}> / month</Text></Text>
        {plan.annualPrice ? <Text style={styles.meta}>{money(plan.annualPrice)} / year</Text> : null}
      </View>
      <Text style={styles.detail}>
        Limits · {plan.maxProperties ?? 'Unlimited'} properties · {plan.maxUnits ?? 'Unlimited'} units
      </Text>
    </>
  );
}

function renderSubscription(subscription: AdminSubscription) {
  const owner = subscription.organization.users?.[0]?.user.email;
  return (
    <>
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={styles.title}>{subscription.organization.name}</Text>
          <Text style={styles.meta}>{subscription.plan.name}</Text>
        </View>
        <StatusBadge value={subscription.status} positive={['ACTIVE', 'TRIALING'].includes(subscription.status)} />
      </View>
      {owner ? <Text style={styles.detail}>Owner · {owner}</Text> : null}
      <Text style={styles.detail}>Started · {formatDate(subscription.startsAt)}</Text>
      {subscription.renewsAt ? <Text style={styles.detail}>Renews · {formatDate(subscription.renewsAt)}</Text> : null}
    </>
  );
}

function displayRole(role: string) {
  return role === 'MANAGER' ? 'Property owner' : role.charAt(0) + role.slice(1).toLowerCase();
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

const styles = StyleSheet.create({
  headingRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  headingCopy: { flex: 1, gap: 3 },
  title: { flexShrink: 1, color: colors.text, fontSize: 16, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  detail: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  positiveBadge: { backgroundColor: colors.cardGreen },
  neutralBadge: { backgroundColor: colors.surfaceMuted },
  badgeText: { color: colors.success, fontSize: 9, fontWeight: '800', letterSpacing: 0.3 },
  neutralBadgeText: { color: colors.muted },
  priceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 10 },
  price: { color: colors.primary, fontSize: 18, fontWeight: '800' },
  period: { color: colors.muted, fontSize: 11, fontWeight: '500' },
});
