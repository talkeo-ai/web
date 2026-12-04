import { DECK_SIZE, nextWord, type Answer } from "@/lib/measure/deck";

import { QUESTIONS, optionsOf, type Answers } from "./questions";
import type { Progress } from "./progress";

/**
 * Development only: a stage of the onboarding as it stands just before its
 * end, for the switch that jumps between stages. The answers are stand-ins,
 * given the way a visitor could have given them, so what comes after reads
 * them like any others.
 */

/** On the last question, with every one before it answered. */
export function questionsNearEnd(): Progress {
  const last = QUESTIONS.length - 1;
  const answers: Answers = {};
  for (const question of QUESTIONS.slice(0, last)) {
    if (question.kind === "text") {
      answers[question.id] = "Dev";
      continue;
    }
    const options = optionsOf(question.id, answers);
    const pick = (options.find((option) => !option.alone) ?? options[0])!.id;
    answers[question.id] = question.kind === "many" ? [pick] : pick;
  }
  return { step: last, answers };
}

/** On the last card, the rest answered: two known for each one not. */
export function cardsNearEnd(): Answer[] {
  const answers: Answer[] = [];
  while (answers.length < DECK_SIZE - 1) {
    const word = nextWord(answers);
    if (!word) break;
    answers.push({ word, known: answers.length % 3 !== 2, latencyMs: 900 });
  }
  return answers;
}
