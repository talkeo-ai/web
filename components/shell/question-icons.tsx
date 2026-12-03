/**
 * The icons at the left of each option in the onboarding questions, so an
 * option is understood before it is read.
 *
 * One family: flat filled shapes on a 24 box, shown at 22 to 24 px, one
 * object per icon, soft corners, a main tone plus a lighter or darker second
 * tone and white details. Eight hues, each a [main, light, dark] triple that
 * reads on white and on near-black. Options that sit next to each other in a
 * question never share a hue. To add one: pick a hue its neighbours do not
 * use, draw it with the same weight, and add its `question.option` key.
 */

import type { ReactNode } from "react";

const BLUE = ["#22a6d6", "#8fd6ef", "#1681ab"] as const;
const ORANGE = ["#f58a3c", "#ffc48f", "#d2691f"] as const;
const GREEN = ["#3cb878", "#8fe0b6", "#24955b"] as const;
const VIOLET = ["#8b6cf0", "#c4b5fb", "#6a4bd1"] as const;
const PINK = ["#ef5b78", "#fbb0be", "#cf3a58"] as const;
const YELLOW = ["#f5b921", "#ffe08a", "#d79800"] as const;
const TEAL = ["#1fb5a8", "#8fe3da", "#128f85"] as const;
const SLATE = ["#7b8ba3", "#c3cddb", "#56657c"] as const;
const WHITE = "#fff";

const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

const BUBBLE =
  "M7.5 3.5h9a5 5 0 0 1 5 5v4a5 5 0 0 1-5 5H12l-4.5 3.8v-3.8a5 5 0 0 1-5-5v-4a5 5 0 0 1 5-5z";

function person(x: number, y: number, size: number, head: string, body: string) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <circle cy="-5.6" r="3.7" fill={head} />
      <path
        d="M-6.6 6.2C-6.6 2.3-3.8 0 0 0s6.6 2.3 6.6 6.2a.8.8 0 0 1-.8.8H-5.8a.8.8 0 0 1-.8-.8z"
        fill={body}
      />
    </g>
  );
}

function lettered(hue: readonly string[], letters: string, flipped = false) {
  return (
    <>
      <path d={BUBBLE} fill={hue[0]} transform={flipped ? "matrix(-1 0 0 1 24 0)" : undefined} />
      <text
        x="12"
        y="13.5"
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="800"
        fontFamily="ui-rounded, system-ui, sans-serif"
        fill={WHITE}
      >
        {letters}
      </text>
    </>
  );
}

const briefcase = (
  <>
    <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" stroke={ORANGE[2]} strokeWidth="2" {...line} />
    <rect x="2.5" y="7" width="19" height="13.5" rx="3.5" fill={ORANGE[0]} />
    <path d="M2.5 10.5a3.5 3.5 0 0 1 3.5-3.5h12a3.5 3.5 0 0 1 3.5 3.5V13h-19z" fill={ORANGE[2]} />
    <rect x="10" y="11.2" width="4" height="3.8" rx="1.2" fill={WHITE} />
  </>
);

const plane = (
  <g transform="rotate(45 12 12)">
    <path d="M10.3 9.5 1.5 14.5v2.3l8.8-2.3zM13.7 9.5l8.8 5v2.3l-8.8-2.3zM10.5 18.5 7.5 20.8v1.7l3.5-1zM13.5 18.5l3 2.3v1.7l-3.5-1z" fill={BLUE[0]} stroke={BLUE[0]} strokeWidth="1" strokeLinejoin="round" />
    <path d="M12 1c1.2 0 2 1.5 2 3.5v14.5c0 1.3-.8 2.5-2 3.5-1.2-1-2-2.2-2-3.5V4.5c0-2 .8-3.5 2-3.5z" fill={BLUE[2]} />
  </g>
);

const talk = (
  <>
    <path d={BUBBLE} fill={TEAL[2]} transform="matrix(-.72 0 0 .72 23.8 6.2)" />
    <path d={BUBBLE} fill={TEAL[0]} transform="matrix(.8 0 0 .8 0 -.6)" />
    <circle cx="6.4" cy="7.8" r="1.1" fill={WHITE} />
    <circle cx="9.6" cy="7.8" r="1.1" fill={WHITE} />
    <circle cx="12.8" cy="7.8" r="1.1" fill={WHITE} />
  </>
);

const pencil = (
  <g transform="rotate(45 12 12)">
    <rect x="9.2" y="1" width="5.6" height="5" rx="1.6" fill={PINK[0]} />
    <path d="M9.2 5h5.6v11.5H9.2z" fill={YELLOW[0]} />
    <path d="M12.7 5h2.1v11.5h-2.1z" fill={YELLOW[2]} />
    <path d="M9.2 4.6h5.6v1.8H9.2z" fill={SLATE[1]} />
    <path d="M9.2 16.5h5.6L12 23z" fill={YELLOW[1]} />
    <path d="M10.9 20.5h2.2L12 23z" fill={SLATE[2]} />
  </g>
);

const board = (
  <>
    <path d="M7.5 17 6 21.5M16.5 17l1.5 4.5" stroke={GREEN[2]} strokeWidth="1.9" {...line} />
    <rect x="2.5" y="3" width="19" height="13.5" rx="3" fill={GREEN[0]} />
    <path d="M6.5 8h5.5M6.5 11.5h8.5" stroke={WHITE} strokeWidth="1.7" {...line} />
    <rect x="1.5" y="15.2" width="21" height="2.6" rx="1.3" fill={GREEN[2]} />
    <rect x="14.5" y="14.2" width="4" height="1.8" rx=".9" fill={WHITE} />
  </>
);

const screen = (
  <>
    <path d="M12 17v3.5M8 21h8" stroke={PINK[2]} strokeWidth="2" {...line} />
    <rect x="2.5" y="3.5" width="19" height="14" rx="3.5" fill={PINK[0]} />
    <path d="M10.2 7.8v5.4l4.8-2.7z" fill={WHITE} stroke={WHITE} strokeWidth="1.4" strokeLinejoin="round" />
  </>
);

const gamepad = (
  <>
    <path d="M7.5 6.5h9a5.5 5.5 0 0 1 5.5 5.5v3.3a3.2 3.2 0 0 1-5.7 2L15 15.7H9l-1.3 1.6a3.2 3.2 0 0 1-5.7-2V12a5.5 5.5 0 0 1 5.5-5.5z" fill={VIOLET[0]} />
    <path d="M7.8 9.2v4M5.8 11.2h4" stroke={WHITE} strokeWidth="1.7" {...line} />
    <circle cx="15.2" cy="12.4" r="1.2" fill={VIOLET[1]} />
    <circle cx="18" cy="10" r="1.2" fill={WHITE} />
  </>
);

const friends = (
  <>
    {person(16.2, 14.3, 0.82, BLUE[2], BLUE[2])}
    {person(8.7, 14.2, 1, BLUE[0], BLUE[0])}
  </>
);

const ICONS: Record<string, ReactNode> = {
  "purpose.work": briefcase,
  "purpose.study": (
    <>
      <path d="M6 11.5v4.7c0 1.7 2.7 3.1 6 3.1s6-1.4 6-3.1v-4.7z" fill={VIOLET[2]} />
      <path d="M12 4.5 2.5 9.5 12 14.5l9.5-5z" fill={VIOLET[0]} stroke={VIOLET[0]} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M21.2 9.8v4.7" stroke={YELLOW[0]} strokeWidth="1.6" {...line} />
      <circle cx="21.2" cy="15.8" r="1.5" fill={YELLOW[0]} />
    </>
  ),
  "purpose.travel": plane,
  "purpose.move": (
    <>
      <rect x="4.5" y="9.5" width="15" height="11.5" rx="2.5" fill={GREEN[0]} />
      <path d="M12 4 3.5 11.2h17z" fill={GREEN[2]} stroke={GREEN[2]} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M10 21v-4.5a2 2 0 0 1 4 0V21z" fill={WHITE} />
    </>
  ),
  "purpose.people": talk,
  "purpose.fun": (
    <>
      <path d="M12 20.8S2.8 15.3 2.8 8.8C2.8 6 5 3.8 7.6 3.8c1.8 0 3.4 1 4.4 2.5 1-1.5 2.6-2.5 4.4-2.5 2.6 0 4.8 2.2 4.8 5 0 6.5-9.2 12-9.2 12z" fill={PINK[0]} />
      <path d="M7.5 6.6c-1.2.2-2.1 1.2-2.1 2.6" stroke={PINK[1]} strokeWidth="1.7" {...line} />
    </>
  ),
  "purpose.other": (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="7" fill={SLATE[0]} />
      <circle cx="7.8" cy="12" r="1.6" fill={WHITE} />
      <circle cx="12" cy="12" r="1.6" fill={WHITE} />
      <circle cx="16.2" cy="12" r="1.6" fill={WHITE} />
    </>
  ),

  "where.meetings": (
    <>
      <path d="M15.5 11 21 7.5v9L15.5 13z" fill={TEAL[2]} stroke={TEAL[2]} strokeWidth="2" strokeLinejoin="round" />
      <rect x="2" y="5.5" width="14.5" height="13" rx="3.5" fill={TEAL[0]} />
      {person(9.2, 13.3, 0.6, WHITE, WHITE)}
    </>
  ),
  "where.interviews": (
    <>
      <rect x="4" y="3.5" width="16" height="18" rx="3.5" fill={VIOLET[0]} />
      <rect x="8.5" y="2" width="7" height="4" rx="2" fill={VIOLET[2]} />
      {person(12, 14.2, 0.68, WHITE, WHITE)}
    </>
  ),
  "where.writing": (
    <>
      <rect x="3" y="2.5" width="14.5" height="19" rx="3" fill={YELLOW[0]} />
      <path d="M6.5 7.5h7.5M6.5 11h7.5M6.5 14.5h3.5" stroke={WHITE} strokeWidth="1.7" {...line} />
      <g transform="rotate(40 16.5 15.5)">
        <rect x="14.5" y="7.5" width="4.2" height="10" rx="1.2" fill={ORANGE[2]} />
        <path d="M14.5 17.2h4.2l-2.1 4.3z" fill={ORANGE[1]} />
      </g>
    </>
  ),
  "where.presenting": (
    <>
      <path d="M12 16v3M12 18.5l-3.5 3M12 18.5l3.5 3" stroke={GREEN[2]} strokeWidth="1.9" {...line} />
      <rect x="2.5" y="4" width="19" height="12.5" rx="2.5" fill={GREEN[0]} />
      <rect x="1.5" y="2.8" width="21" height="2.8" rx="1.4" fill={GREEN[2]} />
      <rect x="6.8" y="10.5" width="2.4" height="3.5" rx=".8" fill={WHITE} />
      <rect x="10.8" y="8.8" width="2.4" height="5.2" rx=".8" fill={WHITE} />
      <rect x="14.8" y="7.2" width="2.4" height="6.8" rx=".8" fill={WHITE} />
    </>
  ),
  "where.clients": (
    <>
      {person(9, 14.2, 1, PINK[0], PINK[0])}
      <path d={BUBBLE} fill={PINK[2]} transform="matrix(-.46 0 0 .46 23.8 .6)" />
    </>
  ),
  "where.reading": (
    <>
      <path d="M12 6.3C9.8 4.8 6.8 4.3 3.5 4.7a1.1 1.1 0 0 0-1 1.1v11.4a1.1 1.1 0 0 0 1.2 1.1c3.1-.4 6.1 0 8.3 1.7z" fill={BLUE[0]} />
      <path d="M12 6.3c2.2-1.5 5.2-2 8.5-1.6a1.1 1.1 0 0 1 1 1.1v11.4a1.1 1.1 0 0 1-1.2 1.1c-3.1-.4-6.1 0-8.3 1.7z" fill={BLUE[2]} />
      <path d="M5.5 8.7c1.4-.1 2.8.1 3.9.6M5.5 12.2c1.4-.1 2.8.1 3.9.6M18.5 8.7c-1.4-.1-2.8.1-3.9.6M18.5 12.2c-1.4-.1-2.8.1-3.9.6" stroke={WHITE} strokeWidth="1.4" {...line} />
    </>
  ),
  "where.classes": board,
  "where.exam": (
    <>
      <rect x="4" y="2.5" width="16" height="19" rx="3" fill={PINK[0]} />
      <path d="M8 7h8M8 10.5h4.5" stroke={PINK[1]} strokeWidth="1.7" {...line} />
      <path d="M8.3 15.8l2.5 2.4 4.9-5" stroke={WHITE} strokeWidth="2.2" {...line} />
    </>
  ),
  "where.exchange": (
    <>
      <circle cx="12" cy="12" r="9.5" fill={TEAL[0]} />
      <path d="M6.3 6.2c1.7-.9 4.1-.7 5.1.6.8 1.1.1 2.3-1.1 2.7-1.3.4-1.5 1.6-2.6 2-1.3.5-3-.2-3.8-1.3.3-1.6 1.2-3 2.4-4zM13.6 12.3c1.5-.6 3.5-.2 4.5 1 .9 1.1.6 2.7-.3 3.7-.9.9-1.7 2.3-3 2.3-1.2 0-1.4-1.4-1.7-2.5-.3-1.3-.9-3.8.5-4.5z" fill={TEAL[1]} />
      <path d="M15.5 5.5c1 .3 2 1 2.6 1.9" stroke={TEAL[1]} strokeWidth="1.7" {...line} />
    </>
  ),
  "where.airport": (
    <>
      <path d="M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7" stroke={BLUE[2]} strokeWidth="2" {...line} />
      <circle cx="8" cy="20.7" r="1.5" fill={BLUE[2]} />
      <circle cx="16" cy="20.7" r="1.5" fill={BLUE[2]} />
      <rect x="4.5" y="6.5" width="15" height="13.5" rx="3.5" fill={BLUE[0]} />
      <path d="M9 10v6.5M12 10v6.5M15 10v6.5" stroke={BLUE[1]} strokeWidth="1.6" {...line} />
    </>
  ),
  "where.food": (
    <>
      <path d="M4.5 3v4.5a3 3 0 0 0 6 0V3M7.5 3v18" stroke={ORANGE[0]} strokeWidth="2.2" {...line} />
      <path d="M15.5 13.5V3.2c0-.5.5-.8.9-.5 2.1 1.5 3.3 4.2 3.3 7.6 0 1.8-1 3.2-2.3 3.2z" fill={ORANGE[2]} />
      <path d="M16.6 12v9" stroke={ORANGE[2]} strokeWidth="2.2" {...line} />
    </>
  ),
  "where.directions": (
    <>
      <path d="M12 22.2S4.3 15.6 4.3 9.7a7.7 7.7 0 0 1 15.4 0c0 5.9-7.7 12.5-7.7 12.5z" fill={PINK[0]} />
      <circle cx="12" cy="9.7" r="3" fill={WHITE} />
    </>
  ),
  "where.people": talk,
  "where.trouble": (
    <>
      <path d="M12 5 4 19h16z" fill={YELLOW[0]} stroke={YELLOW[0]} strokeWidth="3.6" strokeLinejoin="round" />
      <path d="M12 9.5v4.7" stroke={SLATE[2]} strokeWidth="2.2" {...line} />
      <circle cx="12" cy="17.3" r="1.3" fill={SLATE[2]} />
    </>
  ),
  "where.paperwork": (
    <>
      <path d="M6.5 2.5h7l6 6V19a2.5 2.5 0 0 1-2.5 2.5H6.5A2.5 2.5 0 0 1 4 19V5a2.5 2.5 0 0 1 2.5-2.5z" fill={VIOLET[0]} />
      <path d="M13.5 2.5V6A2.5 2.5 0 0 0 16 8.5h3.5z" fill={VIOLET[1]} />
      <path d="M7.5 12h6M7.5 15.3h3.5" stroke={WHITE} strokeWidth="1.7" {...line} />
      <circle cx="15.8" cy="16.5" r="2.3" fill={VIOLET[2]} />
    </>
  ),
  "where.job": briefcase,
  "where.daily": (
    <>
      <path d="M5.3 8h13.4a1 1 0 0 1 1 .9l1 10a2.2 2.2 0 0 1-2.2 2.4H5.5a2.2 2.2 0 0 1-2.2-2.4l1-10a1 1 0 0 1 1-.9z" fill={GREEN[0]} />
      <path d="M8.5 11V6.5a3.5 3.5 0 0 1 7 0V11" stroke={GREEN[2]} strokeWidth="1.9" {...line} />
      <circle cx="8.5" cy="11.3" r="1.2" fill={WHITE} />
      <circle cx="15.5" cy="11.3" r="1.2" fill={WHITE} />
    </>
  ),
  "where.friends": friends,
  "where.doctor": (
    <>
      <rect x="2.5" y="2.5" width="19" height="19" rx="6" fill={PINK[0]} />
      <path d="M12 7.5v9M7.5 12h9" stroke={WHITE} strokeWidth="3.4" {...line} />
    </>
  ),
  "where.family": (
    <>
      {person(8.7, 14.2, 1, ORANGE[0], ORANGE[0])}
      {person(17.3, 17.3, 0.6, ORANGE[2], ORANGE[2])}
      <path d="M18 8.8s-3.2-2-3.2-4.3a1.7 1.7 0 0 1 3.2-.8 1.7 1.7 0 0 1 3.2.8c0 2.3-3.2 4.3-3.2 4.3z" fill={PINK[0]} />
    </>
  ),
  "where.games": gamepad,
  "where.social": (
    <>
      <path d={BUBBLE} fill={PINK[0]} />
      <path d="M12 14.5s-4.2-2.5-4.2-5.4A2.3 2.3 0 0 1 12 7.8a2.3 2.3 0 0 1 4.2 1.3c0 2.9-4.2 5.4-4.2 5.4z" fill={WHITE} />
    </>
  ),
  "where.new": (
    <>
      {person(9, 14.2, 1, GREEN[0], GREEN[0])}
      <circle cx="18.2" cy="6.8" r="4.3" fill={GREEN[2]} />
      <path d="M18.2 4.7v4.2M16.1 6.8h4.2" stroke={WHITE} strokeWidth="1.7" {...line} />
    </>
  ),
  "where.shows": (
    <>
      <rect x="2.5" y="9.5" width="19" height="12" rx="3" fill={YELLOW[0]} />
      <g transform="rotate(-9 3 9)">
        <rect x="2.5" y="4.3" width="19" height="4.7" rx="1.6" fill={SLATE[0]} />
        <path d="M6.5 4.3h2.6L7.3 9H4.7zM11.5 4.3h2.6L12.3 9H9.7zM16.5 4.3h2.6L17.3 9h-2.6z" fill={WHITE} />
      </g>
      <path d="M10.3 13v5l4.4-2.5z" fill={WHITE} stroke={WHITE} strokeWidth="1.3" strokeLinejoin="round" />
    </>
  ),
  "where.music": (
    <>
      <path d="M8.3 17.5V6.5l10.2-2.3v11.3" stroke={PINK[2]} strokeWidth="2.2" {...line} />
      <path d="M8.3 6.5l10.2-2.3v3.3L8.3 9.8z" fill={PINK[2]} />
      <circle cx="6.3" cy="17.8" r="3.1" fill={PINK[0]} />
      <circle cx="16.5" cy="15.8" r="3.1" fill={PINK[0]} />
    </>
  ),
  "where.books": (
    <>
      <rect x="3" y="15.5" width="18" height="5.5" rx="1.8" fill={ORANGE[0]} />
      <rect x="5" y="9.5" width="15" height="5.5" rx="1.8" fill={ORANGE[2]} />
      <rect x="3.5" y="3.5" width="16" height="5.5" rx="1.8" fill={YELLOW[0]} />
      <path d="M6.5 18.2h5M8.5 12.2h4M7 6.2h5" stroke={WHITE} strokeWidth="1.6" {...line} />
    </>
  ),
  "where.videos": (
    <>
      <rect x="2.5" y="4.5" width="19" height="15" rx="5" fill={TEAL[0]} />
      <path d="M10.2 9v6l5.2-3z" fill={WHITE} stroke={WHITE} strokeWidth="1.5" strokeLinejoin="round" />
    </>
  ),
  "where.work": briefcase,
  "where.trips": plane,
  "where.media": screen,
  "where.unsure": (
    <>
      <circle cx="12" cy="12" r="9.5" fill={SLATE[0]} />
      <path d="M9.2 9.5a2.9 2.9 0 1 1 4.4 2.5c-.9.5-1.6 1.1-1.6 2.1v.3" stroke={WHITE} strokeWidth="2.1" {...line} />
      <circle cx="12" cy="17.4" r="1.3" fill={WHITE} />
    </>
  ),

  "hard.listening": (
    <>
      <path d="M9.5 2.5a7 7 0 0 0-7 7c0 2 .6 3.3 1.4 4.6.7 1.2 1 2.2 1.2 3.6.3 2.2 1.8 3.8 3.9 3.8 2.3 0 3.6-1.5 4.1-3.6.3-1.3 1-2.1 1.8-3.1a7.6 7.6 0 0 0 1.6-5.3 7 7 0 0 0-7-7z" fill={ORANGE[0]} />
      <path d="M6.5 9.5a3 3 0 1 1 5.3 1.9c-.8.9-1.6 1.6-1.8 2.9" stroke={ORANGE[2]} strokeWidth="1.9" {...line} />
      <path d="M19 6.5c1 1.8 1 4.2 0 6M21.7 4.8c1.5 2.9 1.5 6.5 0 9.4" stroke={ORANGE[2]} strokeWidth="1.8" {...line} />
    </>
  ),
  "hard.words": (
    <>
      <path d={BUBBLE} fill={VIOLET[0]} />
      <circle cx="8" cy="10.5" r="1.5" fill={WHITE} />
      <circle cx="12" cy="10.5" r="1.5" fill={WHITE} />
      <circle cx="16" cy="10.5" r="1.5" fill={WHITE} />
    </>
  ),
  "hard.speaking": (
    <>
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" stroke={BLUE[2]} strokeWidth="2" {...line} />
      <rect x="8.3" y="2.2" width="7.4" height="12" rx="3.7" fill={BLUE[0]} />
      <path d="M10.8 5.5v2.5" stroke={BLUE[1]} strokeWidth="1.5" {...line} />
    </>
  ),
  "hard.pronunciation": (
    <>
      <path d="M2 12c2.2-3.8 4.7-6 7-6 1.2 0 2 .8 3 .8s1.8-.8 3-.8c2.3 0 4.8 2.2 7 6-2.2 4.2-5.8 6.5-10 6.5S4.2 16.2 2 12z" fill={PINK[0]} />
      <path d="M5 12c2.2-1.2 4.4-1.8 7-1.8s4.8.6 7 1.8c-2 2.2-4.3 3.3-7 3.3S7 14.2 5 12z" fill={PINK[2]} />
      <path d="M8 11c1.3-.5 2.6-.8 4-.8s2.7.3 4 .8v.8a.8.8 0 0 1-.8.8H8.8a.8.8 0 0 1-.8-.8z" fill={WHITE} />
    </>
  ),
  "hard.grammar": (
    <>
      <path d="M5 7.5h3a2.6 2.6 0 1 1 4 0h3A2.5 2.5 0 0 1 17.5 10v3a2.6 2.6 0 1 1 0 4v2.5A2.5 2.5 0 0 1 15 22h-3a2.6 2.6 0 1 0-4 0H5a2.5 2.5 0 0 1-2.5-2.5V17a2.6 2.6 0 1 0 0-4v-3A2.5 2.5 0 0 1 5 7.5z" fill={GREEN[0]} />
      <path d="M6 11h4.5" stroke={GREEN[1]} strokeWidth="1.7" {...line} />
    </>
  ),
  "hard.writing": pencil,
  "hard.all": (
    <>
      <rect x="2.5" y="2.5" width="8.5" height="8.5" rx="2.8" fill={BLUE[0]} />
      <rect x="13" y="2.5" width="8.5" height="8.5" rx="2.8" fill={ORANGE[0]} />
      <rect x="2.5" y="13" width="8.5" height="8.5" rx="2.8" fill={GREEN[0]} />
      <rect x="13" y="13" width="8.5" height="8.5" rx="2.8" fill={VIOLET[0]} />
    </>
  ),

  "tried.apps": (
    <>
      <rect x="5.5" y="1.8" width="13" height="20.4" rx="3.8" fill={BLUE[0]} />
      <rect x="8" y="5" width="3.4" height="3.4" rx="1.1" fill={WHITE} />
      <rect x="12.6" y="5" width="3.4" height="3.4" rx="1.1" fill={BLUE[1]} />
      <rect x="8" y="9.6" width="3.4" height="3.4" rx="1.1" fill={BLUE[1]} />
      <rect x="12.6" y="9.6" width="3.4" height="3.4" rx="1.1" fill={WHITE} />
      <path d="M10.3 18.8h3.4" stroke={BLUE[2]} strokeWidth="1.6" {...line} />
    </>
  ),
  "tried.school": board,
  "tried.tutor": (
    <>
      {person(12, 15.2, 1, VIOLET[0], VIOLET[0])}
      <path d="M12 2.8 5.5 5.8l6.5 3 6.5-3z" fill={VIOLET[2]} stroke={VIOLET[2]} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M18.7 6v3.5" stroke={YELLOW[0]} strokeWidth="1.6" {...line} />
    </>
  ),
  "tried.media": screen,
  "tried.alone": person(12, 14.5, 1.12, ORANGE[0], ORANGE[2]),
  "tried.nothing": (
    <>
      <path d="M12 21v-8.5" stroke={GREEN[2]} strokeWidth="2.1" {...line} />
      <path d="M12 15.5c-4.8.4-8-2.2-8-7 4.8-.4 8 2.2 8 7z" fill={GREEN[0]} />
      <path d="M12 12c-.3-4.5 2.4-7.5 7.5-7.5.3 4.5-2.4 7.5-7.5 7.5z" fill={GREEN[2]} />
      <path d="M6.5 21h11" stroke={SLATE[0]} strokeWidth="2.1" {...line} />
    </>
  ),

  "explain.es": lettered(ORANGE, "ES"),
  "explain.en": lettered(BLUE, "EN", true),
  "explain.auto": (
    <>
      <path d="M10 2.5c.7 4.6 2.4 6.3 7 7-4.6.7-6.3 2.4-7 7-.7-4.6-2.4-6.3-7-7 4.6-.7 6.3-2.4 7-7z" fill={VIOLET[0]} stroke={VIOLET[0]} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M18 13.5c.4 2.3 1.2 3.1 3.5 3.5-2.3.4-3.1 1.2-3.5 3.5-.4-2.3-1.2-3.1-3.5-3.5 2.3-.4 3.1-1.2 3.5-3.5z" fill={YELLOW[0]} stroke={YELLOW[0]} strokeWidth="1" strokeLinejoin="round" />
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
  const icon = ICONS[`${question}.${option}`];
  if (!icon) return null;
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className}>
      {icon}
    </svg>
  );
}
