/**
 * Where a run's dictation is sent: a short answer said aloud, heard by the
 * service and given back as text.
 *
 * The same rule as the interview's channel: the address comes from the build
 * and no component writes it. With no service configured there is nowhere to
 * dictate to, and the answer is typed.
 */
export function dictationUrl(sessionId: string): string | null {
  const baseUrl = process.env.NEXT_PUBLIC_CORE_WS_URL;
  if (!baseUrl) return null;
  return `${baseUrl.replace(/\/+$/, "")}/v1/dictation/${encodeURIComponent(sessionId)}`;
}
