/**
 * Saves a value so that the last one asked for is the one that ends up stored.
 *
 * Requests run one after the other, never side by side, so the server applies them in the
 * order the user chose. A value that is already superseded when its turn comes is not sent at
 * all. Each call resolves with `latest: false` when a newer value was asked for meanwhile, so the
 * caller can ignore an outdated response instead of painting it over the newer choice.
 */
export type SaveOutcome<R> = { latest: true; result: R } | { latest: false; result?: R };

export function createLatestSaver<T, R>(send: (value: T) => Promise<R>) {
  let chain: Promise<unknown> = Promise.resolve();
  let newest = 0;

  return function save(value: T): Promise<SaveOutcome<R>> {
    const mine = ++newest;
    const run = chain
      .catch(() => undefined) // an earlier failure does not block later saves
      .then(async (): Promise<SaveOutcome<R>> => {
        if (mine !== newest) return { latest: false };
        const result = await send(value);
        return mine === newest ? { latest: true, result } : { latest: false, result };
      });
    chain = run;
    return run;
  };
}
