import { z } from "zod";

import { replyArtefactSchema, uploadArtefactSchema } from "./artefacts";
import {
  areaSchema,
  bandSchema,
  goalKindSchema,
  interestKindSchema,
  originSchema,
  protocolLocaleSchema,
  selfAssessmentSchema,
  speakerSchema,
  viewEventSchema,
} from "./enums";
import { instrumentSchema, itemResponseSchema, itemSchema } from "./items";
import {
  cardEditSchema,
  checkOutcomeSchema,
  dayPlanSchema,
  deltaSchema,
  doseSchema,
  flowSchema,
  goalArtefactSchema,
  goalSchema,
  goalV2Schema,
  interviewStateSchema,
  missionProgressSchema,
  planCardSchema,
  rangoSchema,
  roleplayBundleSchema,
  scopeSchema,
  situationClassSchema,
  stateMapSchema,
  stateSummarySchema,
  talkeoTurnSchema,
} from "./objects";

/**
 * What goes in and what comes out of every call.
 *
 * `schema_version` rides on every result. It is not sent on requests, and it is
 * parsed but never branched on: a bump is a signal to go look, not something
 * this client handles two ways.
 *
 * Every write returns the flow next to its own result, which is what keeps the
 * client from ever deciding what screen comes next.
 */

/** The contract version this client was written against. */
export const SCHEMA_VERSION = 1;

const versioned = { schema_version: z.number().int() };

/** The result of a write that reports nothing except that it happened. */
export const okResultSchema = z.object({
  ...versioned,
  ok: z.literal(true),
  flow: flowSchema,
});

// --- session and identity ---

export const createAnonymousUserResultSchema = z.object({
  ...versioned,
  user_id: z.string(),
});

/**
 * What this client can do, declared once when the run starts.
 *
 * Two things hang off it. Without `audio` in `artefacts` the service adapts
 * what it serves and says later what could not be measured. And
 * `supported_instruments` is why an older client never receives an exercise it
 * has no renderer for.
 */
export const clientDeclarationSchema = z.object({
  surface: z.string(),
  locale: protocolLocaleSchema,
  artefacts: z.array(z.enum(["text", "audio"])),
  supported_instruments: z.array(instrumentSchema),
});

export const createSessionRequestSchema = z.object({
  user_id: z.string(),
  client: clientDeclarationSchema,
});

export const createSessionResultSchema = z.object({
  ...versioned,
  session_id: z.string(),
  flow: flowSchema,
});

export const flowResultSchema = z.object({ ...versioned, flow: flowSchema });

// --- survey ---

export const submitSurveyRequestSchema = z.object({
  session_id: z.string(),
  self_assessment: selfAssessmentSchema,
  scope_areas: z.union([z.array(areaSchema), z.array(z.literal("all"))]),
});

export const submitSurveyResultSchema = z.object({
  ...versioned,
  scope: scopeSchema,
  flow: flowSchema,
});

export const setDisplayNameRequestSchema = z.object({
  user_id: z.string(),
  name: z.string(),
});

export const setMicPermissionRequestSchema = z.object({
  session_id: z.string(),
  granted: z.boolean(),
});

// --- the interview ---

export const logKaiTurnRequestSchema = z.object({
  session_id: z.string(),
  speaker: speakerSchema,
  artefact: uploadArtefactSchema,
});

export const createGoalDraftRequestSchema = z.object({
  user_id: z.string(),
  name: z.string(),
  focus: z.string().optional(),
  situation_class_id: z.string().optional(),
  /** Left out means the main card; the service applies that default. */
  kind: goalKindSchema.optional(),
});

export const updateGoalDraftRequestSchema = z.object({
  goal_id: z.string(),
  name: z.string().optional(),
  focus: z.string().optional(),
  target_date: z.iso.date().optional(),
});

export const signGoalRequestSchema = z.object({ goal_id: z.string() });

export const goalResultSchema = z.object({
  ...versioned,
  goal: goalSchema,
  flow: flowSchema,
});

export const getGoalRequestSchema = z.object({ user_id: z.string() });

export const goalsResultSchema = z.object({
  ...versioned,
  goals: z.array(goalSchema),
});

export const situationClassesResultSchema = z.object({
  ...versioned,
  classes: z.array(situationClassSchema),
});

export const setSituationClassRequestSchema = z.object({
  user_id: z.string(),
  situation_class_id: z.string(),
});

export const setNeedFutureRequestSchema = z.object({
  user_id: z.string(),
  date: z.iso.date(),
  situation_class_id: z.string().optional(),
  note: z.string().optional(),
});

export const addInterestRequestSchema = z.object({
  user_id: z.string(),
  name: z.string(),
  kind: interestKindSchema,
  note: z.string().optional(),
});

export const getStateSummaryRequestSchema = z.object({ user_id: z.string() });

export const stateSummaryResultSchema = z.object({
  ...versioned,
  state_summary: stateSummarySchema,
});

// --- the day plan and the dose ---

export const getDayPlanRequestSchema = z.object({
  user_id: z.string(),
  budget_minutes: z.number().int().optional(),
});

export const dayPlanResultSchema = z.object({
  ...versioned,
  plan: dayPlanSchema,
});

export const getDoseRequestSchema = z.object({ user_id: z.string() });

export const doseResultSchema = z.object({ ...versioned, dose: doseSchema });

export const setDoseTargetRequestSchema = z.object({
  user_id: z.string(),
  target_session_minutes: z.number().int(),
});

/** Reordering goals is one of the two levers over the split; the other is scope. */
export const setGoalOrderRequestSchema = z.object({
  user_id: z.string(),
  goal_ids: z.array(z.string()),
});

export const goalOrderResultSchema = z.object({
  ...versioned,
  order: z.array(z.string()),
  rango: rangoSchema,
});

// --- items ---

export const getNextItemRequestSchema = z.object({ session_id: z.string() });

/**
 * The next exercise, or the news that the step is over.
 *
 * A null item is neither an error nor an empty queue: the run moved on, and
 * `flow` says where to. The same pair of calls serves every phase of the
 * measuring step, which is what keeps those phases invisible from here.
 */
export const nextItemResultSchema = z.object({
  ...versioned,
  item: itemSchema.nullable().optional(),
  flow: flowSchema.nullable().optional(),
  /**
   * How far along the step is, for a bar and nothing else. `expected` is an
   * estimate: the step ends when the item is null, not at a count.
   */
  progress: z
    .object({ answered: z.number().int(), expected: z.number().int() })
    .nullable()
    .optional(),
});

export const submitResponseRequestSchema = z.object({
  session_id: z.string(),
  item_id: z.string(),
  response: itemResponseSchema,
});

/**
 * What `get_next_item` would answer right now, sent with the answer before it
 * so a card costs one trip. A null item means the step moved on.
 */
export const nextStepSchema = z.object({
  item: itemSchema.nullable().optional(),
  progress: z
    .object({ answered: z.number().int(), expected: z.number().int() })
    .nullable()
    .optional(),
  flow: flowSchema.nullable().optional(),
});

/**
 * An acknowledgement, the flow and the card that follows, and nothing else.
 *
 * There is deliberately no field saying whether the answer was right: a running
 * score during measurement is not something this product shows.
 */
export const submitResponseResultSchema = z.object({
  ...versioned,
  accepted: z.literal(true),
  flow: flowSchema,
  next: nextStepSchema.nullable().optional(),
});

// --- the result screen ---

/** The onboarding question about their own level; the service reads either id. */
export const SELF_RATING_QUESTION_IDS = ["q4", "4"] as const;

export const submitOnboardingAnswersRequestSchema = z.object({
  session_id: z.string(),
  answers: z.array(z.object({ question_id: z.string(), answer_id: z.string() })),
});

export const getOnboardingStateRequestSchema = z.object({ session_id: z.string() });

/** Where a run stands, for coming back to it: the run is the source of truth. */
export const onboardingStateSchema = z.object({
  ...versioned,
  /** Each pick of a several-pick question is its own pair; a typed answer is its text. */
  answers: z.array(z.object({ question_id: z.string(), answer_id: z.string() })),
  measure: z.enum(["not_started", "in_progress", "done"]),
});

export const getMeasureResultRequestSchema = z.object({ session_id: z.string() });

export const bandKnownSchema = z.object({
  band: bandSchema,
  /** Null when the band was not measured enough to say. */
  known_share: z.number().nullable().optional(),
  uncertainty: z.number().nullable().optional(),
  n: z.number(),
});

export const measureResultSchema = z.object({
  ...versioned,
  estimate: bandSchema.nullable().optional(),
  floor: bandSchema.nullable().optional(),
  ceiling: bandSchema.nullable().optional(),
  bands: z.array(bandKnownSchema),
  cards: z.number().int(),
  explanations_settled: z.number().int(),
  level_from_yesno_only: z.boolean(),
  not_measured: z.array(areaSchema),
  self_rating: z.string().nullable().optional(),
  /**
   * What in the answers did not hang together, as codes: an invented word
   * claimed, a band known better than the one below it, yeses faster than a
   * word can be read, half or more of the checked yeses wrong.
   */
  doubts: z.array(z.string()).default([]),
});

export const getCheckWordsRequestSchema = z.object({ session_id: z.string() });

export const checkWordsResultSchema = z.object({
  ...versioned,
  bands: z.array(
    z.object({
      band: bandSchema,
      words: z.array(z.object({ item_id: z.string(), word: z.string() })),
    }),
  ),
});

export const getLevelCardsRequestSchema = z.object({ session_id: z.string() });

/**
 * One card per level from A1 to the person's own: how much of the level they
 * know, and words of it. `measured` words carry what the cards found and stay
 * as they are; the others are unmarked until tapped.
 */
export const levelCardsResultSchema = z.object({
  ...versioned,
  estimate: bandSchema.nullable().optional(),
  cards: z.array(
    z.object({
      band: bandSchema,
      share: z.number(),
      words: z.array(
        z.object({
          item_id: z.string(),
          word: z.string(),
          known: z.boolean().nullable().optional(),
          measured: z.boolean(),
        }),
      ),
    }),
  ),
});

export const submitLevelTapsRequestSchema = z.object({
  session_id: z.string(),
  taps: z.array(z.object({ item_id: z.string(), known: z.boolean() })),
});

export const submitCheckTapsRequestSchema = z.object({
  session_id: z.string(),
  taps: z.array(z.object({ item_id: z.string(), known: z.boolean() })),
});

export const checkTapsResultSchema = z.object({
  ...versioned,
  bands: z.array(
    z.object({
      band: bandSchema,
      known_count: z.number().int(),
      real_count: z.number().int(),
      invented_item_ids: z.array(z.string()),
      invented_tapped: z.boolean(),
    }),
  ),
  result: measureResultSchema,
});

// --- roleplay ---

export const getRoleplayBundleRequestSchema = z.object({
  session_id: z.string(),
});

export const roleplayBundleResultSchema = z.object({
  ...versioned,
  roleplay_bundle: roleplayBundleSchema,
});

export const roleplayTurnRequestSchema = z.object({
  session_id: z.string(),
  artefact: uploadArtefactSchema,
});

/**
 * The reply, and which missions the turn completed. A mission done is a cell
 * used; nothing here says a sentence was correct.
 */
export const roleplayTurnResultSchema = z.object({
  ...versioned,
  reply: z.object({ artefact: replyArtefactSchema }),
  flow: flowSchema,
  mission_progress: z.array(missionProgressSchema).default([]),
});

export const endRoleplayRequestSchema = z.object({ session_id: z.string() });

/** The checks, and the delta of the first win, computed here and shown at the close. */
export const endRoleplayResultSchema = z.object({
  ...versioned,
  checks: z.array(checkOutcomeSchema),
  flow: flowSchema,
  delta: deltaSchema.nullable().optional(),
});

// --- the assistant's interview, the plan card, the delta ---

/**
 * The user's turn in. No artefact asks for the assistant's opening or its next
 * turn: the assistant talks first, and this client never scripts it.
 */
export const talkeoTurnRequestSchema = z.object({
  session_id: z.string(),
  artefact: uploadArtefactSchema.nullable().optional(),
  /**
   * An edit the person made on a card before answering. It may come with an
   * artefact — they fixed the card and then said something — or on its own.
   */
  card_edit: cardEditSchema.nullable().optional(),
});

export const talkeoTurnResultSchema = z.object({
  ...versioned,
  turn: talkeoTurnSchema,
  flow: flowSchema,
});

export const getInterviewStateRequestSchema = z.object({
  session_id: z.string(),
});

export const interviewStateResultSchema = z.object({
  ...versioned,
  state: interviewStateSchema,
  flow: flowSchema,
});

/**
 * Joining the voice room for this session.
 *
 * A call does not go over the interview socket: the microphone and Talkeo's
 * voice travel through a separate room, and the socket stays open beside it for
 * the text, the cards and the turn boundaries. This is the one call that opens
 * the way in.
 *
 * ⚠ `token` is single-purpose and short-lived (`expires_in`, in seconds). It is
 * handed to the room as it is and never stored: a call that fails to connect
 * asks for a new one rather than retrying with a stale one.
 */
export const startCallRequestSchema = z.object({
  session_id: z.string(),
});

export const startCallResultSchema = z.object({
  ...versioned,
  token: z.string(),
  /** Where to send the offer: the room answers at `${room_url}/offer`. */
  room_url: z.string(),
  expires_in: z.number().int(),
});

/** Text pasted or a link, to materialise the goal. Files come later. */
export const attachArtefactRequestSchema = z.object({
  session_id: z.string(),
  kind: z.enum(["text", "link"]),
  title: z.string().optional(),
  text: z.string().optional(),
  url: z.string().optional(),
});

export const attachArtefactResultSchema = z.object({
  ...versioned,
  artefact: goalArtefactSchema,
  flow: flowSchema,
});

/**
 * The areas the user wants to improve, chosen on screen or marked by the
 * assistant from what the user said. Left out, `origin` means declared.
 */
export const setScopeRequestSchema = z.object({
  session_id: z.string(),
  areas: z.union([z.array(areaSchema), z.array(z.literal("all"))]),
  origin: originSchema.optional(),
});

export const setScopeResultSchema = z.object({
  ...versioned,
  scope: scopeSchema,
  flow: flowSchema,
});

/**
 * What is on screen right now. Reporting a view never writes evidence; it
 * timestamps the card so latency is measured from when it was actually seen.
 */
export const reportViewRequestSchema = z.object({
  session_id: z.string(),
  event: viewEventSchema,
  item_id: z.string().optional(),
  instrument: z.string().optional(),
});

export const getGoalV2RequestSchema = z.object({ user_id: z.string() });

export const goalV2ResultSchema = z.object({
  ...versioned,
  goal: goalV2Schema,
});

export const getPlanCardRequestSchema = z.object({ session_id: z.string() });

export const planCardResultSchema = z.object({
  ...versioned,
  plan: planCardSchema,
  flow: flowSchema,
});

/**
 * One tap: drop a cell, or add one the user feels is missing. An added one
 * enters as declared and is verified before anything is taught on it.
 */
export const editPlanCardRequestSchema = z.object({
  session_id: z.string(),
  remove_cell_ids: z.array(z.string()).optional(),
  add_labels: z.array(z.string()).optional(),
});

export const getDeltaRequestSchema = z.object({ session_id: z.string() });

export const deltaResultSchema = z.object({
  ...versioned,
  delta: deltaSchema,
  flow: flowSchema,
});

// --- result screen and identity ---

export const getStateMapRequestSchema = z.object({ user_id: z.string() });

export const stateMapResultSchema = z.object({
  ...versioned,
  state_map: stateMapSchema,
});

export const getFlowStateRequestSchema = z.object({ session_id: z.string() });

export const attachIdentityRequestSchema = z.object({
  user_id: z.string(),
  email: z.string(),
});

/**
 * The catalog: one entry per call, with the schema its answer is parsed by.
 *
 * This list is the whole API surface of the service as this client knows it.
 * The adapters read it, and a test holds the port to it, so a call cannot
 * exist on one side without the other noticing.
 */
export const TOOLS = {
  get_flow_state: flowResultSchema,
  get_next_item: nextItemResultSchema,
  get_state_map: stateMapResultSchema,
  get_state_summary: stateSummaryResultSchema,
  get_situation_classes: situationClassesResultSchema,
  get_roleplay_bundle: roleplayBundleResultSchema,
  get_goal: goalsResultSchema,
  get_day_plan: dayPlanResultSchema,
  get_dose: doseResultSchema,
  create_anonymous_user: createAnonymousUserResultSchema,
  create_session: createSessionResultSchema,
  submit_survey: submitSurveyResultSchema,
  set_display_name: okResultSchema,
  set_mic_permission: okResultSchema,
  log_kai_turn: okResultSchema,
  create_goal_draft: goalResultSchema,
  update_goal_draft: goalResultSchema,
  sign_goal: goalResultSchema,
  set_situation_class: okResultSchema,
  set_need_future: okResultSchema,
  add_interest: okResultSchema,
  submit_response: submitResponseResultSchema,
  roleplay_turn: roleplayTurnResultSchema,
  end_roleplay: endRoleplayResultSchema,
  attach_identity: okResultSchema,
  set_dose_target: doseResultSchema,
  set_goal_order: goalOrderResultSchema,
  get_interview_state: interviewStateResultSchema,
  get_goal_v2: goalV2ResultSchema,
  get_plan_card: planCardResultSchema,
  get_delta: deltaResultSchema,
  talkeo_turn: talkeoTurnResultSchema,
  attach_artefact: attachArtefactResultSchema,
  set_scope: setScopeResultSchema,
  report_view: okResultSchema,
  edit_plan_card: planCardResultSchema,
  start_call: startCallResultSchema,
  submit_onboarding_answers: okResultSchema,
  get_onboarding_state: onboardingStateSchema,
  get_measure_result: measureResultSchema,
  get_check_words: checkWordsResultSchema,
  submit_check_taps: checkTapsResultSchema,
  get_level_cards: levelCardsResultSchema,
  submit_level_taps: levelCardsResultSchema,
} as const;

export type ToolName = keyof typeof TOOLS;

/** Every call the service catalogs, by wire name. */
export const TOOL_NAMES = Object.keys(TOOLS) as ToolName[];

export type OkResult = z.infer<typeof okResultSchema>;
export type CreateAnonymousUserResult = z.infer<
  typeof createAnonymousUserResultSchema
>;
export type ClientDeclaration = z.infer<typeof clientDeclarationSchema>;
export type CreateSessionRequest = z.infer<typeof createSessionRequestSchema>;
export type CreateSessionResult = z.infer<typeof createSessionResultSchema>;
export type FlowResult = z.infer<typeof flowResultSchema>;
export type GetFlowStateRequest = z.infer<typeof getFlowStateRequestSchema>;
export type SubmitSurveyRequest = z.infer<typeof submitSurveyRequestSchema>;
export type SubmitSurveyResult = z.infer<typeof submitSurveyResultSchema>;
export type SetDisplayNameRequest = z.infer<typeof setDisplayNameRequestSchema>;
export type SetMicPermissionRequest = z.infer<
  typeof setMicPermissionRequestSchema
>;
export type LogKaiTurnRequest = z.infer<typeof logKaiTurnRequestSchema>;
export type CreateGoalDraftRequest = z.infer<
  typeof createGoalDraftRequestSchema
>;
export type UpdateGoalDraftRequest = z.infer<
  typeof updateGoalDraftRequestSchema
>;
export type SignGoalRequest = z.infer<typeof signGoalRequestSchema>;
export type GoalResult = z.infer<typeof goalResultSchema>;
export type GetGoalRequest = z.infer<typeof getGoalRequestSchema>;
export type GoalsResult = z.infer<typeof goalsResultSchema>;
export type SituationClassesResult = z.infer<
  typeof situationClassesResultSchema
>;
export type SetSituationClassRequest = z.infer<
  typeof setSituationClassRequestSchema
>;
export type SetNeedFutureRequest = z.infer<typeof setNeedFutureRequestSchema>;
export type AddInterestRequest = z.infer<typeof addInterestRequestSchema>;
export type GetStateSummaryRequest = z.infer<
  typeof getStateSummaryRequestSchema
>;
export type StateSummaryResult = z.infer<typeof stateSummaryResultSchema>;
export type GetNextItemRequest = z.infer<typeof getNextItemRequestSchema>;
export type NextItemResult = z.infer<typeof nextItemResultSchema>;
export type SubmitResponseRequest = z.infer<typeof submitResponseRequestSchema>;
export type SubmitResponseResult = z.infer<typeof submitResponseResultSchema>;
export type GetRoleplayBundleRequest = z.infer<
  typeof getRoleplayBundleRequestSchema
>;
export type RoleplayBundleResult = z.infer<typeof roleplayBundleResultSchema>;
export type RoleplayTurnRequest = z.infer<typeof roleplayTurnRequestSchema>;
export type RoleplayTurnResult = z.infer<typeof roleplayTurnResultSchema>;
export type EndRoleplayRequest = z.infer<typeof endRoleplayRequestSchema>;
export type EndRoleplayResult = z.infer<typeof endRoleplayResultSchema>;
export type GetStateMapRequest = z.infer<typeof getStateMapRequestSchema>;
export type StateMapResult = z.infer<typeof stateMapResultSchema>;
export type AttachIdentityRequest = z.infer<typeof attachIdentityRequestSchema>;
export type GetDayPlanRequest = z.infer<typeof getDayPlanRequestSchema>;
export type DayPlanResult = z.infer<typeof dayPlanResultSchema>;
export type GetDoseRequest = z.infer<typeof getDoseRequestSchema>;
export type DoseResult = z.infer<typeof doseResultSchema>;
export type SetDoseTargetRequest = z.infer<typeof setDoseTargetRequestSchema>;
export type SetGoalOrderRequest = z.infer<typeof setGoalOrderRequestSchema>;
export type GoalOrderResult = z.infer<typeof goalOrderResultSchema>;
export type TalkeoTurnRequest = z.infer<typeof talkeoTurnRequestSchema>;
export type TalkeoTurnResult = z.infer<typeof talkeoTurnResultSchema>;
export type GetInterviewStateRequest = z.infer<
  typeof getInterviewStateRequestSchema
>;
export type InterviewStateResult = z.infer<typeof interviewStateResultSchema>;
export type AttachArtefactRequest = z.infer<typeof attachArtefactRequestSchema>;
export type AttachArtefactResult = z.infer<typeof attachArtefactResultSchema>;
export type StartCallRequest = z.infer<typeof startCallRequestSchema>;
export type StartCallResult = z.infer<typeof startCallResultSchema>;
export type SetScopeRequest = z.infer<typeof setScopeRequestSchema>;
export type SetScopeResult = z.infer<typeof setScopeResultSchema>;
export type ReportViewRequest = z.infer<typeof reportViewRequestSchema>;
export type GetGoalV2Request = z.infer<typeof getGoalV2RequestSchema>;
export type GoalV2Result = z.infer<typeof goalV2ResultSchema>;
export type GetPlanCardRequest = z.infer<typeof getPlanCardRequestSchema>;
export type PlanCardResult = z.infer<typeof planCardResultSchema>;
export type EditPlanCardRequest = z.infer<typeof editPlanCardRequestSchema>;
export type GetDeltaRequest = z.infer<typeof getDeltaRequestSchema>;
export type DeltaResult = z.infer<typeof deltaResultSchema>;
export type NextStep = z.infer<typeof nextStepSchema>;
export type SubmitOnboardingAnswersRequest = z.infer<
  typeof submitOnboardingAnswersRequestSchema
>;
export type GetOnboardingStateRequest = z.infer<typeof getOnboardingStateRequestSchema>;
export type OnboardingState = z.infer<typeof onboardingStateSchema>;
export type GetMeasureResultRequest = z.infer<typeof getMeasureResultRequestSchema>;
export type MeasureResult = z.infer<typeof measureResultSchema>;
export type GetCheckWordsRequest = z.infer<typeof getCheckWordsRequestSchema>;
export type CheckWordsResult = z.infer<typeof checkWordsResultSchema>;
export type SubmitCheckTapsRequest = z.infer<typeof submitCheckTapsRequestSchema>;
export type CheckTapsResult = z.infer<typeof checkTapsResultSchema>;
export type GetLevelCardsRequest = z.infer<typeof getLevelCardsRequestSchema>;
export type LevelCardsResult = z.infer<typeof levelCardsResultSchema>;
export type SubmitLevelTapsRequest = z.infer<typeof submitLevelTapsRequestSchema>;
