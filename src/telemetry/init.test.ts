import { context, propagation, trace } from '@opentelemetry/api';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('initTelemetry', () => {
  afterEach(() => {
    trace.disable();
    context.disable();
    propagation.disable();
    vi.resetModules();
    vi.unstubAllEnvs();
    delete process.env.OTEL_ENABLED;
    delete process.env.OTEL_SERVICE_NAME;
    delete process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
    delete process.env.OTEL_TRACES_SAMPLER_ARG;
  });

  it('returns null when OTEL_ENABLED is not set', async () => {
    const { initTelemetry } = await import('./init.js');
    const result = initTelemetry('1.0.0');
    expect(result).toBeNull();
  });

  it('returns null when OTEL_ENABLED is not "true"', async () => {
    process.env.OTEL_ENABLED = 'false';
    const { initTelemetry } = await import('./init.js');
    const result = initTelemetry('1.0.0');
    expect(result).toBeNull();
  });

  it('returns shutdown function when enabled', async () => {
    process.env.OTEL_ENABLED = 'true';
    const { initTelemetry } = await import('./init.js');
    const result = initTelemetry('1.0.0');
    expect(result).not.toBeNull();
    expect(typeof result?.shutdown).toBe('function');
    await result?.shutdown();
  });

  it('sets isOtelEnabled to true when initialized', async () => {
    process.env.OTEL_ENABLED = 'true';
    const { initTelemetry, isOtelEnabled } = await import('./init.js');
    expect(isOtelEnabled()).toBe(false);
    initTelemetry('1.0.0');
    expect(isOtelEnabled()).toBe(true);
    // cleanup
    const result = initTelemetry('1.0.0');
    await result?.shutdown();
  });
});

describe('redactUrl', () => {
  it('redacts sensitive query params', async () => {
    const { redactUrl } = await import('./init.js');
    const url = 'https://example.com/callback?code=secret&state=abc';
    const result = redactUrl(url);
    expect(result).toContain('code=%5BREDACTED%5D');
    expect(result).toContain('state=abc');
    expect(result).not.toContain('secret');
  });

  it('redacts access_token and refresh_token', async () => {
    const { redactUrl } = await import('./init.js');
    const url = 'https://example.com/api?access_token=abc&refresh_token=xyz';
    const result = redactUrl(url);
    expect(result).toContain('access_token=%5BREDACTED%5D');
    expect(result).toContain('refresh_token=%5BREDACTED%5D');
  });

  it('returns original string for invalid URLs', async () => {
    const { redactUrl } = await import('./init.js');
    const url = 'not-a-valid-url';
    expect(redactUrl(url)).toBe(url);
  });

  it('preserves URL without sensitive params', async () => {
    const { redactUrl } = await import('./init.js');
    const url = 'https://example.com/api?company_id=123';
    expect(redactUrl(url)).toBe(url);
  });
});

describe('resolveAttributeValueLengthLimit', () => {
  it('defaults to Infinity when neither env var is set', async () => {
    const { resolveAttributeValueLengthLimit } = await import('./init.js');
    expect(resolveAttributeValueLengthLimit({})).toBe(Number.POSITIVE_INFINITY);
  });

  it('uses OTEL_ATTRIBUTE_VALUE_LENGTH_LIMIT when the span-specific var is unset', async () => {
    const { resolveAttributeValueLengthLimit } = await import('./init.js');
    expect(resolveAttributeValueLengthLimit({ OTEL_ATTRIBUTE_VALUE_LENGTH_LIMIT: '256' })).toBe(
      256,
    );
  });

  it('prefers OTEL_SPAN_ATTRIBUTE_VALUE_LENGTH_LIMIT over OTEL_ATTRIBUTE_VALUE_LENGTH_LIMIT', async () => {
    const { resolveAttributeValueLengthLimit } = await import('./init.js');
    expect(
      resolveAttributeValueLengthLimit({
        OTEL_SPAN_ATTRIBUTE_VALUE_LENGTH_LIMIT: '128',
        OTEL_ATTRIBUTE_VALUE_LENGTH_LIMIT: '256',
      }),
    ).toBe(128);
  });

  it('falls back when the span-specific var is not a valid number', async () => {
    const { resolveAttributeValueLengthLimit } = await import('./init.js');
    expect(
      resolveAttributeValueLengthLimit({
        OTEL_SPAN_ATTRIBUTE_VALUE_LENGTH_LIMIT: 'abc',
        OTEL_ATTRIBUTE_VALUE_LENGTH_LIMIT: '256',
      }),
    ).toBe(256);
  });

  it('keeps Infinity when both vars are invalid', async () => {
    const { resolveAttributeValueLengthLimit } = await import('./init.js');
    expect(
      resolveAttributeValueLengthLimit({
        OTEL_SPAN_ATTRIBUTE_VALUE_LENGTH_LIMIT: '',
        OTEL_ATTRIBUTE_VALUE_LENGTH_LIMIT: '-1',
      }),
    ).toBe(Number.POSITIVE_INFINITY);
  });
});
