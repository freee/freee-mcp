import express from 'express';
import { describe, expect, it } from 'vitest';
import { requestOnLoopback } from '../test-utils/loopback.js';
import { TRUST_PROXY } from './trust-proxy.js';

// The test client connects from 127.0.0.1, standing in for a local reverse proxy.
async function resolveIp(xff?: string): Promise<string> {
  const app = express();
  app.set('trust proxy', TRUST_PROXY);
  app.get('/ip', (req, res) => {
    res.json({ ip: req.ip });
  });
  const req = (await requestOnLoopback(app)).get('/ip');
  const res = await (xff === undefined ? req : req.set('X-Forwarded-For', xff));
  return (res.body as { ip: string }).ip;
}

describe('TRUST_PROXY', () => {
  it('skips every private proxy hop and returns the client address', async () => {
    // client, then two private proxy hops
    expect(await resolveIp('203.0.113.10, 10.0.1.5, 10.0.2.7')).toBe('203.0.113.10');
  });

  it('ignores entries the client put in X-Forwarded-For itself', async () => {
    expect(await resolveIp('198.51.100.1, 203.0.113.10, 10.0.1.5')).toBe('203.0.113.10');
  });

  it('trusts all private IPv4 ranges and IPv6 unique local addresses', async () => {
    expect(await resolveIp('203.0.113.10, 172.16.0.1, 192.168.0.1, fd00::1')).toBe('203.0.113.10');
  });

  it('returns the connection peer when there is no X-Forwarded-For', async () => {
    expect(await resolveIp()).toBe('127.0.0.1');
  });
});
