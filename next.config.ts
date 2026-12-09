import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

import { coreSocketUrl } from "./core/socket-url";

const socketUrl = coreSocketUrl(process.env);

const nextConfig: NextConfig = {
  ...(socketUrl ? { env: { NEXT_PUBLIC_CORE_WS_URL: socketUrl } } : {}),
  // Every route ships a prerendered shell; anything request-dependent goes
  // behind a <Suspense> boundary or a "use cache" function. `next build`
  // prints the result per route: an unexpected `ƒ` means a lost shell.
  cacheComponents: true,
  reactCompiler: true,
  typedRoutes: true,
  // The framework's development badge sits opposite the onboarding's own
  // development pill, which has the bottom left corner.
  devIndicators: { position: "bottom-right" },
};

const withNextIntl = createNextIntlPlugin("./lib/i18n/request.ts");

export default withNextIntl(nextConfig);
