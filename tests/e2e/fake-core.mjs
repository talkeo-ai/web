import { createServer } from "node:http";

/**
 * A stand-in for the measurement service, for the one thing a browser test of
 * the loading card cannot do against the page's own list: make the answer
 * slow, or make it fail. It speaks the contract's shapes for the few calls the
 * word cards and the result make, and is steered from the test through
 * `POST /__control`.
 */

const PORT = Number(process.env.FAKE_CORE_PORT ?? 3101);
const FLOW = { step: "items", mode: "standard", mic_granted: true, display_name: null };

const CARDS = [
  { item_id: "c1", instrument: "lexical_yesno", payload: { word: "alpha" } },
  { item_id: "c2", instrument: "meaning_explain", payload: { word: "bravo", ask_again: false, offer_typing: false } },
  { item_id: "c3", instrument: "meaning_explain", payload: { word: "bravo", ask_again: true, offer_typing: false } },
  { item_id: "c4", instrument: "lexical_yesno", payload: { word: "charlie" } },
];

const RESULT = {
  schema_version: 1,
  estimate: "B1",
  floor: "A2",
  ceiling: "B2",
  bands: [{ band: "B1", known_share: 0.6, uncertainty: 0.2, n: 7 }],
  cards: 4,
  explanations_settled: 1,
  level_from_yesno_only: false,
  not_measured: ["conversation", "listening"],
  self_rating: "simple",
};

let at = 0;
let control = { delayMs: 0, fail: 0 };
const received = [];

const progress = () => ({ answered: at, expected: CARDS.length });
const next = () => ({ item: CARDS[at] ?? null, progress: progress(), flow: FLOW });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function tool(name, body) {
  switch (name) {
    case "create_anonymous_user":
      return { schema_version: 1, user_id: "fake-user" };
    case "create_session":
      return { schema_version: 1, session_id: "fake-session", flow: FLOW };
    case "submit_onboarding_answers":
      received.push(body);
      return { schema_version: 1, ok: true, flow: FLOW };
    case "get_next_item":
      return { schema_version: 1, ...next() };
    case "submit_response": {
      if (control.fail > 0) {
        control.fail -= 1;
        throw new Error("down");
      }
      await sleep(control.delayMs);
      if (body.item_id === CARDS[at]?.item_id) at += 1;
      return { schema_version: 1, accepted: true, flow: FLOW, next: next() };
    }
    case "get_measure_result":
      return RESULT;
    case "get_check_words":
      return {
        schema_version: 1,
        bands: [
          {
            band: "B1",
            words: ["fence", "lawn", "thrandle", "cushion", "journey", "grocery", "reliable"].map(
              (word, index) => ({ item_id: `B1-${index + 1}`, word }),
            ),
          },
        ],
      };
    case "submit_check_taps":
      return {
        schema_version: 1,
        bands: [{ band: "B1", known_count: 5, real_count: 6, invented_item_ids: ["B1-3"], invented_tapped: false }],
        result: { ...RESULT, estimate: "B2", cards: 10 },
      };
    default:
      throw new Error(`no such tool: ${name}`);
  }
}

createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString() || "{}";
  const send = (status, body) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(body));
  };

  if (request.url === "/health") return send(200, { ok: true });
  if (request.url === "/__control") {
    const sent = JSON.parse(text);
    if (sent.reset) at = 0;
    control = { delayMs: sent.delayMs ?? 0, fail: sent.fail ?? 0 };
    return send(200, { at, received });
  }
  const name = request.url?.match(/^\/v1\/tools\/(\w+)$/)?.[1];
  if (!name) return send(404, {});
  try {
    send(200, await tool(name, JSON.parse(text)));
  } catch (error) {
    send(500, { detail: String(error) });
  }
}).listen(PORT, () => console.log(`fake core on ${PORT}`));
