// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh match for a fixed stretch, steered by a simple
// autopilot (chase the ball, shoot when close to the far goal), so the frame is
// what a short game really looks like and the same seed always gives the same frame.
import { DT, FIELD, MATCH_TIME } from './config.js';
import { GOAL_EV, OVER_EV } from './world.js';
import { SCR_DONE, SCR_PLAY, SCR_TITLE } from './render.js';

const START_SPAN = 5;
const PLAY_SPAN = 25;
const GOAL_SPAN = 150;
const END_SPAN = 20000;

/**
 * Steer the blue player nearest the ball. With the ball, dribble upfield and
 * shoot when in range; without it, chase it. (Steering at the ball while
 * carrying it just runs the carrier into the nearest wall, so the two cases differ.)
 */
function autopilot(state) {
  const me = state.players[state.control];
  const goalX = FIELD.x + FIELD.w;
  const goalY = FIELD.y + FIELD.h / 2;
  if (state.ball.carrier === me) {
    const dx = goalX - me.x;
    const dy = goalY - me.y;
    const d = Math.hypot(dx, dy) || 1;
    const toGoal = Math.hypot(goalX - state.ball.x, goalY - state.ball.y);
    return { x: dx / d, y: dy / d, shoot: toGoal < 420, pass: false };
  }
  const dx = state.ball.x - me.x;
  const dy = state.ball.y - me.y;
  const d = Math.hypot(dx, dy) || 1;
  // A loose ball at our feet near the far goal: strike it first-time, the
  // way the red hunter does — rebounds are where close-range goals come from.
  const toGoal = Math.hypot(goalX - state.ball.x, goalY - state.ball.y);
  if (state.ball.carrier === null && d <= 39 && toGoal < 340) {
    return { x: 0, y: 0, shoot: true, pass: false };
  }
  return { x: dx / d, y: dy / d, shoot: false, pass: false };
}

/** Run the match forward `seconds` at the fixed tick with the autopilot steering. */
function playForward(game, seconds) {
  let events = 0;
  let ticks = Math.floor(seconds / DT);
  while (ticks > 0 && game.state.phase !== 'done') {
    events |= game.advance(DT, autopilot(game.state));
    ticks -= 1;
  }
  return events;
}

/**
 * Set `game` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it and the best margin to show.
 */
export function stageShot(name, game) {
  game.reset();
  if (name === 'play') {
    playForward(game, PLAY_SPAN);
    return { screen: SCR_PLAY, best: 0 };
  }
  if (name === 'goal') {
    // Play until somebody scores (the match then sits in its celebration with
    // the goal banner up), or give up after the limit and show live play.
    let ticks = Math.floor(GOAL_SPAN / DT);
    while (ticks > 0) {
      const events = game.advance(DT, autopilot(game.state));
      if (events & GOAL_EV) break;
      if (game.state.phase === 'done') break;
      ticks -= 1;
    }
    return { screen: SCR_PLAY, best: 0 };
  }
  if (name === 'end') {
    let ticks = END_SPAN;
    while (ticks > 0) {
      const events = game.advance(DT, autopilot(game.state));
      if (events & OVER_EV) break;
      ticks -= 1;
    }
    const margin = Math.max(0, game.state.tally.blue - game.state.tally.red);
    return { screen: SCR_DONE, best: margin };
  }
  playForward(game, START_SPAN);
  // The title is a fresh match: the backdrop may have scored or run the clock,
  // so put the scoreboard back to a 2:00 kick-off.
  game.state.tally.blue = 0;
  game.state.tally.red = 0;
  game.state.clock = MATCH_TIME;
  game.state.phase = 'play';
  game.state.scorer = null;
  return { screen: SCR_TITLE, best: 0 };
}
