// An in-memory stand-in for Supabase (PostgREST), served through Playwright routes. It has the row-level rules of the
// real migrations: shared workspaces and profiles are readable by every signed-in user, everything else only by its
// owner. One FakeBackend can serve several browser contexts (several users), and tests can make requests fail or
// slow down to check the error and loading states.
import { randomUUID } from 'node:crypto';
import type { BrowserContext } from '@playwright/test';

export const API = 'http://fake.supabase.test';
export type Row = Record<string, unknown>;
export interface TestUser { id: string; email: string; name?: string }

export const ANN: TestUser = { id: '11111111-1111-1111-1111-111111111111', email: 'ann@example.com', name: 'Ann Google' };
export const BO: TestUser = { id: '22222222-2222-2222-2222-222222222222', email: 'bo@example.com' };

const PK: Record<string, string[]> = {
  workspaces: ['user_id', 'key'],
  lessons: ['user_id', 'workspace_key', 'id'],
  tests: ['user_id', 'workspace_key', 'id'],
  roadmaps: ['user_id', 'workspace_key', 'id'],
  workspace_structures: ['user_id', 'workspace_key', 'kind'],
  revision_records: ['user_id', 'workspace_key', 'hash'],
  content_tombstones: ['user_id', 'workspace_key', 'kind', 'id'],
  shared_workspaces: ['owner_id', 'source_workspace_key'],
  shared_workspace_reactions: ['user_id', 'shared_id'],
  shared_workspace_reports: ['reporter_id', 'shared_id'],
  user_profiles: ['user_id'],
};

const OWNER_COLUMN: Record<string, string> = { shared_workspaces: 'owner_id', shared_workspace_reports: 'reporter_id' };
const READ_BY_ALL = new Set(['user_profiles']);

interface Failure { method: string; table: string; status: number; message: string; times: number }

export class FakeBackend {
  db: Record<string, Row[]> = Object.fromEntries(Object.keys(PK).map((table) => [table, []]));
  admins = new Set<string>();
  /** Rows returned by the admin_migration_status function. */
  migrationRows: Row[] = [];
  /** Added to every response, in milliseconds. */
  latencyMs = 0;
  /** When true every request fails like a lost connection. */
  offline = false;
  /** Every request seen, as "METHOD table". */
  log: string[] = [];
  private failures: Failure[] = [];

  /** Makes the next `times` matching requests fail with this status and message. method/table may be '*'. */
  fail(method: string, table: string, status = 500, message = 'Backend exploded', times = 1) {
    this.failures.push({ method, table, status, message, times });
  }

  count(method: string, table: string): number {
    return this.log.filter((entry) => entry === `${method} ${table}`).length;
  }

  rows(table: string, where: Row = {}): Row[] {
    return this.db[table].filter((row) => Object.entries(where).every(([key, value]) => row[key] === value));
  }

  /** Serves this backend to one browser context, signed in as `user` (or signed out when null). */
  async install(context: BrowserContext, user: TestUser | null) {
    await context.route(`${API}/**`, async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json' };
      const reply = (status: number, body: unknown = []) => route.fulfill({ status, headers, body: typeof body === 'string' ? body : JSON.stringify(body) });
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      if (this.offline) return route.abort('internetdisconnected');
      if (url.pathname.startsWith('/auth/v1/')) return reply(204, '');
      if (this.latencyMs) await new Promise((resolve) => setTimeout(resolve, this.latencyMs));

      const rpc = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);
      const view = url.pathname.match(/^\/rest\/v1\/(\w+)$/);
      const table = rpc?.[1] ?? view?.[1] ?? url.pathname;
      this.log.push(`${request.method()} ${table}`);
      const failure = this.failures.find((entry) => entry.times > 0 && (entry.method === '*' || entry.method === request.method()) && (entry.table === '*' || entry.table === table));
      if (failure) {
        failure.times -= 1;
        return reply(failure.status, { message: failure.message, code: 'FAKE', details: '', hint: '' });
      }
      if (!user) return reply(401, { message: 'JWT required', code: '401', details: '', hint: '' });

      if (rpc?.[1] === 'is_app_admin') return reply(200, this.admins.has(user.id) ? 'true' : 'false');
      if (rpc?.[1] === 'admin_migration_status') return this.admins.has(user.id) ? reply(200, this.migrationRows) : reply(403, { message: 'not an admin' });
      if (rpc) return reply(404, { message: `no function ${rpc[1]}` });
      if (view?.[1] === 'shared_workspace_stats') return reply(200, this.stats());
      if (!view || !this.db[view[1]]) return reply(404, { message: `no table ${table}` });
      return this.handleTable(view[1], user, request, url, reply);
    });
    if (user) {
      const session = {
        access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 360000,
        expires_at: Math.floor(Date.now() / 1000) + 360000,
        user: { id: user.id, email: user.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: user.name ? { full_name: user.name } : {}, created_at: '2026-01-01T00:00:00Z' },
      };
      await context.addInitScript((value) => localStorage.setItem('sb-fake-auth-token', value), JSON.stringify(session));
    }
  }

  private stats() {
    const counts = new Map<string, { shared_id: unknown; upvotes: number; downvotes: number; stars: number }>();
    for (const row of this.db.shared_workspace_reactions) {
      const entry = counts.get(String(row.shared_id)) ?? { shared_id: row.shared_id, upvotes: 0, downvotes: 0, stars: 0 };
      if (row.vote === 1) entry.upvotes += 1;
      if (row.vote === -1) entry.downvotes += 1;
      if (row.starred) entry.stars += 1;
      counts.set(String(row.shared_id), entry);
    }
    return [...counts.values()];
  }

  private filter(rows: Row[], params: URLSearchParams): Row[] {
    let out = rows;
    for (const [column, value] of params) {
      if (value.startsWith('eq.')) out = out.filter((row) => String(row[column]) === value.slice(3));
      else if (value.startsWith('in.')) {
        const set = new Set(value.slice(4, -1).split(','));
        out = out.filter((row) => set.has(String(row[column])));
      }
    }
    return out;
  }

  private async handleTable(table: string, user: TestUser, request: import('@playwright/test').Request, url: URL, reply: (status: number, body?: unknown) => Promise<void>) {
    const ownerColumn = OWNER_COLUMN[table] ?? 'user_id';
    const shared = table === 'shared_workspaces';
    const readable = this.db[table].filter((row) => (shared ? !row.hidden || row.owner_id === user.id : READ_BY_ALL.has(table) || row[ownerColumn] === user.id));
    const writable = this.db[table].filter((row) => row[ownerColumn] === user.id);
    const method = request.method();
    if (method === 'GET') {
      let rows = this.filter(readable, url.searchParams);
      const select = url.searchParams.get('select');
      if (select && select !== '*') {
        const columns = select.split(',');
        rows = rows.map((row) => Object.fromEntries(columns.map((column) => [column, row[column]])));
      }
      if (request.headers().accept?.includes('vnd.pgrst.object')) {
        return rows.length === 1 ? reply(200, rows[0]) : reply(406, { code: 'PGRST116', message: 'no rows', details: '', hint: '' });
      }
      return reply(200, rows);
    }
    if (method === 'DELETE') {
      const doomed = new Set(this.filter(writable, url.searchParams));
      this.db[table] = this.db[table].filter((row) => !doomed.has(row));
      return reply(204, '');
    }
    if (method === 'PATCH') {
      // A real update: only the rows the filter matches change (the body holds just the new column values).
      const changes = JSON.parse(request.postData() || '{}') as Row;
      if (changes[ownerColumn] !== undefined && changes[ownerColumn] !== user.id) return reply(403, { message: 'new row violates row-level security policy' });
      for (const row of this.filter(writable, url.searchParams)) Object.assign(row, changes);
      return reply(204, '');
    }
    if (method === 'POST') {
      const body = JSON.parse(request.postData() || '[]') as Row | Row[];
      for (const row of Array.isArray(body) ? body : [body]) {
        if (row[ownerColumn] !== undefined && row[ownerColumn] !== user.id) return reply(403, { message: 'new row violates row-level security policy' });
        if (table === 'shared_workspace_reactions' && this.db.shared_workspaces.some((share) => share.id === row.shared_id && share.owner_id === user.id)) {
          return reply(403, { message: 'cannot react to your own share' });
        }
        if (table === 'shared_workspace_reports') {
          if (this.db.shared_workspaces.some((share) => share.id === row.shared_id && share.owner_id === user.id)) return reply(403, { message: 'new row violates row-level security policy' });
          if (this.db[table].some((other) => other.reporter_id === user.id && other.shared_id === row.shared_id)) return reply(409, { message: 'duplicate key value violates unique constraint' });
        }
        const full: Row = { [ownerColumn]: user.id, ...row };
        if (shared) full.published_at = new Date().toISOString();
        const same = (other: Row) => PK[table].every((column) => other[column] === full[column]);
        const index = this.db[table].findIndex(same);
        if (index >= 0) this.db[table][index] = { ...this.db[table][index], ...full, published_at: this.db[table][index].published_at ?? full.published_at };
        else this.db[table].push(shared ? { id: randomUUID(), ...full } : full);
        if (shared) this.db[table].find(same)!.updated_at = new Date().toISOString();
      }
      return reply(201, []);
    }
    return reply(405, {});
  }
}
