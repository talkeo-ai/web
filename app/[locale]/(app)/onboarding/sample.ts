import "server-only";

import type { CorePort } from "@/core";
import { createMockCore } from "@/core/mock";

/**
 * The stand-in a development preview is answered from, whatever service is
 * configured: sample data, kept in memory, that nothing else reads.
 */
let sample: CorePort | undefined;

export function sampleCore(): CorePort {
  return (sample ??= createMockCore());
}
