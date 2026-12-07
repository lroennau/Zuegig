import { describe, expect, it } from 'vitest';
import { emitLocationError, emitLocations, subscribeLocations } from './locationBus';
import { createTrackingController, type TrackingApi } from './trackingController';

function fakeApi(options: { failStart?: boolean; failIsRunning?: boolean; running?: boolean } = {}) {
  const calls: string[] = [];
  let running = options.running ?? false;
  const api: TrackingApi<string> = {
    async isRunning() {
      if (options.failIsRunning) throw new Error('not available');
      return running;
    },
    async start(opts) {
      calls.push(`start:${opts}`);
      if (options.failStart) throw new Error('permission missing');
      running = true;
    },
    async stop() {
      calls.push('stop');
      running = false;
    },
  };
  return { api, calls, isRunning: () => running };
}

describe('createTrackingController', () => {
  it('starts for an owner and stops when that owner releases', async () => {
    const fake = fakeApi();
    const tracking = createTrackingController(fake.api);
    const token = await tracking.acquire('opts');
    expect(token).not.toBeNull();
    expect(fake.isRunning()).toBe(true);
    await tracking.release(token!);
    expect(fake.calls).toEqual(['start:opts', 'stop']);
    expect(fake.isRunning()).toBe(false);
  });

  it('lets a newer owner take over; a late release of the old owner is ignored', async () => {
    const fake = fakeApi();
    const tracking = createTrackingController(fake.api);
    const first = await tracking.acquire('a');
    const second = await tracking.acquire('b'); // e.g. restart after "Always" was granted
    await tracking.release(first!);
    expect(fake.isRunning()).toBe(true);
    expect(fake.calls).toEqual(['start:a']);
    await tracking.release(second!);
    expect(fake.isRunning()).toBe(false);
  });

  it('survives overlapping effects (React StrictMode)', async () => {
    const fake = fakeApi();
    const tracking = createTrackingController(fake.api);
    const [first, second] = await Promise.all([tracking.acquire('a'), tracking.acquire('b')]);
    expect(first).toBeNull(); // superseded – the cancelled effect must not release anything
    expect(second).not.toBeNull();
    expect(fake.calls).toEqual(['start:b']);
    expect(fake.isRunning()).toBe(true);
  });

  it('ignores releases with a token it never handed out', async () => {
    const fake = fakeApi();
    const tracking = createTrackingController(fake.api);
    let token: number | null = null;
    const pending = tracking.acquire('a').then((t) => (token = t));
    await tracking.release(12345);
    await pending;
    expect(token).not.toBeNull();
    await tracking.release(token!);
    expect(fake.calls).toEqual(['start:a', 'stop']);
  });

  it('reports a failed start and keeps working afterwards', async () => {
    const fake = fakeApi({ failStart: true });
    const tracking = createTrackingController(fake.api);
    await expect(tracking.acquire('opts')).rejects.toThrow('permission missing');
    await tracking.stopUnowned();
    expect(fake.isRunning()).toBe(false);
  });

  it('stops a task left over from an earlier run, but not one a ride owns', async () => {
    const leftover = fakeApi({ running: true });
    await createTrackingController(leftover.api).stopUnowned();
    expect(leftover.calls).toEqual(['stop']);

    const fake = fakeApi();
    const tracking = createTrackingController(fake.api);
    await tracking.acquire('a');
    await tracking.stopUnowned();
    expect(fake.isRunning()).toBe(true);
  });

  it('treats an unavailable platform as "not running"', async () => {
    const fake = fakeApi({ failIsRunning: true });
    const tracking = createTrackingController(fake.api);
    await tracking.stopUnowned();
    expect(fake.calls).toEqual([]);
  });
});

describe('locationBus', () => {
  const location = { timestamp: 1, coords: { latitude: 52.5, longitude: 13.4 } };

  it('delivers to current subscribers only', () => {
    const received: number[] = [];
    const unsubscribe = subscribeLocations({ onLocations: (list) => received.push(list.length) });
    expect(emitLocations([location, location])).toBe(1);
    unsubscribe();
    expect(emitLocations([location])).toBe(0);
    expect(received).toEqual([2]);
  });

  it('keeps delivering when one listener throws, and forwards errors', () => {
    const errors: string[] = [];
    let delivered = 0;
    const a = subscribeLocations({
      onLocations: () => {
        throw new Error('boom');
      },
    });
    const b = subscribeLocations({ onLocations: () => delivered++, onError: (m) => errors.push(m) });
    const warn = console.warn;
    console.warn = () => {};
    try {
      expect(emitLocations([location])).toBe(2);
    } finally {
      console.warn = warn;
    }
    emitLocationError('kCLErrorDenied');
    a();
    b();
    expect(delivered).toBe(1);
    expect(errors).toEqual(['kCLErrorDenied']);
  });
});
