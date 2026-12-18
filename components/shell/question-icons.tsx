/**
 * The icons at the left of each option in the onboarding questions, so an
 * option is understood before it is read.
 *
 * One family, "chunky cute": fat rounded forms that fill the 24 box, shown at
 * 22 to 28 px. Every form is a base tone with a rim of its darker tone along
 * the bottom (`Rim`), often a lighter top plane, and one small white
 * highlight. One clear object per icon, usually in two hues, out of the short
 * palette below, which reads on white, on near-black and on the selected tint.
 * Options that sit next to each other in a question do not share a main hue.
 * To add one: draw it fat, give its main form a rim, pick a hue its
 * neighbours do not use, and add its `question.option` key.
 */

import { useId, type ReactNode } from "react";

const ORANGE = { light: "#ffb565", base: "#f79d48", dark: "#d4742a", deep: "#b9642a" } as const;
const PEACH = { base: "#ffb066", dark: "#ec8a35", deep: "#d96f1c" } as const;
const YELLOW = { light: "#fff4cf", base: "#ffcf33", dark: "#eaa800" } as const;
const HONEY = { base: "#ffd66b", dark: "#f0ad1a", deep: "#f0bd2e" } as const;
const CORAL = { light: "#ffa598", base: "#ff7b6b", dark: "#e2554a", deep: "#b83c3c" } as const;
const PINK = { light: "#ff9db5", base: "#ff6b8e", dark: "#e84a72" } as const;
const VIOLET = { light: "#b08cff", base: "#8a5cf0", dark: "#6a3fd0" } as const;
const SKY = { light: "#9be1ff", base: "#3fb8f5", dark: "#1c8fd4" } as const;
const TEAL = { base: "#35d6c5", dark: "#17ab9c", deep: "#0e8a7e" } as const;
const GREEN = { light: "#8fe6a9", base: "#4fd17a", dark: "#2fa95a" } as const;
const WOOD = "#c9702c";
const GLASS = "#f2fbff";
const WHITE = "#fff";

type Tone = { base: string; dark: string };

const round = { strokeLinecap: "round", strokeLinejoin: "round" } as const;
const drawn = { fill: "none", ...round } as const;

/**
 * A shape with a rim of its darker tone along the bottom, following its
 * contour: the darker copy stays put and the base copy sits `dy` higher,
 * cut to the shape's own outline.
 */
function Rim({
  base,
  dark,
  dy = 2,
  children,
}: Tone & {
  dy?: number;
  children: ReactNode;
}) {
  const id = useId();
  const copy = (tone: string, lift = 0) => (
    <g
      fill={tone}
      stroke={tone}
      strokeWidth="0"
      strokeLinejoin="round"
      transform={lift ? `translate(0 ${-lift})` : undefined}
    >
      {children}
    </g>
  );
  return (
    <>
      <mask id={id} maskUnits="userSpaceOnUse" x="-2" y="-2" width="28" height="28">
        {copy(WHITE)}
      </mask>
      {copy(dark)}
      <g mask={`url(#${id})`}>{copy(base, dy)}</g>
    </>
  );
}

function shine(d: string, width = 1.5, opacity = 0.7) {
  return (
    <path d={d} stroke={WHITE} strokeOpacity={opacity} strokeWidth={width} {...drawn} />
  );
}

const TILT = "rotate(45 12 12)";

const HEART =
  "M12 21.5S2 15.8 2 8.9c0-3.3 2.6-5.7 5.5-5.7 1.800 0 3.500.9 4.500 2.400 1-1.500 2.700-2.400 4.500-2.400 2.900 0 5.500 2.400 5.500 5.700 0 6.900-10 12.600-10 12.600z";

/** Head and shoulders, with the neck at `x`, `y`. The head is always yellow. */
function person(x: number, y: number, size: number, body: Tone, dy = 1.8) {
  const at = `translate(${x} ${y}) scale(${size})`;
  return (
    <>
      <Rim {...body} dy={dy}>
        <path
          transform={at}
          d="M-7 6.200C-7 1.500-4.100-1.600 0-1.600S7 1.500 7 6.200a1.300 1.300 0 0 1-1.300 1.300H-5.700A1.300 1.300 0 0 1-7 6.200z"
        />
      </Rim>
      <Rim {...YELLOW} dy={dy * 0.8}>
        <circle transform={at} cy="-5.8" r="4.1" />
      </Rim>
    </>
  );
}

function bubble(tone: Tone, tail: "left" | "right") {
  return (
    <Rim {...tone}>
      <rect x="1.5" y="2.5" width="21" height="15" rx="6.5" />
      <path
        d={tail === "left" ? "M6.500 16.500v4.700l5.200-4.700z" : "M17.500 16.500v4.700l-5.200-4.700z"}
        strokeWidth="1.7"
      />
    </Rim>
  );
}

/** A pencil drawn point down around its middle; `at` places and turns it. */
function pencil(at: string) {
  return (
    <>
      <Rim {...YELLOW} dy={1.6}>
        <path transform={at} d="M-2.800-7.500h5.600V3.200h-5.600z" strokeWidth=".8" />
      </Rim>
      <Rim base={YELLOW.light} dark={HONEY.deep} dy={1.1}>
        <path transform={at} d="M-2.800 3.200h5.600L0 8.600z" strokeWidth=".8" />
      </Rim>
      <path
        transform={at}
        d="M-1 6.700h2L0 8.600z"
        fill={ORANGE.deep}
        stroke={ORANGE.deep}
        strokeWidth=".9"
        strokeLinejoin="round"
      />
      <Rim {...PINK} dy={1.3}>
        <rect transform={at} x="-2.8" y="-11.2" width="5.6" height="4.4" rx="1.8" />
      </Rim>
      <rect transform={at} x="-2.8" y="-8.1" width="5.6" height="1.5" fill={WHITE} />
    </>
  );
}

const briefcase = (
  <>
    <path
      d="M8.300 8.200V6.300A2.300 2.300 0 0 1 10.600 4h2.800a2.300 2.300 0 0 1 2.300 2.300v1.900"
      stroke={ORANGE.deep}
      strokeWidth="2.4"
      {...drawn}
    />
    <Rim {...ORANGE} dy={2.2}>
      <rect x="1.5" y="7" width="21" height="14.5" rx="4.8" />
    </Rim>
    <path
      d="M1.500 11.800A4.800 4.800 0 0 1 6.300 7h11.400a4.800 4.800 0 0 1 4.800 4.800 2.800 2.800 0 0 1-2.800 2.800H4.300a2.800 2.800 0 0 1-2.800-2.800z"
      fill={ORANGE.light}
    />
    <Rim base={YELLOW.light} dark={HONEY.deep} dy={1.2}>
      <rect x="9.6" y="12" width="4.8" height="4.8" rx="1.7" />
    </Rim>
    {shine("M5.800 9.300h2.600")}
  </>
);

const plane = (
  <>
    <Rim {...SKY} dy={1.3}>
      <path
        transform={TILT}
        d="M9.500 8.500 1.800 13.800v3l7.700-1.800zM14.500 8.500l7.700 5.300v3l-7.700-1.800zM10 18.300l-3.200 2.400v1.500l3.700-.9zM14 18.300l3.200 2.400v1.500l-3.700-.9z"
        strokeWidth="2"
      />
    </Rim>
    <Rim base={SKY.light} dark={SKY.base} dy={1.6}>
      <path
        transform={TILT}
        d="M12 1.200c1.900 0 3.100 2.100 3.100 4.600v12.400c0 1.900-1.200 3.500-3.100 4.500-1.900-1-3.100-2.600-3.100-4.500V5.800c0-2.500 1.200-4.600 3.100-4.600z"
      />
    </Rim>
    <circle cx="16.5" cy="7.5" r="1.3" fill={WHITE} />
  </>
);

const talk = (
  <>
    <Rim {...YELLOW} dy={1.8}>
      <rect x="9.5" y="9.3" width="13" height="10.2" rx="4.3" />
      <path d="M19 18.500v2.600l-3.600-2.600z" strokeWidth="1.7" />
    </Rim>
    <Rim {...GREEN}>
      <rect x="1.5" y="2.3" width="15" height="11.7" rx="4.8" />
      <path d="M5.400 13v3.100l4-3.100z" strokeWidth="1.7" />
    </Rim>
    <circle cx="5.8" cy="7.3" r="1.25" fill={WHITE} />
    <circle cx="9" cy="7.3" r="1.25" fill={WHITE} />
    <circle cx="12.2" cy="7.3" r="1.25" fill={WHITE} />
  </>
);

const board = (
  <>
    <path d="M7.500 18.500 6 22M16.500 18.500 18 22" stroke={ORANGE.deep} strokeWidth="2.2" {...drawn} />
    <Rim {...ORANGE} dy={2.2}>
      <rect x="1.5" y="2" width="21" height="17.5" rx="4.6" />
    </Rim>
    <rect x="3.7" y="4.1" width="16.6" height="11" rx="2.6" fill={TEAL.dark} />
    <path d="M6.800 12.400 9 6.900l2.200 5.500M7.600 10.600h2.800" stroke={WHITE} strokeWidth="1.6" {...drawn} />
    <path d="M13.800 7.800h3.700M13.800 11h2.300" stroke={WHITE} strokeOpacity=".8" strokeWidth="1.6" {...drawn} />
  </>
);

const media = (
  <>
    <path d="M7.500 20.800h7" stroke={VIOLET.dark} strokeWidth="2.4" {...drawn} />
    <Rim {...VIOLET}>
      <rect x="1.5" y="2.5" width="21" height="16" rx="4.8" />
    </Rim>
    <rect x="3.8" y="4.7" width="16.400" height="9.700" rx="2.600" fill={GLASS} />
    <path
      d="M9.800 7.200v4.700l4.100-2.350z"
      fill={VIOLET.base}
      stroke={VIOLET.base}
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    <Rim {...YELLOW} dy={1.1}>
      <ellipse cx="17.9" cy="20" rx="2.7" ry="2.2" />
      <path d="M19 12.800l3.700 1.300v2.700L20.600 16v4H19z" strokeWidth=".8" />
    </Rim>
  </>
);

const ICONS: Record<string, ReactNode> = {
  "purpose.work": briefcase,
  "purpose.study": (
    <>
      <Rim {...VIOLET}>
        <path d="M5.500 10.500v6c0 2.200 2.900 3.900 6.500 3.900s6.500-1.700 6.500-3.900v-6z" />
      </Rim>
      <Rim base={VIOLET.light} dark={VIOLET.base} dy={1.6}>
        <path d="M12 4.200 2.700 9l9.300 4.800L21.300 9z" strokeWidth="2.4" />
      </Rim>
      <path d="M20.700 9.600v4" stroke={YELLOW.base} strokeWidth="1.8" strokeLinecap="round" />
      <Rim {...YELLOW} dy={1}>
        <circle cx="20.7" cy="15.5" r="1.9" />
      </Rim>
      {shine("M8.300 7.800l3-1.500")}
    </>
  ),
  "purpose.travel": plane,
  "purpose.move": (
    <>
      <Rim {...HONEY}>
        <rect x="3.8" y="9.5" width="16.4" height="12" rx="3.6" />
      </Rim>
      <path d="M9.700 21.500v-4.900a2.300 2.300 0 0 1 4.600 0v4.900z" fill={WOOD} />
      <Rim {...CORAL} dy={1.6}>
        <path d="M12 3.800 2.800 11h18.400z" strokeWidth="3" />
      </Rim>
      {shine("M8.400 7.200l2.500-2")}
    </>
  ),
  "purpose.people": talk,
  "purpose.fun": (
    <>
      <Rim {...PINK} dy={2.2}>
        <path d={HEART} />
      </Rim>
      {shine("M6.800 5.700c-1.300.4-2.100 1.500-2.100 2.900", 1.7)}
    </>
  ),
  "purpose.other": (
    <>
      <Rim {...TEAL} dy={2.2}>
        <circle cx="12" cy="12" r="10.3" />
      </Rim>
      <circle cx="7" cy="11" r="1.8" fill={WHITE} />
      <circle cx="12" cy="11" r="1.8" fill={WHITE} />
      <circle cx="17" cy="11" r="1.8" fill={WHITE} />
      {shine("M6.300 5.300c1.200-1 2.600-1.600 4.100-1.900")}
    </>
  ),

  "where.meetings": (
    <>
      <Rim base={TEAL.dark} dark={TEAL.deep} dy={1.6}>
        <path d="M16 10.600 21.300 7.300v9.400L16 13.400z" strokeWidth="2" />
      </Rim>
      <Rim {...TEAL} dy={2.2}>
        <rect x="1.5" y="4.8" width="15.5" height="14.4" rx="4.8" />
      </Rim>
      <circle cx="6.3" cy="9.2" r="1.5" fill={WHITE} />
    </>
  ),
  "where.interviews": (
    <>
      <Rim {...SKY} dy={2.2}>
        <path d="M2 20.300c0-4.700 4.200-8 10-8s10 3.300 10 8a1.700 1.700 0 0 1-1.700 1.700H3.700A1.700 1.700 0 0 1 2 20.300z" />
      </Rim>
      <path d="M8.300 12.700 12 17l3.700-4.300c-1.100-.3-2.400-.4-3.700-.4s-2.600.1-3.700.4z" fill={WHITE} />
      <path
        d="M12 14.800l1.500 1.600-1.500 4-1.500-4z"
        fill={CORAL.base}
        stroke={CORAL.base}
        strokeWidth=".9"
        strokeLinejoin="round"
      />
      <Rim {...YELLOW} dy={1.7}>
        <circle cx="12" cy="6.8" r="5.3" />
      </Rim>
      {shine("M9 5.200c.5-.8 1.200-1.300 2.100-1.600", 1.3)}
    </>
  ),
  "where.writing": (
    <>
      <Rim base={VIOLET.light} dark={VIOLET.base}>
        <rect x="2" y="1.800" width="14.500" height="19" rx="3.800" />
      </Rim>
      <path d="M5.600 6.800h7.300M5.600 10.400h4.400" stroke={WHITE} strokeOpacity=".9" strokeWidth="1.7" {...drawn} />
      {pencil("translate(16.200 13.800) rotate(45) scale(.96)")}
    </>
  ),
  "where.presenting": (
    <>
      <path d="M12 15 7.300 22M12 15l4.700 7" stroke={PINK.dark} strokeWidth="2.3" {...drawn} />
      <Rim {...PINK}>
        <rect x="1.5" y="2" width="21" height="15" rx="4.4" />
      </Rim>
      <rect x="5.600" y="9.700" width="3" height="4" rx="1.200" fill={WHITE} />
      <rect x="10.500" y="7.200" width="3" height="6.500" rx="1.200" fill={WHITE} />
      <rect x="15.400" y="4.700" width="3" height="9" rx="1.200" fill={WHITE} />
    </>
  ),
  "where.clients": (
    <>
      <Rim {...ORANGE} dy={1.5}>
        <rect x="12.300" y="1.300" width="11" height="8.800" rx="3.800" />
        <path d="M15 9.300v2.900l3.300-2.900z" strokeWidth="1.400" />
      </Rim>
      <circle cx="15.400" cy="5" r="1" fill={WHITE} />
      <circle cx="17.800" cy="5" r="1" fill={WHITE} />
      <circle cx="20.200" cy="5" r="1" fill={WHITE} />
      {person(8.200, 14, 1, GREEN)}
    </>
  ),
  "where.reading": (
    <>
      <Rim {...CORAL} dy={2.2}>
        <rect x="1.200" y="4.800" width="21.600" height="16" rx="3.600" />
      </Rim>
      <path d="M3.300 5.300c3.100-1.400 6-1.100 8.700.9v11.300c-2.700-2-5.600-2.300-8.700-.9z" fill={WHITE} />
      <path d="M20.700 5.300c-3.100-1.400-6-1.100-8.700.9v11.300c2.700-2 5.600-2.300 8.700-.9z" fill={YELLOW.light} />
      <path
        d="M5.300 8.300c1.600-.4 3.100-.2 4.600.5M5.300 11.500c1.600-.4 3.100-.2 4.600.5M14.100 8.800c1.500-.7 3-.9 4.600-.5M14.100 12c1.500-.7 3-.9 4.600-.5"
        stroke={CORAL.light}
        strokeWidth="1.3"
        {...drawn}
      />
    </>
  ),
  "where.classes": board,
  "where.exam": (
    <>
      <Rim {...HONEY}>
        <rect x="2.500" y="1.500" width="15" height="20" rx="3.800" />
      </Rim>
      <path d="M6 6.300h8M6 9.900h8M6 13.500h3.300" stroke={ORANGE.dark} strokeOpacity=".75" strokeWidth="1.6" {...drawn} />
      <Rim {...GREEN} dy={1.5}>
        <circle cx="16.800" cy="16.800" r="5.700" />
      </Rim>
      <path d="M14.200 16.200l1.900 1.900 3.300-3.700" stroke={WHITE} strokeWidth="1.9" {...drawn} />
    </>
  ),
  "where.exchange": (
    <>
      <Rim {...SKY} dy={2.2}>
        <circle cx="12" cy="12" r="10.4" />
      </Rim>
      <path
        d="M7.600 3.800c1.800-.5 3.800.2 4.400 1.600.5 1.300-.5 2.100-1.500 2.800-1.100.8-.7 2.300-2 2.800-1.400.5-2.300-.9-3.500-1.300-1.200-.4-2.400.3-3 .2.700-2.900 2.800-5.200 5.600-6.100zM14.600 11c1.500-.6 3.500-.3 4.600.8 1 1.100.7 2.800-.3 3.900-1 1.200-2.600 2-3.900 1.400-1.200-.6-.8-2-1.300-3.200-.4-1.100-.200-2.400.9-2.900z"
        fill={GREEN.base}
      />
      {shine("M15.800 3.900c1.500.7 2.700 1.800 3.500 3.100")}
    </>
  ),
  "where.airport": (
    <>
      <path
        d="M8.600 6.500V4.200a2 2 0 0 1 2-2h2.800a2 2 0 0 1 2 2v2.300"
        stroke={TEAL.deep}
        strokeWidth="2.3"
        {...drawn}
      />
      <circle cx="7.800" cy="21.300" r="1.700" fill={TEAL.deep} />
      <circle cx="16.200" cy="21.300" r="1.700" fill={TEAL.deep} />
      <Rim {...TEAL} dy={2.2}>
        <rect x="3.500" y="5.500" width="17" height="15.500" rx="4.400" />
      </Rim>
      <path d="M9.200 9v6.500M14.800 9v6.500" stroke={TEAL.dark} strokeWidth="2" {...drawn} />
      <Rim {...YELLOW} dy={1.1}>
        <rect x="15.300" y="7.300" width="5.400" height="6.200" rx="1.900" />
      </Rim>
      {shine("M6.600 8.200h1.500")}
    </>
  ),
  "where.food": (
    <>
      <Rim {...ORANGE} dy={1.8}>
        <rect x="2.600" y="16" width="18.800" height="6.200" rx="2.900" />
      </Rim>
      <rect x="1.800" y="13.200" width="20.400" height="4.400" rx="2.200" fill={ORANGE.deep} />
      <path
        d="M1.500 12.300c0-1 .8-1.800 1.800-1.800h17.400c1 0 1.800.8 1.800 1.800 0 1.300-1.200 2-2.300 1.700-1.100-.3-1.600 1-2.800 1s-1.600-1.100-2.700-1.100-1.500 1.100-2.700 1.100-1.600-1.100-2.700-1.100-1.500 1.100-2.700 1.100-1.700-1.300-2.800-1c-1.100.3-2.300-.4-2.300-1.700z"
        fill={GREEN.base}
      />
      <Rim {...ORANGE} dy={1.5}>
        <path d="M2.300 10.500c0-5 4.300-8.500 9.700-8.500s9.700 3.500 9.700 8.500a1.200 1.200 0 0 1-1.200 1.200h-17a1.200 1.200 0 0 1-1.200-1.200z" />
      </Rim>
      <path d="M8.300 6.300h.6M12.200 4.700h.6M15.600 6.700h.6" stroke={YELLOW.light} strokeWidth="1.5" {...drawn} />
    </>
  ),
  "where.directions": (
    <>
      <Rim {...GREEN}>
        <rect x="1.500" y="10" width="21" height="12" rx="3.600" />
      </Rim>
      <path d="M8.300 10h7.400v10H8.300z" fill={GREEN.light} />
      <Rim {...CORAL} dy={1.8}>
        <path d="M12 1c-3.700 0-6.600 2.800-6.600 6.400 0 4.400 4.800 8.500 6.600 9.900 1.800-1.400 6.600-5.500 6.600-9.900C18.600 3.800 15.700 1 12 1z" />
      </Rim>
      <circle cx="12" cy="7.200" r="2.500" fill={WHITE} />
    </>
  ),
  "where.people": talk,
  "where.trouble": (
    <>
      <Rim {...YELLOW} dy={2.2}>
        <path d="M12 4 20.800 19H3.200z" strokeWidth="4.200" />
      </Rim>
      <path d="M12 8.400v5" stroke={ORANGE.deep} strokeWidth="2.600" {...drawn} />
      <circle cx="12" cy="16.700" r="1.500" fill={ORANGE.deep} />
      {shine("M8.500 7.800l1.300-2.200", 1.400)}
    </>
  ),
  "where.paperwork": (
    <>
      <Rim base={VIOLET.light} dark={VIOLET.base}>
        <rect x="2.500" y="1.500" width="15" height="20" rx="3.800" />
      </Rim>
      <path d="M6 6.300h8M6 9.900h8M6 13.500h3.300" stroke={WHITE} strokeOpacity=".9" strokeWidth="1.700" {...drawn} />
      <Rim {...CORAL} dy={1.5}>
        <circle cx="16.800" cy="16.800" r="5.700" />
      </Rim>
      <circle cx="16.800" cy="16.100" r="2.500" fill="none" stroke={WHITE} strokeWidth="1.600" />
    </>
  ),
  "where.job": briefcase,
  "where.daily": (
    <>
      <Rim {...HONEY} dy={1.1}>
        <rect x="13" y="1" width="4.400" height="12" rx="2.200" transform="rotate(14 15 7)" />
      </Rim>
      <Rim {...CORAL} dy={1.2}>
        <circle cx="8.300" cy="6.800" r="3.700" />
      </Rim>
      <path d="M8.300 3.300c.3-1 1-1.600 2-1.800" stroke={GREEN.dark} strokeWidth="1.400" {...drawn} />
      <Rim {...GREEN} dy={2.2}>
        <path d="M4.300 9.300h15.400l.9 10.300a2.300 2.300 0 0 1-2.300 2.500H5.700a2.300 2.300 0 0 1-2.300-2.500z" strokeWidth="1.800" />
      </Rim>
      <path d="M8.500 12.500a3.500 3.500 0 0 0 7 0" stroke={WHITE} strokeOpacity=".9" strokeWidth="1.800" {...drawn} />
    </>
  ),
  "where.friends": (
    <>
      {person(16.300, 13.800, 0.9, PINK)}
      {person(8.200, 14, 1, SKY)}
    </>
  ),
  "where.doctor": (
    <>
      <Rim {...CORAL} dy={2.2}>
        <rect x="2" y="2" width="20" height="20" rx="6" />
      </Rim>
      <path
        d="M10.300 6.200h3.400v3.300H17v3.400h-3.300v3.300h-3.400v-3.300H7V9.500h3.300z"
        fill={WHITE}
        stroke={WHITE}
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </>
  ),
  "where.family": (
    <>
      {person(8.800, 13.800, 1.050, ORANGE)}
      {person(17.600, 16.800, 0.66, GREEN, 1.4)}
      <Rim {...PINK} dy={1}>
        <path transform="translate(14.300 .2) scale(.38)" d={HEART} />
      </Rim>
    </>
  ),
  "where.games": (
    <>
      <Rim {...VIOLET}>
        <path d="M7 5h10a5.500 5.500 0 0 1 5.400 4.500l.9 5.600a3.300 3.300 0 0 1-6 2.400L16 15.500H8l-1.300 2a3.300 3.300 0 0 1-6-2.400l.9-5.600A5.500 5.500 0 0 1 7 5z" />
      </Rim>
      <path
        d="M6.500 7.700h1.800v1.500h1.500V11H8.300v1.500H6.500V11H5V9.200h1.500z"
        fill={WHITE}
        stroke={WHITE}
        strokeWidth=".6"
        strokeLinejoin="round"
      />
      <circle cx="15.200" cy="11.200" r="1.500" fill={YELLOW.base} />
      <circle cx="18.300" cy="8.700" r="1.500" fill={PINK.light} />
    </>
  ),
  "where.social": (
    <>
      {bubble(PINK, "left")}
      <path transform="translate(6.500 3.300) scale(.46)" d={HEART} fill={WHITE} />
    </>
  ),
  "where.new": (
    <>
      <Rim {...YELLOW} dy={1.8}>
        <g transform="translate(12 13.500) rotate(-14) scale(1.120)">
          <rect x="-4.700" y="-7.200" width="2.300" height="9" rx="1.150" />
          <rect x="-2.300" y="-8.800" width="2.300" height="10" rx="1.150" />
          <rect x=".1" y="-8.400" width="2.300" height="10" rx="1.150" />
          <rect x="2.500" y="-6.600" width="2.300" height="9" rx="1.150" />
          <rect x="-4.800" y="-2.600" width="9.700" height="10.100" rx="4.200" />
          <rect x="-9.800" y=".5" width="6.500" height="3" rx="1.500" transform="rotate(40 -4.300 2)" />
        </g>
      </Rim>
      <path
        transform="translate(12 13.500) rotate(-14) scale(1.120)"
        d="M-2.350-5.500v4.500M.050-6.500v5.500M2.450-5.500v4.500"
        stroke={YELLOW.dark}
        strokeWidth=".7"
        {...drawn}
      />
      <path d="M19.800 4.200c1.300 1.200 2.100 2.800 2.300 4.600" stroke={SKY.base} strokeWidth="1.900" {...drawn} />
      <path d="M1.800 15.200c.2 1.800 1 3.400 2.300 4.600" stroke={SKY.base} strokeWidth="1.900" {...drawn} />
    </>
  ),
  "where.shows": (
    <>
      <Rim {...CORAL}>
        <path d="M5 10h14l-1.500 10.300a1.900 1.900 0 0 1-1.900 1.600H8.400a1.900 1.900 0 0 1-1.900-1.600z" strokeWidth="1.600" />
      </Rim>
      <path d="M9.400 11.500l.6 7.500M14.600 11.500l-.6 7.500" stroke={WHITE} strokeWidth="2.100" {...drawn} />
      <Rim {...YELLOW} dy={1.3}>
        <circle cx="6.700" cy="7.800" r="3.300" />
        <circle cx="12" cy="5.300" r="3.900" />
        <circle cx="17.300" cy="7.800" r="3.300" />
        <circle cx="9.700" cy="9" r="2.800" />
        <circle cx="14.300" cy="9" r="2.800" />
      </Rim>
      {shine("M10.300 4.200c.4-.5.900-.8 1.500-.9", 1.300)}
    </>
  ),
  "where.music": (
    <>
      <Rim {...PINK} dy={1.8}>
        <ellipse cx="6.500" cy="18.200" rx="4" ry="3.300" />
        <ellipse cx="17.700" cy="15.800" rx="4" ry="3.300" />
        <path d="M8 4.300l13.700-3v14.500h-2.500V7.200L10.500 9.100v9.100H8z" strokeWidth="1" />
      </Rim>
      {shine("M4.500 16.500c.4-.5.900-.8 1.500-.9", 1.300)}
    </>
  ),
  "where.books": (
    <>
      <Rim {...GREEN} dy={1.5}>
        <rect x="2.500" y="15.400" width="19.500" height="6.800" rx="2.400" />
      </Rim>
      <path d="M6.800 16.300v2.600" stroke={WHITE} strokeOpacity=".85" strokeWidth="1.500" {...drawn} />
      <Rim {...SKY} dy={1.5}>
        <rect x="4.500" y="8.600" width="18" height="6.800" rx="2.400" />
      </Rim>
      <path d="M18.300 9.500v2.600" stroke={WHITE} strokeOpacity=".85" strokeWidth="1.500" {...drawn} />
      <Rim {...ORANGE} dy={1.5}>
        <rect x="1.500" y="1.800" width="18" height="6.800" rx="2.400" />
      </Rim>
      <path d="M5.800 2.700v2.600" stroke={WHITE} strokeOpacity=".85" strokeWidth="1.500" {...drawn} />
    </>
  ),
  "where.videos": (
    <>
      <Rim {...SKY} dy={2.2}>
        <rect x="1.500" y="3.300" width="21" height="17.400" rx="5.800" />
      </Rim>
      <path
        d="M10 8v6l5.200-3z"
        fill={WHITE}
        stroke={WHITE}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {shine("M5.800 6.500h2")}
    </>
  ),
  "where.work": briefcase,
  "where.trips": plane,
  "where.media": media,
  "where.unsure": (
    <>
      <Rim {...PINK} dy={2.2}>
        <circle cx="12" cy="12" r="10.300" />
      </Rim>
      <path
        d="M9 8.700a3.100 3.100 0 1 1 4.900 2.500c-1.100.8-1.900 1.400-1.900 2.700"
        stroke={WHITE}
        strokeWidth="2.400"
        {...drawn}
      />
      <circle cx="12" cy="17.200" r="1.500" fill={WHITE} />
    </>
  ),

  "hard.listening": (
    <>
      <Rim {...PEACH}>
        <path d="M9.500 1.800A7.500 7.500 0 0 0 2 9.300c0 2.100.6 3.500 1.500 4.900.7 1.200 1 2.300 1.200 3.700.3 2.400 2 4.100 4.300 4.100 2.500 0 3.900-1.600 4.400-3.900.3-1.300 1-2.200 1.900-3.300A8.100 8.100 0 0 0 17 9.300a7.500 7.500 0 0 0-7.500-7.500z" />
      </Rim>
      <path
        d="M6.300 9.300a3.200 3.200 0 1 1 5.700 2c-.9 1-1.700 1.700-1.900 3.100"
        stroke={PEACH.deep}
        strokeWidth="2"
        {...drawn}
      />
      <path d="M19.600 6.600c.9 1.700.9 3.900 0 5.600" stroke={SKY.base} strokeWidth="2" {...drawn} />
      <path d="M22.100 4.800c1.200 2.800 1.200 6.400 0 9.200" stroke={SKY.light} strokeWidth="2" {...drawn} />
    </>
  ),
  "hard.words": (
    <>
      {bubble(VIOLET, "left")}
      <circle cx="7.200" cy="9.500" r="1.700" fill={WHITE} />
      <circle cx="12" cy="9.500" r="1.700" fill={WHITE} />
      <circle cx="16.800" cy="9.500" r="1.700" fill={WHITE} />
    </>
  ),
  "hard.speaking": (
    <>
      <Rim {...YELLOW} dy={1.2}>
        <path
          d="M4.800 10.500a7.200 7.200 0 0 0 14.400 0M12 17.700v3.500M8.300 21.800h7.400"
          fill="none"
          strokeWidth="2.300"
          strokeLinecap="round"
        />
      </Rim>
      <Rim {...TEAL}>
        <rect x="7.600" y="1" width="8.800" height="14" rx="4.400" />
      </Rim>
      {shine("M10.300 4.300v2.500")}
    </>
  ),
  "hard.pronunciation": (
    <>
      <Rim {...CORAL} dy={2.2}>
        <path d="M1.500 10.500c2.500-3.800 5.600-6.300 7.900-6.300 1 0 1.900.5 2.600 1.100.7-.6 1.600-1.100 2.600-1.100 2.300 0 5.400 2.500 7.900 6.300-2.100 6-5.900 9.700-10.500 9.700S3.600 16.500 1.500 10.500z" />
      </Rim>
      <path d="M4.900 10.300c2.300-1 4.600-1.500 7.100-1.500s4.800.5 7.100 1.500c-1.500 3.200-4 5.100-7.100 5.100s-5.600-1.900-7.100-5.100z" fill={CORAL.deep} />
      <path d="M6.300 9.800c1.900-.7 3.700-1 5.700-1s3.800.3 5.700 1v1.300c0 .5-.4.900-.9.900H7.200a.9.900 0 0 1-.9-.9z" fill={WHITE} />
      {shine("M5.800 6.900c.8-.7 1.600-1.200 2.400-1.500", 1.300)}
    </>
  ),
  "hard.grammar": (
    <>
      <Rim {...GREEN} dy={2.2}>
        <rect x="1.500" y="2.300" width="21" height="19.400" rx="5.800" />
      </Rim>
      <path
        d="M5.200 15.800 8.400 7.200h.4l3.200 8.600M6.400 13h4.400"
        stroke={WHITE}
        strokeWidth="2"
        {...drawn}
      />
      <circle cx="16.300" cy="13.100" r="2.600" fill="none" stroke={WHITE} strokeWidth="2" />
      <path d="M19 10.300v5.500" stroke={WHITE} strokeWidth="2" {...drawn} />
    </>
  ),
  "hard.writing": pencil("translate(11.700 12.300) rotate(45) scale(1.240)"),
  "hard.all": (
    <>
      <Rim {...PINK} dy={1.4}>
        <circle cx="6.800" cy="6.800" r="5" />
      </Rim>
      <Rim {...YELLOW} dy={1.4}>
        <rect x="13" y="1.800" width="9.500" height="9.800" rx="3" />
      </Rim>
      <Rim {...GREEN} dy={1.4}>
        <path d="M6.800 15.300l4 6H2.800z" strokeWidth="2.600" />
      </Rim>
      <Rim {...SKY} dy={1.4}>
        <rect x="13.700" y="13.600" width="8" height="8" rx="2.400" transform="rotate(45 17.700 17.600)" />
      </Rim>
    </>
  ),

  "tried.apps": (
    <>
      <Rim {...SKY}>
        <rect x="4.8" y="1.3" width="14.4" height="21.4" rx="4.4" />
      </Rim>
      <rect x="6.8" y="3.6" width="10.4" height="13.6" rx="2.4" fill={GLASS} />
      <rect x="8.1" y="5.3" width="3.5" height="3.5" rx="1.2" fill={PINK.base} />
      <rect x="12.4" y="5.3" width="3.5" height="3.5" rx="1.2" fill={YELLOW.base} />
      <rect x="8.1" y="9.6" width="3.5" height="3.5" rx="1.2" fill={GREEN.base} />
      <rect x="12.4" y="9.6" width="3.5" height="3.5" rx="1.2" fill="#a47bff" />
      {shine("M10.400 19h3.200", 1.5, 0.85)}
    </>
  ),
  "tried.school": board,
  "tried.tutor": (
    <>
      <Rim {...TEAL} dy={1.4}>
        <rect x="12.800" y="1.500" width="10.400" height="9" rx="2.800" />
      </Rim>
      <path d="M16.300 8l1.700-4.200L19.700 8M16.900 6.700h2.200" stroke={WHITE} strokeWidth="1.400" {...drawn} />
      {person(8.200, 14, 1, PINK)}
    </>
  ),
  "tried.media": media,
  "tried.alone": (
    <>
      {person(12, 10.300, 1, ORANGE)}
      <Rim {...TEAL} dy={1.6}>
        <rect x="2.800" y="13.800" width="18.400" height="8.700" rx="2.600" />
      </Rim>
      <path d="M4.600 14.600c2.600-.9 5-.7 7.400.7v5c-2.400-1.400-4.800-1.600-7.400-.7z" fill={WHITE} />
      <path d="M19.400 14.600c-2.600-.9-5-.7-7.400.7v5c2.400-1.400 4.800-1.600 7.400-.7z" fill={YELLOW.light} />
    </>
  ),
  "tried.nothing": (
    <>
      <path d="M12 13V8" stroke={GREEN.dark} strokeWidth="2.200" {...drawn} />
      <Rim {...GREEN} dy={1.3}>
        <path d="M12 9.300C8 9.800 5 7.600 4.300 3.500c4.200-.6 7.200 1.500 7.700 5.800z" strokeWidth="1" />
      </Rim>
      <Rim base={GREEN.light} dark={GREEN.base} dy={1.3}>
        <path d="M12 7.200c.3-3.500 3-5.800 7.300-5.500.2 4-2.700 6.300-7.300 5.500z" strokeWidth="1" />
      </Rim>
      <Rim {...ORANGE} dy={1.8}>
        <path d="M5.800 14.500h12.400l-1.200 6a2 2 0 0 1-2 1.600H9a2 2 0 0 1-2-1.600z" strokeWidth="1.600" />
      </Rim>
      <rect x="3.800" y="12.300" width="16.400" height="4" rx="2" fill={ORANGE.light} />
    </>
  ),

  "explain.es": (
    <>
      {bubble(CORAL, "left")}
      <path
        d="M10.300 6.300H7.100v7h3.200M7.100 9.800h2.700M16.700 7.200c-.5-.6-1.300-.9-2.100-.9-1.300 0-2.200.7-2.200 1.700 0 2.200 4.500 1.200 4.500 3.600 0 1.100-1 1.800-2.300 1.800-.9 0-1.800-.4-2.300-1"
        stroke={WHITE}
        strokeWidth="1.900"
        {...drawn}
      />
    </>
  ),
  "explain.en": (
    <>
      {bubble(SKY, "right")}
      <path
        d="M10.300 6.300H7.100v7h3.200M7.100 9.800h2.700M12.800 13.300v-7l4.200 7v-7"
        stroke={WHITE}
        strokeWidth="1.900"
        {...drawn}
      />
    </>
  ),
  "explain.auto": (
    <>
      <Rim {...YELLOW} dy={1.8}>
        <path
          d="M10.500 2.500c.8 5 2.700 6.900 7.700 7.700-5 .8-6.900 2.700-7.700 7.700-.8-5-2.700-6.900-7.700-7.700 5-.8 6.900-2.700 7.700-7.700z"
          strokeWidth="2.2"
        />
      </Rim>
      <Rim base={VIOLET.light} dark={VIOLET.base} dy={1.2}>
        <path
          d="M18.700 14.300c.4 2.300 1.200 3.100 3.500 3.500-2.300.4-3.100 1.200-3.500 3.500-.4-2.300-1.200-3.100-3.500-3.500 2.300-.4 3.100-1.200 3.500-3.500z"
          strokeWidth="1.5"
        />
      </Rim>
      {shine("M8.200 8.700c.9-.5 1.500-1.200 1.900-2.100", 1.4)}
    </>
  ),
};

/**
 * The second family, which takes over from the first one question at a time
 * (Joaquin, 17/dic: the round ones read as childish; "estilo más Brilliant").
 *
 * Flat and plain: each object is two tones of one hue, the deeper one a
 * plane on its right or its foot with a clean edge, never a rim that follows
 * the contour. Corners are rounded and dots are round, so nothing reads as
 * pixels (Joaquin, 17/dic, on the first cut of this family: "quitale el
 * toque 32 bit"). Details are one ink, the type's own near-black, so an icon
 * sits beside its label as part of the same line. No highlights, no faces,
 * nothing that bounces.
 */
const INK = "#25252b";
const F = {
  orange: ["#f08a34", "#c96a1c"],
  teal: ["#2fb5a0", "#1f8f7d"],
  sky: ["#3fa9f5", "#1f7fd1"],
  coral: ["#f0604f", "#cc4638"],
  sand: ["#f4d49b", "#e2b976"],
  green: ["#34c47c", "#22a062"],
  violet: ["#7b61ff", "#5a41d6"],
  pink: ["#ff5a79", "#d93a5e"],
  yellow: ["#ffc93d", "#e2a514"],
  grey: ["#e4e5ea", "#c9cbd3"],
} as const;
/** A filled form with its corners eased: the outline is the fill's own colour, joined round. */
const soft = (tone: string, width = 1.6) =>
  ({ fill: tone, stroke: tone, strokeWidth: width, strokeLinejoin: "round" }) as const;

/** A form in one tone with its right half in the deeper one. */
function Halved({ id, d, tones }: { id: string; d: string; tones: readonly [string, string] }) {
  return (
    <>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path d={d} fill={tones[0]} />
      <rect x="12" y="0" width="12" height="24" fill={tones[1]} clipPath={`url(#${id})`} />
    </>
  );
}

const FLAT: Record<string, ReactNode> = {
  "purpose.work": (
    <>
      <path
        d="M8.500 8V6.300a1.800 1.800 0 0 1 1.800-1.800h3.400a1.800 1.800 0 0 1 1.800 1.800V8"
        stroke={INK}
        strokeWidth="2"
        {...drawn}
      />
      <rect x="2.500" y="7.500" width="19" height="13.500" rx="3.200" fill={F.orange[0]} />
      <path
        d="M2.500 14h19v3.800a3.200 3.200 0 0 1-3.200 3.200H5.700a3.200 3.200 0 0 1-3.200-3.200z"
        fill={F.orange[1]}
      />
      <rect x="9.800" y="12.200" width="4.400" height="3.600" rx="1.300" fill={INK} />
    </>
  ),
  "purpose.study": (
    <>
      <rect x="3.500" y="2.500" width="14.500" height="19" rx="3" fill={F.teal[0]} />
      <path d="M3.500 5.500a3 3 0 0 1 3-3H8v19H6.500a3 3 0 0 1-3-3z" fill={F.teal[1]} />
      <path d="M11 7.200h4" stroke={INK} strokeWidth="2.200" {...drawn} />
      <g transform="rotate(20 19.200 13)">
        <rect x="17.600" y="4.500" width="3.400" height="13" rx="1.200" fill={F.yellow[0]} />
        <path d="M17.600 16.500h3.400l-1.700 4z" {...soft(INK, 1)} />
      </g>
    </>
  ),
  "purpose.travel": (
    <g transform="rotate(45 12 12)">
      <path d="M10.500 10.200 2.500 15v2l8-1.800zM13.500 10.200l8 4.800v2l-8-1.800z" {...soft(F.sky[1])} />
      <path
        d="M10.800 19.500 8 21.500v.8l2.800-.6zM13.200 19.500l2.800 2v.8l-2.800-.6z"
        {...soft(F.sky[1], 1.4)}
      />
      <rect x="9.800" y="1" width="4.400" height="22" rx="2.200" fill={F.sky[0]} />
      <circle cx="12" cy="5.200" r="1.100" fill={INK} />
    </g>
  ),
  "purpose.move": (
    <>
      <rect x="4.500" y="10" width="15" height="11.500" rx="2.200" fill={F.sand[0]} />
      <path d="M2.800 11.300 12 3.300l9.200 8z" {...soft(F.coral[0], 2.4)} />
      <path d="M9.800 21.500V17a2.200 2.200 0 0 1 4.400 0v4.500z" fill={INK} />
    </>
  ),
  "purpose.people": (
    <>
      <rect x="9" y="2.500" width="13" height="9.500" rx="3" fill={F.green[0]} />
      <path d="M18.500 11v3.500L15 11.500z" {...soft(F.green[0], 1.2)} />
      <rect x="2" y="9" width="14" height="10" rx="3" fill={F.violet[0]} />
      <path d="M5.500 18v3.500L9.500 18.500z" {...soft(F.violet[0], 1.2)} />
      <circle cx="6" cy="14" r="1.150" fill="#fff" />
      <circle cx="9" cy="14" r="1.150" fill="#fff" />
      <circle cx="12" cy="14" r="1.150" fill="#fff" />
    </>
  ),
  "purpose.fun": <Halved id="flat-heart" d={HEART} tones={F.pink} />,
  "purpose.other": (
    <>
      <circle cx="12" cy="12" r="9.700" fill={F.grey[0]} />
      <circle cx="7.800" cy="12" r="1.500" fill={INK} />
      <circle cx="12" cy="12" r="1.500" fill={INK} />
      <circle cx="16.200" cy="12" r="1.500" fill={INK} />
    </>
  ),
};

export function QuestionIcon({
  question,
  option,
  className,
}: {
  question: string;
  option: string;
  className?: string;
}): ReactNode {
  const key = `${question}.${option}`;
  const icon = FLAT[key] ?? ICONS[key];
  if (!icon) return null;
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className}>
      {icon}
    </svg>
  );
}
