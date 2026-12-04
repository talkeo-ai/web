"use client";

import dynamic from "next/dynamic";

// The orb is drawn with a 3D library that weighs more than the rest of the
// page put together, so it comes after the page and not with it. Both places
// that show it keep the still logo underneath, which is what is seen until
// the moving one is ready.
const Orb = dynamic(() => import("@/components/ui/orb").then((module) => module.Orb), {
  ssr: false,
});

export function OrbWidget() {
  return (
    <Orb
      colors={["#70b8e8", "#50d0e0", "#3898c8"]}
      seed={42}
      agentState="thinking"
    />
  );
}
