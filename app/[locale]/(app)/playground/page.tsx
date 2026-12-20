import { notFound } from "next/navigation";

import { Playground } from "./playground";

/**
 * The voice room's own playground, to try a call with nothing else around it
 * (Joaquin, 20/dic: "tener estas dos UI's, Onboarding y playground"). It talks
 * to the room through `app/api/playground`, which keeps the room's key on the
 * server. Development only: a built web answers 404 here.
 */
export default function PlaygroundPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <Playground />;
}
