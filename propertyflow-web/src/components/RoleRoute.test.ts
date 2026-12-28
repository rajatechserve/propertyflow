import { describe, expect, it } from 'vitest';
import { roleHome } from './RoleRoute';

describe('roleHome', () => {
  it('routes each account type to its workspace', () => {
    expect(roleHome('ADMIN')).toBe('/admin/users');
    expect(roleHome('MANAGER')).toBe('/dashboard');
    expect(roleHome('TENANT')).toBe('/portal/dashboard');
  });
});
