/**
 * The interview's socket address the build bakes into the page.
 *
 * Given on its own it wins. Without it, the service's address gives it, so
 * pointing a local run at a deployed service is one variable (`CORE_URL`).
 * Neither one: no socket, and the recording answers.
 */
export function coreSocketUrl(
  env: Readonly<Record<string, string | undefined>>,
): string | undefined {
  if (env.NEXT_PUBLIC_CORE_WS_URL) return env.NEXT_PUBLIC_CORE_WS_URL;
  if (!env.CORE_URL) return undefined;
  return env.CORE_URL.replace(
    /^http(s?):/i,
    (_, tls: string) => `ws${tls.toLowerCase()}:`,
  ).replace(/\/+$/, "");
}
