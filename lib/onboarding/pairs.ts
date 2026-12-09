import { QUESTIONS, type Answers } from "./questions";

/**
 * The service keeps the questions' answers as pairs, "q1" for the first
 * question on, one pair per pick. This puts them back in the questions' own
 * shape.
 */
export function answersFromPairs(pairs: { question_id: string; answer_id: string }[]): Answers {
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
