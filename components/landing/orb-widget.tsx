"use client";

import { preload } from "react-dom";

import { Orb } from "@/components/ui/orb";

/**
 * Talkeo's orb, in its colours, over its own first frame.
 *
 * The still is the shader's first frame saved as a picture
 * (`public/orb.png`), so it is what the page arrives with and the canvas
 * that takes its place begins as the same picture. It also stands for the
 * orb wherever the shader cannot run. Fills the box it is put in; the circle
 * takes the same share of it in both.
 */
export function OrbWidget() {
  // The one texture the shader waits for, asked for with the page instead of
  // when the script gets to it.
  preload("/noise.png", { as: "image" });

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/orb.png" alt="" className="absolute inset-0 h-full w-full" />
      <Orb
        colors={["#70b8e8", "#50d0e0", "#3898c8"]}
        seed={42}
        agentState="thinking"
        className="absolute inset-0"
      />
    </>
  );
}
