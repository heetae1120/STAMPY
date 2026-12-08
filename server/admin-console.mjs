import { PERMISSIONS, requirePermission } from './admin-permissions.mjs';
import { dashboard } from './admin-dashboard.mjs';
import { requireThat } from './validation.mjs';

// Phase 06 admin console API. Each route declares the permission the HTTP guard checks before it runs;
// handlers check any narrower permission themselves.
export function registerAdminConsoleRoutes(route) {
  const admin = (method, pattern, permission, fn) => route(method, pattern, fn, true, permission);
  admin('GET', /^\/admin\/console\/session$/, 'dashboard.read', async ({ tx, actor }) => {
    requireThat(actor.role === 'admin', '운영자 권한이 필요해요.', 403, 'FORBIDDEN');
    const roles = (await tx.query('SELECT id,name,description FROM admin_roles WHERE id=ANY($1) ORDER BY sort_order', [actor.adminRoles])).rows;
    return { id: actor.id, nickname: actor.nickname, roles, permissions: actor.permissions,
      labels: Object.fromEntries(actor.permissions.map(p => [p, PERMISSIONS[p]])) };
  });
  admin('GET', /^\/admin\/console\/dashboard$/, 'dashboard.read', ({ tx, actor, query, now }) => {
    requirePermission(actor, 'dashboard.read');
    return dashboard(tx, actor, query, now);
  });
}
