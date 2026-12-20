"use client";

import "@pipecat-ai/voice-ui-kit/styles.scoped";

import { ConsoleTemplate, ThemeProvider } from "@pipecat-ai/voice-ui-kit";

/**
 * The same console the room serves at /client, pointed at our proxy. The
 * request body is the one that page sends; the transport turns the session id
 * the room answers with into `/sessions/<id>/api/offer` under the same path.
 */
export function Playground() {
  return (
    <div className="vkui-root fixed inset-0">
      <ThemeProvider>
        <ConsoleTemplate
          transportType="smallwebrtc"
          startBotParams={{
            endpoint: "/api/playground/start",
            requestData: {
              createDailyRoom: false,
              enableDefaultIceServers: true,
              transport: "webrtc",
            },
          }}
          titleText="Talkeo playground"
          noLogo
        />
      </ThemeProvider>
    </div>
  );
}
