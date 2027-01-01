import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { EventsClientExtension } from '@modelcontextprotocol/client/ext/events';
import { EventsError } from '@modelcontextprotocol/server/ext/events';
import type { Request, Response } from 'express';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { getConfig, initRemoteConfig, loadRemoteServerConfig } from '../config.js';
import { createMcpServer } from '../mcp/handlers.js';
import { createMcpNodeHandler } from '../server/mcp-node-handler.js';
import { listenOnLoopback } from '../test-utils/loopback.js';
import { realFetch } from '../test-utils/setup.js';
import type { EventAuthorizer } from './authorize.js';
import { FREEE_EVENT_TYPES, type StoredEvent } from './catalog.js';
import { createFreeeEventsExtension } from './extension.js';

const NAME = 'accounting.expense_application.updated';

/** RedisEventLog の代わり。カーソルは「<読み終えた件数>-0」 */
class MemoryEventLog {
  readonly events: StoredEvent[] = [];

  async head() {
    return `${this.events.length}-0`;
  }

  async read(companyId: number, _name: string, cursor: string, limit: number) {
    const from = Number(cursor.split('-')[0]);
    const entries = this.events
      .map((event, index) => ({ event, cursor: `${index + 1}-0` }))
      .slice(from, from + limit)
      .filter(({ event }) => event.data.company_id === companyId);
    const end = Math.min(from + limit, this.events.length);
    return { entries, cursor: `${end}-0`, hasMore: end < this.events.length, truncated: false };
  }

  add(eventId: string, data: Partial<StoredEvent['data']> = {}) {
    this.events.push({
      eventId,
      timestamp: '2027-01-01T00:00:00.000Z',
      data: {
        id: 10,
        company_id: 1001,
        status: 'approved',
        applicant_id: 1,
        approval_action: 'approve',
        actor_id: 2,
        detail_path: '/api/1/expense_applications/10',
        ...data,
      },
    });
  }
}

const canView = vi.fn<EventAuthorizer['canView']>();
const assertCompanyMember = vi.fn<EventAuthorizer['assertCompanyMember']>();

beforeEach(() => {
  canView.mockReset().mockResolvedValue(true);
  assertCompanyMember.mockReset().mockResolvedValue(undefined);
  vi.stubEnv('ISSUER_URL', 'https://mcp.example.com');
  vi.stubEnv('JWT_SECRET', 'x'.repeat(32));
  initRemoteConfig(loadRemoteServerConfig());
  onTestFinished(() => {
    vi.unstubAllEnvs();
  });
});

async function setup(options: { enabled?: boolean } = {}) {
  const eventLog = new MemoryEventLog();
  const extensions =
    options.enabled === false
      ? []
      : [
          createFreeeEventsExtension({
            eventLog,
            authorizer: { canView, assertCompanyMember },
            checkIntervalMs: 20,
          }),
        ];
  const handler = createMcpNodeHandler(() =>
    createMcpServer(getConfig(), { remote: true, extensions }),
  );
  const { baseUrl, close } = await listenOnLoopback((req, res) => {
    Object.assign(req, {
      auth: { token: 't', clientId: 'c', scopes: [], extra: { userId: 'user-1' } },
    });
    void handler(req as Request, res as Response);
  });
  onTestFinished(close);

  const events = new EventsClientExtension();
  const client = new Client(
    { name: 'test', version: '1.0.0' },
    { versionNegotiation: { mode: 'auto' }, extensions: [events] },
  );
  await client.connect(
    new StreamableHTTPClientTransport(new URL('/mcp', baseUrl), { fetch: realFetch }),
  );
  onTestFinished(() => client.close());

  const subscribe = async (
    delivery: 'push' | 'poll',
    args: Record<string, unknown> = {},
    cursor?: string,
  ) => {
    const subscription = await events.subscribe({
      name: NAME,
      arguments: { company_id: 1001, ...args },
      delivery,
      cursor,
    });
    const iterator = subscription[Symbol.asyncIterator]();
    return { next: async () => (await iterator.next()).value?.eventId as string | undefined };
  };
  return { eventLog, events, subscribe };
}

describe('freee events extension', () => {
  it('is not advertised without the extension', async () => {
    const { events } = await setup({ enabled: false });
    expect(events.supported).toBe(false);
  });

  it('lists the event types with poll and push only', async () => {
    const { events } = await setup();
    const { events: types } = await events.list();
    expect(types.map((type) => type.name)).toEqual(FREEE_EVENT_TYPES.map((type) => type.name));
    for (const type of types) expect([...type.delivery].sort()).toEqual(['poll', 'push']);
  });

  it('pushes only new events that match and that the user may view', async () => {
    const { eventLog, subscribe } = await setup();
    eventLog.add('before');
    const { next } = await subscribe('push', { approval_action: ['approve'] });
    canView.mockImplementation(async (_user, data) => data.id !== 99);

    eventLog.add('other-company', { company_id: 2002 });
    eventLog.add('other-action', { approval_action: 'feedback' });
    eventLog.add('hidden', { id: 99 });
    eventLog.add('visible');

    expect(await next()).toBe('visible');
    expect(canView.mock.calls.map(([user, data]) => [user, data.id])).toEqual([
      ['user-1', 99],
      ['user-1', 10],
    ]);
  });

  it('polls from a cursor, across pages', async () => {
    const { eventLog, subscribe } = await setup();
    for (let i = 1; i <= 45; i++) eventLog.add(`e${i}`);

    const { next } = await subscribe('poll', {}, '1-0');

    const received: (string | undefined)[] = [];
    for (let i = 2; i <= 45; i++) received.push(await next());
    expect(received).toEqual(Array.from({ length: 44 }, (_, i) => `e${i + 2}`));
  });

  it('retries an event whose permission check failed, without losing or repeating others', async () => {
    const { eventLog, subscribe } = await setup();
    const { next } = await subscribe('push');
    canView
      .mockResolvedValueOnce(true)
      .mockRejectedValueOnce(new Error('HTTP 429'))
      .mockRejectedValueOnce(new Error('HTTP 503'));

    eventLog.add('first');
    eventLog.add('second');

    expect(await next()).toBe('first');
    expect(await next()).toBe('second');
    expect(canView).toHaveBeenCalledTimes(4);
  });

  it('refuses a company the user does not belong to', async () => {
    const { subscribe } = await setup();
    assertCompanyMember.mockRejectedValue(new EventsError('forbidden', 'not a member'));
    await expect(subscribe('push')).rejects.toMatchObject({ kind: 'forbidden' });
  });

  it('ends the subscription when access is revoked', async () => {
    const { eventLog, subscribe } = await setup();
    const { next } = await subscribe('push');
    canView.mockRejectedValue(new EventsError('forbidden', 'revoked'));
    eventLog.add('event');
    await expect(next()).rejects.toMatchObject({ kind: 'forbidden' });
  });

  it.each([
    { company_id: undefined },
    { status: ['unknown'] },
  ])('refuses invalid arguments %j', async (args) => {
    const { subscribe } = await setup();
    await expect(subscribe('push', args)).rejects.toMatchObject({ kind: 'invalidParams' });
  });

  it('refuses a malformed cursor', async () => {
    const { subscribe } = await setup();
    await expect(subscribe('poll', {}, 'not-a-cursor')).rejects.toMatchObject({
      kind: 'invalidParams',
    });
  });
});
