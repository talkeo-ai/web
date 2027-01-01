import { describe, expect, it } from "vitest";

import { PACKET_CAP, packer } from "./pack-copies";

/** What the room does with one, written from the agreed layout and not from the code. */
function unpack(packed: Uint8Array): number[][] {
  const sizes = Array.from(
    { length: packed[0]! },
    (_, i) => packed[1 + i * 2]! * 256 + packed[2 + i * 2]!,
  );
  let at = 1 + sizes.length * 2;
  const blocks = sizes.map((size) => [...packed.slice(at, (at += size))]);
  expect(at).toBe(packed.length);
  return blocks;
}

describe("copies of the packets before", () => {
  it("carries this one first and then up to three, newest to oldest", () => {
    const pack = packer();
    const sent = [[1], [2, 2], [3], [4, 4, 4], [5]].map((b) =>
      unpack(pack(Uint8Array.from(b))),
    );
    expect(sent).toEqual([
      [[1]],
      [[2, 2], [1]],
      [[3], [2, 2], [1]],
      [[4, 4, 4], [3], [2, 2], [1]],
      [[5], [4, 4, 4], [3], [2, 2]],
    ]);
  });

  it("writes the size of a block longer than one byte can say", () => {
    const long = new Uint8Array(300).fill(7);
    const packed = packer()(long);
    expect([...packed.slice(0, 3)]).toEqual([1, 1, 44]);
    expect(unpack(packed)).toEqual([[...long]]);
  });

  it("leaves out the oldest copies rather than outgrow what a network carries whole", () => {
    const pack = packer();
    for (let i = 0; i < 4; i++) pack(new Uint8Array(400).fill(i));
    const packed = pack(new Uint8Array(400).fill(9));
    expect(packed.length).toBeLessThanOrEqual(PACKET_CAP);
    expect(unpack(packed).map((b) => b[0])).toEqual([9, 3]);
  });

  it("never drops the packet itself, however big", () => {
    const pack = packer();
    pack(new Uint8Array(10));
    expect(unpack(pack(new Uint8Array(1400).fill(5)))).toHaveLength(1);
  });
});
