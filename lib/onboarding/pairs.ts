import { QUESTIONS, cleanName, type Answers } from "./questions";

/**
 * The questions' answers as the service keeps them. The question about their
 * own level goes as "q4", which is the id the service reads it under; the
 * others follow in the order they are asked. The name is typed text: it goes
 * cleaned, as the one free-text answer, under its own place.
 */
export function pairsFromAnswers(
  answers: Record<string, string | string[] | undefined>,
): { question_id: string; answer_id: string }[] {
  return QUESTIONS.flatMap((question, index) => {
    const value = answers[question.id];
    if (question.kind === "text") {
      const name = cleanName(value);
      return name ? [{ question_id: `q${index + 1}`, answer_id: name }] : [];
    }
    if (value === undefined) return [];
    return [value]
      .flat()
      .map((answer_id) => ({ question_id: `q${index + 1}`, answer_id }));
  });
}

/**
 * The service keeps the questions' answers as pairs, "q1" for the first
 * question on, one pair per pick. This puts them back in the questions' own
 * shape.
 */
export function answersFromPairs(
  pairs: { question_id: string; answer_id: string }[],
): Answers {
  const answers: Answers = {};
  QUESTIONS.forEach((question, index) => {
    const given = pairs
      .filter((pair) => pair.question_id === `q${index + 1}`)
      .map((pair) => pair.answer_id);
    if (given.length === 0) return;
    answers[question.id] = question.kind === "many" ? given : given[0];
  });
  return answers;
}
