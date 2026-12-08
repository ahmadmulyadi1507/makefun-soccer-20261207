// Kampung Kickoff — every number that tunes the game lives here.
//
// The match is played on a fixed 1280 by 720 stage. The painter stretches that
// stage to fit the browser window, so nothing below cares about the screen.
// Top-down five-a-side football: you drive the blue player closest to the
// ball (marked with a white ring) against a red side run by the AI.

/** Logical stage size, in pixels. */
export const STAGE = { w: 1280, h: 720 };

/** Height of the scoreboard strip across the top of the stage. */
export const HUD_H = 64;

/** The pitch rectangle, in stage pixels. */
export const FIELD = { x: 48, y: 88, w: 1184, h: 612 };

/** Width of each goal mouth and how deep the net box is, in pixels. */
export const GOAL_MOUTH = 170;
export const GOAL_DEPTH = 30;

/** One simulation tick, in seconds: sixty ticks a second on any display. */
export const DT = 1 / 60;

/** A full match, in seconds of play. */
export const MATCH_TIME = 120;

/** How long the goal celebration holds the match before the next kick-off. */
export const GOAL_PAUSE = 1.8;

export const BALL = {
  /** Radius, in pixels. */
  r: 9,
  /** How fast the ball slows down: speed *= exp(-drag * dt). */
  drag: 0.55,
  /** Hardest a shot can leave a boot, in pixels per second. */
  shot: 650,
  /** How fast a pass travels. */
  pass: 470,
  /** How close a boot must be to strike the ball. */
  reach: 30,
  /** Seconds between two strikes by the same player. */
  cool: 0.35,
};

export const ATHLETE = {
  /** Radius, in pixels. */
  r: 16,
  /** Outfield running speed, in pixels per second. */
  pace: 262,
  /** The keeper moves a little slower along his line. */
  keeperPace: 232,
  /** Seconds a player is stuck after losing a tackle. */
  wobble: 0.45,
};

/**
 * Where each shirt lines up, as fractions of the pitch measured from the
 * team's own goal (0) to the far goal (1), and across the pitch (0 to 1).
 */
export const LINEUP = [
  { role: 'GK', fx: 0.03, fy: 0.5 },
  { role: 'DF', fx: 0.24, fy: 0.3 },
  { role: 'DF', fx: 0.24, fy: 0.7 },
  { role: 'MF', fx: 0.48, fy: 0.5 },
  { role: 'FW', fx: 0.68, fy: 0.5 },
];

export const SHIRT = {
  blue: { name: 'BIRU', main: '#2f7de1', edge: '#bcd8ff', keeper: '#f2c94c' },
  red: { name: 'MERAH', main: '#e14b4b', edge: '#ffc9c9', keeper: '#37c978' },
};

export const PAINT = {
  backdrop: '#0d1f14',
  stand: '#12291a',
  stripeA: '#3d9e4f',
  stripeB: '#359548',
  chalk: '#f4f8f4',
  board: '#101820',
  boardEdge: '#2a3644',
  text: '#f2f5f0',
  dim: '#aeb8ad',
  gold: '#f2c94c',
  card: '#16211b',
  ball: '#ffffff',
  shadow: 'rgba(0, 0, 0, 0.30)',
};

export const TYPEFACE = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (biggest winning margin) is kept between visits, this browser only. */
export const BEST_KEY = 'kampung-kickoff.best';

/** Sound on by default; M toggles it. */
export const SOUND_KEY = 'kampung-kickoff.sound';
