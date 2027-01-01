import { packer } from "./pack-copies";

/**
 * Where the microphone's packets pass on their way out (`mic-copies.ts`).
 *
 * Untouched until told to pack: a room that did not agree to it would hear
 * noise.
 */

// The page's types do not have a worker's side of this.
type Frame = { data: ArrayBuffer };
type Passing = {
  transformer: { readable: ReadableStream<Frame>; writable: WritableStream<Frame> };
};

let pack: ReturnType<typeof packer> | null = null;

self.addEventListener("message", (event: MessageEvent) => {
  if (event.data === "pack") pack = packer();
});

self.addEventListener("rtctransform", (event) => {
  const { transformer } = event as unknown as Passing;
  void transformer.readable
    .pipeThrough(
      new TransformStream<Frame, Frame>({
        transform(frame, out) {
          // Copied: the browser takes the frame's own memory when it leaves.
          if (pack) frame.data = pack(new Uint8Array(frame.data.slice(0))).buffer;
          out.enqueue(frame);
        },
      }),
    )
    .pipeTo(transformer.writable)
    // The line closed.
    .catch(() => {});
});

self.postMessage("ready");
