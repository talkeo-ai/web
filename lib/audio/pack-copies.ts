/**
 * A packet of their voice with copies of the ones before it.
 *
 * Some lines lose a third of the packets for a while, and only sending the
 * sound again saves it. Asking for it again costs a whole round trip; a copy in
 * the next packet costs 20 ms. Three copies give back 98.8% of the sound at a
 * third lost, against 67% with none (measured 1/jan).
 *
 * The room unpacks it, so this layout is agreed with it: how many blocks, one
 * byte; the size of each, two bytes, high one first; then the blocks, this
 * packet's first and the copies after it, newest to oldest.
 */

/** How many packets back each one carries. 60 ms, what the room waits at most. */
export const COPIES = 3;
/** Under what any network carries in one piece, with room for the headers. */
export const PACKET_CAP = 1100;

export function packer(copies = COPIES): (now: Uint8Array) => Uint8Array<ArrayBuffer> {
  let before: Uint8Array[] = [];
  return (now) => {
    const blocks = [now];
    let size = 3 + now.length;
    for (const copy of before) {
      if (size + 2 + copy.length > PACKET_CAP) break;
      blocks.push(copy);
      size += 2 + copy.length;
    }
    const packed = new Uint8Array(size);
    packed[0] = blocks.length;
    let at = 1;
    for (const block of blocks) {
      packed[at++] = block.length >> 8;
      packed[at++] = block.length & 0xff;
    }
    for (const block of blocks) {
      packed.set(block, at);
      at += block.length;
    }
    before = [now, ...before].slice(0, copies);
    return packed;
  };
}
