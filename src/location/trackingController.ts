/** What the controller needs from the platform – expo-location in the app, fakes in tests. */
export interface TrackingApi<Options> {
  isRunning(): Promise<boolean>;
  start(options: Options): Promise<void>;
  stop(): Promise<void>;
}

/**
 * Start/stop of the background location updates, with one owner at a time (the ride that is
 * running now).
 *
 * All platform calls run one after the other, and each brings the platform in line with the
 * current owner. A newer `acquire` takes over from an older one, and a late `release` of the
 * older one is ignored. So overlapping effects (React StrictMode, restarting after a
 * permission change, leaving and rejoining) can never stop the updates the current ride needs.
 */
export interface TrackingController<Options> {
  /**
   * Starts the updates for a new owner. Resolves with a token for `release`, or `null` if a
   * newer `acquire` took over meanwhile (or the owner was released before the start). Rejects
   * if starting failed, e.g. because of a missing permission.
   */
  acquire(options: Options): Promise<number | null>;
  /** Stops the updates – but only if `token` still owns them. */
  release(token: number): Promise<void>;
  /** Stops updates that nobody owns, e.g. a task left over from an earlier app run. */
  stopUnowned(): Promise<void>;
}

export function createTrackingController<Options>(api: TrackingApi<Options>): TrackingController<Options> {
  let owner = 0; // 0 = nobody
  let lastToken = 0;
  let options: Options | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  /** Queues one step that makes the platform match the current owner. */
  const sync = (): Promise<boolean> => {
    const step = queue.then(async () => {
      const running = await api.isRunning().catch(() => false);
      if (owner !== 0 && options !== null) {
        if (!running) await api.start(options);
        return true;
      }
      if (running) await api.stop();
      return false;
    });
    queue = step.catch(() => undefined);
    return step;
  };

  return {
    async acquire(nextOptions) {
      const token = ++lastToken;
      owner = token;
      options = nextOptions;
      try {
        const running = await sync();
        return running && owner === token ? token : null;
      } catch (e) {
        if (owner === token) owner = 0;
        throw e;
      }
    },
    async release(token) {
      if (token !== owner) return;
      owner = 0;
      await sync().catch(() => undefined);
    },
    async stopUnowned() {
      if (owner !== 0) return;
      await sync().catch(() => undefined);
    },
  };
}
