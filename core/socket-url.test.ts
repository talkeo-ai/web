import { describe, expect, it } from "vitest";

import { coreSocketUrl } from "./socket-url";

describe("coreSocketUrl", () => {
  it("takes the socket address when it is given", () => {
    expect(
      coreSocketUrl({
        NEXT_PUBLIC_CORE_WS_URL: "wss://socket.example",
        CORE_URL: "http://private.example",
      }),
    ).toBe("wss://socket.example");
  });

  it("derives it from the service's address otherwise", () => {
    expect(coreSocketUrl({ CORE_URL: "https://core.example/" })).toBe(
      "wss://core.example",
    );
    expect(coreSocketUrl({ CORE_URL: "http://localhost:59410" })).toBe(
      "ws://localhost:59410",
    );
    expect(coreSocketUrl({ CORE_URL: "HTTPS://core.example" })).toBe(
      "wss://core.example",
    );
  });

  it("gives none when there is no service", () => {
    expect(coreSocketUrl({})).toBeUndefined();
    expect(coreSocketUrl({ CORE_URL: "" })).toBeUndefined();
  });
});
