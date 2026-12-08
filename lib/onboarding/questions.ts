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
    said: "¡Dale! Lo armamos a tu medida.",
  },
  {
    id: "where",
    title: "¿Dónde vas a usar el inglés?",
    kind: "many",
    said: "¡Buenísimo! Varios lugares para usarlo: vamos a preparar cada uno.",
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
    said: "¡Gracias por contarme! Todo eso se practica, y lo vamos a practicar juntos.",
  },
  {
    id: "tried",
    title: "¿Cómo estudiaste inglés antes?",
    kind: "many",
    said: "¡Probaste de todo! Eso suma. Ahora vas a juntarlo hablando.",
  },
  {
    id: "explain",
    title: "¿En qué idioma te explico?",
    kind: "one",
    said: "Hecho.",
  },
];

const PURPOSE: readonly Option[] = [
  {
    id: "work",
    label: "Para el trabajo",
    said: "¡Buenísimo! El inglés te abre puertas en el trabajo.",
  },
  {
    id: "study",
    label: "Para estudiar",
    said: "¡Qué bien! Con inglés vas a poder estudiar lo que quieras.",
  },
  {
    id: "travel",
    label: "Para viajar",
    said: "¡Qué lindo! Viajar hablando inglés es otra cosa.",
  },
  {
    id: "move",
    label: "Para vivir afuera",
    said: "¡Qué paso grande! Vas a llegar hablando.",
  },
  {
    id: "people",
    label: "Para hablar con gente",
    said: "¡Me encanta! Hablando se aprende, y para eso estoy.",
  },
  {
    id: "fun",
    label: "Porque me gusta",
    said: "¡La mejor razón! Cuando te gusta, se aprende más rápido.",
  },
  { id: "other", label: "Otra cosa", said: "¡Dale! Lo armamos a tu medida." },
];

/**
 * Where it gets used first depends on what it is for. Each one is taken by
 * name: a line that would fit any answer tells them nobody listened.
 */
const WHERE: Record<string, readonly Option[]> = {
  work: [
    {
      id: "meetings",
      label: "Reuniones",
      said: "¡Bien! Vas a entrar a tus reuniones con confianza.",
    },
    {
      id: "interviews",
      label: "Entrevistas de trabajo",
      said: "¡Genial! Vamos a practicar esa entrevista hasta que salga sola.",
    },
    {
      id: "writing",
      label: "Mails y mensajes",
      said: "¡Perfecto! Vas a escribir tus mails sin dudar.",
    },
    {
      id: "presenting",
      label: "Presentaciones",
      said: "¡Bien! Vas a presentar en inglés con seguridad.",
    },
    {
      id: "clients",
      label: "Con clientes",
      said: "¡Buenísimo! Tus clientes te van a entender a la primera.",
    },
    {
      id: "reading",
      label: "Leer documentación",
      said: "¡Dale! Vas a leer esa documentación de corrido.",
    },
  ],
  study: [
    {
      id: "classes",
      label: "Clases en inglés",
      said: "¡Bien! Vas a seguir tus clases sin perderte.",
    },
    {
      id: "reading",
      label: "Leer papers y libros",
      said: "¡Dale! Vas a leer en inglés de corrido.",
    },
    {
      id: "exam",
      label: "Un examen",
      said: "¡Vamos! Vas a llegar preparado a ese examen.",
    },
    {
      id: "exchange",
      label: "Una beca o un intercambio",
      said: "¡Qué oportunidad! Vamos a que llegues listo.",
    },
    {
      id: "writing",
      label: "Escribir trabajos",
      said: "¡Perfecto! Vas a escribir tus trabajos con claridad.",
    },
  ],
  travel: [
    {
      id: "airport",
      label: "Aeropuerto y hotel",
      said: "¡Bien! Vas a pasar por el aeropuerto y el hotel sin estrés.",
    },
    {
      id: "food",
      label: "Restaurantes",
      said: "¡Rico! Vas a pedir lo que quieras, sin señalar el menú.",
    },
    {
      id: "directions",
      label: "Pedir indicaciones",
      said: "¡Dale! No te vas a perder: vas a preguntar y entender.",
    },
    {
      id: "people",
      label: "Conocer gente",
      said: "¡Me gusta! Lo mejor de viajar es la gente que conocés.",
    },
    {
      id: "trouble",
      label: "Resolver un problema",
      said: "¡Bien pensado! Vas a poder resolver cualquier imprevisto.",
    },
  ],
  move: [
    {
      id: "paperwork",
      label: "Trámites",
      said: "¡Dale! Vas a hacer tus trámites sin depender de nadie.",
    },
    {
      id: "job",
      label: "El trabajo",
      said: "¡Bien! Vas a llegar a tu trabajo nuevo hablando.",
    },
    {
      id: "daily",
      label: "El día a día",
      said: "¡Perfecto! El día a día es donde más se usa, y se aprende rápido.",
    },
    {
      id: "friends",
      label: "Hacer amigos",
      said: "¡Qué lindo! Vas a hacer amigos desde el primer día.",
    },
    {
      id: "doctor",
      label: "El médico",
      said: "¡Importante! Vas a poder explicarle al médico qué te pasa.",
    },
  ],
  people: [
    {
      id: "friends",
      label: "Con amigos",
      said: "¡Qué bueno! Vas a charlar con tus amigos sin pensar cada palabra.",
    },
    {
      id: "family",
      label: "Con mi pareja o mi familia",
      said: "¡Qué lindo motivo! Vas a hablar con ellos de verdad.",
    },
    {
      id: "games",
      label: "Jugando online",
      said: "¡Genial! Vas a hablar con tu equipo mientras jugás.",
    },
    {
      id: "social",
      label: "En redes",
      said: "¡Dale! Vas a comentar y escribir en inglés como si nada.",
    },
    {
      id: "new",
      label: "Conociendo gente nueva",
      said: "¡Me gusta! Vas a animarte a empezar la charla vos.",
    },
  ],
  fun: [
    {
      id: "shows",
      label: "Series y películas",
      said: "¡Genial! Vas a ver tus series sin subtítulos.",
    },
    {
      id: "music",
      label: "Música",
      said: "¡Qué bueno! Vas a entender lo que cantás.",
    },
    {
      id: "books",
      label: "Libros",
      said: "¡Me encanta! Vas a leer tus libros en su idioma.",
    },
    {
      id: "games",
      label: "Videojuegos",
      said: "¡Genial! Vas a jugar entendiendo todo.",
    },
    {
      id: "videos",
      label: "Videos y podcasts",
      said: "¡Bien! Vas a seguir tus videos y podcasts sin pausar.",
    },
  ],
  other: [
    {
      id: "work",
      label: "En el trabajo",
      said: "¡Bien! El trabajo es un gran lugar para usarlo.",
    },
    {
      id: "trips",
      label: "En viajes",
      said: "¡Qué lindo! Vas a viajar hablando.",
    },
    {
      id: "people",
      label: "Con gente",
      said: "¡Me gusta! Hablando con gente es como más se aprende.",
    },
    {
      id: "media",
      label: "Con series y música",
      said: "¡Genial! Vas a entender tus series y tus canciones.",
    },
    {
      id: "unsure",
      label: "Todavía no sé",
      alone: true,
      said: "¡No pasa nada! Lo descubrimos juntos.",
    },
  ],
};

const SELF: readonly Option[] = [
  {
    id: "starting",
    label: "Recién empiezo",
    said: "¡Perfecto! Empezar de cero es empezar bien. Vamos paso a paso.",
  },
  {
    id: "words",
    label: "Sé algunas palabras y frases",
    said: "¡Bien! Ya tenés una base, y sobre eso construimos.",
  },
  {
    id: "simple",
    label: "Puedo tener charlas simples",
    said: "¡Muy bien! Ya te animás a charlar, que es lo más difícil.",
  },
  {
    id: "topics",
    label: "Puedo hablar de varios temas",
    said: "¡Qué buen nivel! Vamos a pulirlo.",
  },
  {
    id: "detail",
    label: "Puedo hablar de casi todo",
    said: "¡Excelente! Vamos por los detalles que te faltan.",
  },
];

const HARD: readonly Option[] = [
  {
    id: "listening",
    label: "Entender cuando hablan",
    said: "¡Tranqui! El oído se entrena, y lo vamos a entrenar hablando.",
  },
  {
    id: "words",
    label: "Que me salgan las palabras",
    said: "¡Le pasa a todos! Las palabras salen solas cuando las usás, y acá las vas a usar.",
  },
  {
    id: "speaking",
    label: "Animarme a hablar",
    said: "¡Acá nadie te juzga! Conmigo podés equivocarte todo lo que quieras.",
  },
  {
    id: "pronunciation",
    label: "Pronunciar bien",
    said: "¡Se puede! La pronunciación mejora rápido cuando alguien te escucha.",
  },
  {
    id: "grammar",
    label: "La gramática",
    said: "¡Sin miedo! La gramática la vas a aprender usándola, no de memoria.",
  },
  {
    id: "writing",
    label: "Escribir",
    said: "¡Bien! Escribir mejor es cuestión de práctica, y la vamos a tener.",
  },
  {
    id: "all",
    label: "Todo un poco",
    alone: true,
    said: "¡Normal! Vamos de a una cosa, y vas a notar el cambio.",
  },
];

const TRIED: readonly Option[] = [
  {
    id: "apps",
    label: "Apps",
    said: "¡Bien! Acá vas a hablar de verdad, no solo a tocar la pantalla.",
  },
  {
    id: "school",
    label: "Clases",
    said: "¡Bien! Esto es como una clase solo para vos, a tu ritmo.",
  },
  {
    id: "tutor",
    label: "Profesor particular",
    said: "¡Qué bueno! Esto se parece, y estoy cuando vos quieras.",
  },
  {
    id: "media",
    label: "Series, música o videos",
    said: "¡Genial! Ya tenés el oído acostumbrado. Ahora te toca hablar.",
  },
  {
    id: "alone",
    label: "Por mi cuenta",
    said: "¡Eso habla bien de vos! Ahora no estás solo.",
  },
  {
    id: "nothing",
    label: "Nunca estudié",
    alone: true,
    said: "¡Mejor! Empezamos de cero y sin malas costumbres.",
  },
];

const EXPLAIN: readonly Option[] = [
  { id: "es", label: "En español", said: "¡Dale! Te explico en español." },
  { id: "en", label: "En inglés", said: "¡Me gusta! Todo en inglés, entonces." },
  { id: "auto", label: "Elegí vos", said: "¡Hecho! Lo voy viendo según cómo te sienta." },
];

/**
 * Where each answer to "how much English do you know" sits among the levels,
 * for the result to say whether what was seen is above, below or where they
 * put themselves. The service keeps the id as it was sent.
 */
export const SELF_LEVELS: Readonly<
  Record<string, { band: "A1" | "A2" | "B1" | "B2" | "C1"; label: string }>
> = Object.fromEntries(
  SELF.map((option, index) => [
    option.id,
    { band: (["A1", "A2", "B1", "B2", "C1"] as const)[index]!, label: option.label },
  ]),
);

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
  const picked = Array.isArray(answer) ? answer : answer ? [answer] : [];
  // In the order the screen lists them, not the order they were tapped: the
  // same picks are then always the same line, which is what lets it be kept.
  const options = optionsOf(question.id, answers).filter((option) =>
    picked.includes(option.id),
  );
  if (options.length === 1) return options[0]!.said ?? question.said;

  const several = SEVERAL[question.id];
  const names = options.map((option) => NAMED[`${question.id}.${option.id}`]);
  if (!several || options.length < 2 || names.some((name) => !name)) {
    return question.said;
  }
  return several.replace("{}", listed(names as string[]));
}

/**
 * How several picks are taken: by name. "Varios lugares" would fit any two
 * answers, and a line that fits any answer tells them nobody listened
 * (Joaquin, 2/dic). `{}` is where the names go.
 */
const SEVERAL: Partial<Record<QuestionId, string>> = {
  where: "¡Buenísimo! {}: vamos a preparar cada cosa.",
  hard: "¡Gracias por contarme! {}: todo eso se practica, y lo vamos a practicar juntos.",
  tried: "¡Bien! {}: todo eso suma. Ahora vas a juntarlo hablando.",
};

/** What each option is called inside a sentence, where its label does not fit. */
const NAMED: Record<string, string> = {
  "where.meetings": "reuniones",
  "where.interviews": "entrevistas",
  "where.writing": "escribir",
  "where.presenting": "presentaciones",
  "where.clients": "clientes",
  "where.reading": "lectura",
  "where.classes": "clases",
  "where.exam": "el examen",
  "where.exchange": "el intercambio",
  "where.airport": "el aeropuerto",
  "where.food": "restaurantes",
  "where.directions": "indicaciones",
  "where.people": "gente",
  "where.trouble": "imprevistos",
  "where.paperwork": "trámites",
  "where.job": "el trabajo",
  "where.daily": "el día a día",
  "where.friends": "amigos",
  "where.doctor": "el médico",
  "where.family": "tu familia",
  "where.games": "juegos",
  "where.social": "redes",
  "where.new": "gente nueva",
  "where.shows": "series",
  "where.music": "música",
  "where.books": "libros",
  "where.videos": "videos",
  "where.work": "el trabajo",
  "where.trips": "viajes",
  "where.media": "series",
  "hard.listening": "entender",
  "hard.words": "encontrar las palabras",
  "hard.speaking": "animarte a hablar",
  "hard.pronunciation": "la pronunciación",
  "hard.grammar": "la gramática",
  "hard.writing": "escribir",
  "tried.apps": "apps",
  "tried.school": "clases",
  "tried.tutor": "profesor particular",
  "tried.media": "series",
  "tried.alone": "estudiar por tu cuenta",
};

/**
 * Up to three by name, as a sentence opens: "Reuniones y clientes",
 * "Reuniones, clientes y lectura". Past three the list is longer than what it
 * is there to say, so it is the first two "y más".
 */
function listed(names: readonly string[]): string {
  const and = (next: string) => (/^h?i/i.test(next) ? "e" : "y");
  const [first, second, third] = names as [string, string, string?];
  const opened = first.charAt(0).toUpperCase() + first.slice(1);
  if (names.length === 2) return `${opened} ${and(second)} ${second}`;
  if (names.length === 3 && third) return `${opened}, ${second} ${and(third)} ${third}`;
  return `${opened}, ${second} y más`;
}

/**
 * What the voice says as a question comes on screen: how it took the answer
 * before, then the question itself, word for word as the title has it.
 * `step` one past the last is how it took the last answer and nothing more:
 * what comes next has its own first line, said by the screen that shows it.
 * Run together they were one long sentence that opened on the answer just
 * given and got to what to do now at the end, when nobody was listening for
 * it any more (Joaquin, 4/dic).
 *
 * Their name is said once, right after they give it. Every other line is out
 * of a short list that is the same for everybody, which is what lets whoever
 * serves them make each one once.
 *
 * `again` is somebody coming back to these questions, by a reload or on
 * another day: they are told this is where they were, not greeted from the
 * top and not answered for something they said last time.
 */
export function lineFor(step: number, answers: Answers, again = false): string | null {
  // The last answer has no line here: the screen that follows takes it.
  if (!Number.isInteger(step) || step < 0 || step >= QUESTIONS.length) return null;

  if (step === 0) {
    return again
      ? `Empecemos. ${QUESTIONS[0]!.title}`
      : `¡Hola! Soy Talkeo. Para empezar, ${lower(QUESTIONS[0]!.title)}`;
  }
  if (again) return `Nos quedamos acá. ${QUESTIONS[step]!.title}`;

  return `${taken(QUESTIONS[step - 1]!, answers)} ${QUESTIONS[step]!.title}`;
}

/** Whether a line was made for one person, and so is no use to the next. */
export function personal(step: number, answers: Answers, again = false): boolean {
  return step === 1 && !again && cleanName(answers.name).length > 0;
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
