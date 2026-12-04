import { describe, expect, it } from "vitest";

import { createLatestSaver } from "./latest-saver";

const tick = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A fake server that stores what it receives, each request taking its own time. */
function server(delays: Record<string, number>) {
  const received: string[] = [];
  let stored = "almanac";
  const send = async (v: string) => {
    received.push(v);
    await tick(delays[v] ?? 1);
    stored = v;
    return v;
  };
  return { send, received, stored: () => stored };
}

describe("createLatestSaver", () => {
  it("stores the last choice even when an earlier request is slow (Candy then Neon)", async () => {
    const s = server({ candy: 50, neon: 1 });
    const save = createLatestSaver(s.send);
    const candy = save("candy");
    await tick(5); // Candy is on the wire
    const neon = save("neon");
    const [a, b] = await Promise.all([candy, neon]);
    expect(s.stored()).toBe("neon");
    expect(s.received).toEqual(["candy", "neon"]); // one at a time, in order
    expect(a.latest).toBe(false); // its response must not repaint the screen
    expect(b).toEqual({ latest: true, result: "neon" });
  });

  it("skips choices superseded before they were sent", async () => {
    const s = server({ candy: 30 });
    const save = createLatestSaver(s.send);
    const first = save("candy");
    await tick(5); // Candy is on the wire; the next three arrive while it is
    const out = await Promise.all([first, save("neon"), save("zen"), save("tet")]);
    expect(s.received).toEqual(["candy", "tet"]);
    expect(s.stored()).toBe("tet");
    expect(out.map((o) => o.latest)).toEqual([false, false, false, true]);
  });

  it("keeps saving after a failed request", async () => {
    let fail = true;
    const save = createLatestSaver(async (v: string) => {
      if (fail) {
        fail = false;
        throw new Error("500");
      }
      return v;
    });
    await expect(save("candy")).rejects.toThrow("500");
    await expect(save("neon")).resolves.toEqual({ latest: true, result: "neon" });
  });
});

it("sends only the last of several choices made in the same moment", async () => {
  const s = server({});
  const save = createLatestSaver(s.send);
  await Promise.all([save("candy"), save("neon"), save("tet")]);
  expect(s.received).toEqual(["tet"]);
});
