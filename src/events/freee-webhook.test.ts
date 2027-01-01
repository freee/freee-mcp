import express from 'express';
import { describe, expect, it, vi } from 'vitest';
import { requestOnLoopback } from '../test-utils/loopback.js';
import type { StoredEvent } from './catalog.js';
import { createFreeeWebhookHandlers, FREEE_WEBHOOK_PATH } from './freee-webhook.js';

const TOKEN = 'verification-token';

function notification(overrides: Record<string, unknown> = {}) {
  return {
    id: 'notification-1',
    application_id: 1,
    resource: 'accounting:expense_application',
    action: 'updated',
    created_at: '2022-09-11T21:42:56+09:00',
    expense_application: {
      id: 10,
      company_id: 1001,
      status: 'approved',
      applicant_id: 1,
      approval_action: 'approve',
      actor_id: 2,
    },
    ...overrides,
  };
}

async function setup(append = vi.fn(async (_name: string, _event: StoredEvent) => true)) {
  const app = express();
  app.post(
    FREEE_WEBHOOK_PATH,
    ...createFreeeWebhookHandlers({ verificationToken: TOKEN, eventLog: { append } }),
  );
  const client = await requestOnLoopback(app);
  return {
    append,
    post: (body: unknown, token = TOKEN) =>
      client
        .post(FREEE_WEBHOOK_PATH)
        .set('x-freee-token', token)
        .set('Content-Type', 'application/json')
        .send(typeof body === 'string' ? body : JSON.stringify(body)),
  };
}

describe('freee webhook receiver', () => {
  it('stores a notification as an event', async () => {
    const { append, post } = await setup();

    const res = await post(notification());

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'accepted' });
    expect(append).toHaveBeenCalledWith('accounting.expense_application.updated', {
      eventId: 'notification-1',
      timestamp: '2022-09-11T12:42:56.000Z',
      data: {
        id: 10,
        company_id: 1001,
        status: 'approved',
        applicant_id: 1,
        approval_action: 'approve',
        actor_id: 2,
        detail_path: '/api/1/expense_applications/10',
      },
    });
  });

  it('acknowledges a notification it already has', async () => {
    const { post } = await setup(vi.fn(async () => false));
    const res = await post(notification());
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'duplicate' });
  });

  it.each(['wrong-token', ''])('rejects the token %j', async (token) => {
    const { append, post } = await setup();
    expect((await post(notification(), token)).status).toBe(401);
    expect(append).not.toHaveBeenCalled();
  });

  it.each([
    { resource: 'hr:employee' },
    { resource: 'accounting:toString' },
    { resource: 'accounting' },
    { action: 'destroyed' },
  ])('acknowledges and drops %j', async (overrides) => {
    const { append, post } = await setup();
    const res = await post(notification(overrides));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ignored' });
    expect(append).not.toHaveBeenCalled();
  });

  it.each([
    ['malformed JSON', '{', 400],
    ['a missing body', {}, 400],
    ['a missing application', notification({ expense_application: undefined }), 400],
    ['an invalid date', notification({ created_at: 'yesterday' }), 400],
    ['an oversized body', notification({ padding: 'x'.repeat(70_000) }), 413],
  ])('rejects %s', async (_label, body, status) => {
    const { append, post } = await setup();
    expect((await post(body)).status).toBe(status);
    expect(append).not.toHaveBeenCalled();
  });

  it('does not acknowledge a notification it could not store', async () => {
    const { post } = await setup(
      vi.fn(async () => {
        throw new Error('redis down');
      }),
    );
    expect((await post(notification())).status).toBe(500);
  });
});
