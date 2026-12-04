import { describe, expect, it } from "vitest";

import { roomAboveKeyboard } from "./keyboard";

const phone = { full: 763, height: 763, top: 0, scale: 1, typing: false };

describe("roomAboveKeyboard", () => {
  it("leaves the screen alone when nobody is typing", () => {
    expect(roomAboveKeyboard({ ...phone, height: 420 })).toBeNull();
  });

  it("gives the visible height and place while the keyboard is up", () => {
    expect(roomAboveKeyboard({ ...phone, typing: true, height: 427.5, top: 18.4 })).toEqual({
      height: 428,
      top: 18,
    });
  });

  it("does not take a browser toolbar for a keyboard", () => {
    expect(roomAboveKeyboard({ ...phone, typing: true, height: 680 })).toBeNull();
  });

  it("does not take a zoom for a keyboard", () => {
    expect(roomAboveKeyboard({ ...phone, typing: true, height: 380, scale: 2 })).toBeNull();
  });

  it("is nothing on a computer, where typing changes no height", () => {
    expect(roomAboveKeyboard({ ...phone, typing: true })).toBeNull();
  });
});
