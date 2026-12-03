/**
 * The tapped questions that open the onboarding, before the conversation.
 *
 * One table for the screen and for the voice, so what is heard is always the
 * question that is on screen: a question's `title` is what the screen shows
 * and what the voice asks, and an option's `said` is how the voice takes that
 * answer on the way to the next question.
 *
 * Placeholder copy in Spanish, like the rest of this screen. It moves to
 * `messages/` when the wording is settled.
 */

export type QuestionId =
  | "name"
  | "purpose"
  | "where"
  | "self"
  | "hard"
  | "tried"
  | "explain";

export type Option = {
  id: string;
  label: string;
  /** How the voice takes this answer. Falls back to the question's own. */
  said?: string;
  /** Chosen alone: picking it clears the rest, and picking another clears it. */
  alone?: boolean;
};

export type Question = {
  id: QuestionId;
  title: string;
  /** `text` is typed, `one` is a single pick, `many` is any number. */
  kind: "text" | "one" | "many";
  /** How the voice takes any answer to this, when the option has no line. */
  said: string;
};

export type Answers = Partial<Record<QuestionId, string | string[]>>;

export const QUESTIONS: readonly Question[] = [
  { id: "name", title: "¿Cuál es tu nombre?", kind: "text", said: "Mucho gusto." },
  {
    id: "purpose",
    title: "¿Para qué querés aprender inglés?",
    kind: "one",
    said: "Dale, lo vamos viendo.",
  },
  {
    id: "where",
    title: "¿Dónde vas a usar el inglés?",
    kind: "many",
    said: "Perfecto, empezamos por ahí.",
  },
  {
    id: "self",
    title: "¿Cuánto inglés sabés hoy?",
    kind: "one",
    said: "Anotado. Después lo comparamos con lo que yo vea.",
  },
  {
    id: "hard",
    title: "¿Qué te cuesta más?",
    kind: "many",
    said: "Eso se practica, y se nota rápido.",
  },
  {
    id: "tried",
    title: "¿Cómo estudiaste inglés antes?",
    kind: "many",
    said: "Bien, así no te doy lo mismo.",
  },
  {
    id: "explain",
    title: "¿En qué idioma te explico?",
    kind: "one",
    said: "Hecho.",
  },
];

const PURPOSE: readonly Option[] = [
  { id: "work", label: "Para el trabajo", said: "Buenísimo, eso se practica." },
  { id: "study", label: "Para estudiar", said: "Bien, te va a servir mucho." },
  { id: "travel", label: "Para viajar", said: "Qué lindo plan." },
  { id: "move", label: "Para vivir afuera", said: "Un paso grande. Vamos." },
  { id: "people", label: "Para hablar con gente", said: "Me gusta." },
  { id: "fun", label: "Porque me gusta", said: "La mejor razón que hay." },
  { id: "other", label: "Otra cosa" },
];

/** Where it gets used first depends on what it is for. */
const WHERE: Record<string, readonly Option[]> = {
  work: [
    { id: "meetings", label: "Reuniones" },
    { id: "interviews", label: "Entrevistas de trabajo" },
    { id: "writing", label: "Mails y mensajes" },
    { id: "presenting", label: "Presentaciones" },
    { id: "clients", label: "Con clientes" },
    { id: "reading", label: "Leer documentación" },
  ],
  study: [
    { id: "classes", label: "Clases en inglés" },
    { id: "reading", label: "Leer papers y libros" },
    { id: "exam", label: "Un examen" },
    { id: "exchange", label: "Una beca o un intercambio" },
    { id: "writing", label: "Escribir trabajos" },
  ],
  travel: [
    { id: "airport", label: "Aeropuerto y hotel" },
    { id: "food", label: "Restaurantes" },
    { id: "directions", label: "Pedir indicaciones" },
    { id: "people", label: "Conocer gente" },
    { id: "trouble", label: "Resolver un problema" },
  ],
  move: [
    { id: "paperwork", label: "Trámites" },
    { id: "job", label: "El trabajo" },
    { id: "daily", label: "El día a día" },
    { id: "friends", label: "Hacer amigos" },
    { id: "doctor", label: "El médico" },
  ],
  people: [
    { id: "friends", label: "Con amigos" },
    { id: "family", label: "Con mi pareja o mi familia" },
    { id: "games", label: "Jugando online" },
    { id: "social", label: "En redes" },
    { id: "new", label: "Conociendo gente nueva" },
  ],
  fun: [
    { id: "shows", label: "Series y películas" },
    { id: "music", label: "Música" },
    { id: "books", label: "Libros" },
    { id: "games", label: "Videojuegos" },
    { id: "videos", label: "Videos y podcasts" },
  ],
  other: [
    { id: "work", label: "En el trabajo" },
    { id: "trips", label: "En viajes" },
    { id: "people", label: "Con gente" },
    { id: "media", label: "Con series y música" },
    { id: "unsure", label: "Todavía no sé", alone: true },
  ],
};

const SELF: readonly Option[] = [
  { id: "starting", label: "Recién empiezo" },
  { id: "words", label: "Sé algunas palabras y frases" },
  { id: "simple", label: "Puedo tener charlas simples" },
  { id: "topics", label: "Puedo hablar de varios temas" },
  { id: "detail", label: "Puedo hablar de casi todo" },
];

const HARD: readonly Option[] = [
  { id: "listening", label: "Entender cuando hablan" },
  { id: "words", label: "Que me salgan las palabras" },
  { id: "speaking", label: "Animarme a hablar" },
  { id: "pronunciation", label: "Pronunciar bien" },
  { id: "grammar", label: "La gramática" },
  { id: "writing", label: "Escribir" },
  { id: "all", label: "Todo un poco", alone: true },
];

const TRIED: readonly Option[] = [
  { id: "apps", label: "Apps" },
  { id: "school", label: "Clases" },
  { id: "tutor", label: "Profesor particular" },
  { id: "media", label: "Series, música o videos" },
  { id: "alone", label: "Por mi cuenta" },
  {
    id: "nothing",
    label: "Nunca estudié",
    alone: true,
    said: "Mejor, empezamos de cero.",
  },
];

const EXPLAIN: readonly Option[] = [
  { id: "es", label: "En español" },
  { id: "en", label: "En inglés" },
  { id: "auto", label: "Elegí vos" },
];

export function optionsOf(id: QuestionId, answers: Answers): readonly Option[] {
  switch (id) {
    case "purpose":
      return PURPOSE;
    case "where": {
      const purpose = answers.purpose;
      return WHERE[typeof purpose === "string" ? purpose : "other"] ?? WHERE.other!;
    }
    case "self":
      return SELF;
    case "hard":
      return HARD;
    case "tried":
      return TRIED;
    case "explain":
      return EXPLAIN;
    case "name":
      return [];
  }
}

const NAME_MAX = 24;

/**
 * Their name as it may be said and shown: letters, spaces, hyphens and
 * apostrophes, one line, short. It is the one free text in these questions
 * and it goes to a synthesizer, so what it can carry is decided here.
 */
export function cleanName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[^\p{L}\p{M}' -]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NAME_MAX);
}

export function answered(question: Question, answers: Answers): boolean {
  const answer = answers[question.id];
  if (question.kind === "text") return cleanName(answer).length > 0;
  if (question.kind === "one") return typeof answer === "string";
  return Array.isArray(answer) && answer.length > 0;
}

/** How the voice takes the answer to a question, on the way to the next. */
function taken(question: Question, answers: Answers): string {
  const answer = answers[question.id];
  if (question.kind === "text") {
    const name = cleanName(answer);
    return name ? `Mucho gusto, ${name}.` : question.said;
  }
  // A line of its own only when there is exactly one pick to speak to.
  const picked = Array.isArray(answer) ? answer : answer ? [answer] : [];
  if (picked.length !== 1) return question.said;
  const option = optionsOf(question.id, answers).find(
    (candidate) => candidate.id === picked[0],
  );
  return option?.said ?? question.said;
}

/**
 * What the voice says as a question comes on screen: how it took the answer
 * before, then the question itself, word for word as the title has it.
 * `step` one past the last is the line that hands over to the conversation.
 *
 * Their name is said twice, where it counts: right after they give it, and in
 * the goodbye. Every other line is out of a short list that is the same for
 * everybody, which is what lets whoever serves them make each one once.
 *
 * `again` is somebody coming back to these questions, by a reload or on
 * another day: they are told this is where they were, not greeted from the
 * top and not answered for something they said last time.
 */
export function lineFor(step: number, answers: Answers, again = false): string | null {
  if (!Number.isInteger(step) || step < 0 || step > QUESTIONS.length) return null;

  if (step === 0) {
    return again
      ? `¡Hola de nuevo! ${QUESTIONS[0]!.title}`
      : `¡Hola! Soy Talkeo. Para empezar, ${lower(QUESTIONS[0]!.title)}`;
  }
  if (again && step < QUESTIONS.length) {
    return `¡Hola de nuevo! Nos quedamos acá. ${QUESTIONS[step]!.title}`;
  }

  const before = taken(QUESTIONS[step - 1]!, answers);
  if (step === QUESTIONS.length) {
    const name = cleanName(answers.name);
    return `${before} ¡Listo${name ? `, ${name}` : ""}! Ya sé por dónde empezar con vos. Ahora hablemos un rato.`;
  }
  return `${before} ${QUESTIONS[step]!.title}`;
}

/** Whether a line was made for one person, and so is no use to the next. */
export function personal(step: number, answers: Answers, again = false): boolean {
  if (cleanName(answers.name).length === 0) return false;
  return step === QUESTIONS.length || (step === 1 && !again);
}

/** A title set inside a sentence: its opening mark stays, its capital goes. */
function lower(title: string): string {
  return title.replace(/^(¿?)(\p{Lu})/u, (_, mark: string, letter: string) =>
    mark + letter.toLowerCase(),
  );
}

/**
 * Answers as they arrive from a browser, kept only where they are answers this
 * table knows: an id that is not an option of its question is dropped, so
 * nothing but the name reaches a line that was not written here.
 */
export function cleanAnswers(raw: unknown): Answers {
  if (typeof raw !== "object" || raw === null) return {};
  const given = raw as Record<string, unknown>;
  const clean: Answers = {};

  for (const question of QUESTIONS) {
    const answer = given[question.id];
    if (question.kind === "text") {
      const name = cleanName(answer);
      if (name) clean[question.id] = name;
      continue;
    }
    const known = new Set(optionsOf(question.id, clean).map((option) => option.id));
    if (question.kind === "one") {
      if (typeof answer === "string" && known.has(answer)) clean[question.id] = answer;
      continue;
    }
    if (Array.isArray(answer)) {
      const picked = answer.filter(
        (id): id is string => typeof id === "string" && known.has(id),
      );
      if (picked.length > 0) clean[question.id] = [...new Set(picked)];
    }
  }
  return clean;
}
