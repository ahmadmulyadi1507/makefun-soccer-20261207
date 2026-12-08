// The match rules and state, with no drawing and no browser in it. Two teams
// of five share one ball, a clock and two goals; advance() moves one fixed
// tick and reports what happened as bit flags, so the caller can react without
// the match knowing about screens or sound. Nothing here allocates after
// createGame returns: every working value lives in the state it builds.
import { ATHLETE, BALL, DT, FIELD, GOAL_DEPTH, GOAL_MOUTH, GOAL_PAUSE, LINEUP, MATCH_TIME } from './config.js';

export const GOAL_EV = 1;
export const OVER_EV = 2;
export const KICK_EV = 4;
export const SAVE_EV = 8;

const CENTRE_X = FIELD.x + FIELD.w / 2;
const CENTRE_Y = FIELD.y + FIELD.h / 2;
const MOUTH_LO = CENTRE_Y - GOAL_MOUTH / 2;
const MOUTH_HI = CENTRE_Y + GOAL_MOUTH / 2;

function gap(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The x of a side's own goal line: blue defends the left, red the right. */
function ownLine(side) {
  return side === 'blue' ? FIELD.x : FIELD.x + FIELD.w;
}

export function createGame(rng) {
  const players = [];
  for (const side of ['blue', 'red']) {
    for (let num = 0; num < 5; num += 1) {
      players.push({
        side, num, role: LINEUP[num].role,
        x: 0, y: 0, vx: 0, vy: 0, hx: 0, hy: 0,
        cool: 0, wobble: 0,
        // Facing: where the player last ran (or toward the far goal).
        fx: side === 'blue' ? 1 : -1, fy: 0,
      });
    }
  }
  // ball.carrier is the player dribbling it, or null while it rolls free.
  // Whoever meets a slow ball traps it; only a tackle (gated by a cooldown)
  // takes it off them. A hard shot stays loose and deflects off everyone.
  const ball = { x: CENTRE_X, y: CENTRE_Y, vx: 0, vy: 0, carrier: null, lastTouch: 'blue' };
  const state = {
    players, ball,
    tally: { blue: 0, red: 0 },
    clock: MATCH_TIME,
    phase: 'play', // 'play' | 'goal' | 'done'
    goalClock: 0,
    scorer: null,
    control: 4, // index into players[] of the blue outfielder you steer
    kickoffSide: 'blue',
    elapsed: 0,
  };

  function lineupSpot(player) {
    const spot = LINEUP[player.num];
    const fromOwn = player.side === 'blue' ? spot.fx : 1 - spot.fx;
    return { x: FIELD.x + fromOwn * FIELD.w, y: FIELD.y + spot.fy * FIELD.h };
  }

  function setKickoff(side) {
    for (const player of players) {
      const spot = lineupSpot(player);
      player.hx = spot.x;
      player.hy = spot.y;
      player.x = spot.x;
      player.y = spot.y;
      player.vx = 0;
      player.vy = 0;
      player.cool = 0;
      player.wobble = 0;
    }
    // The kick-off side's forward starts on the ball, close enough to trap it
    // on the first tick (the other side's midfielder is just as close).
    const taker = players.find((p) => p.side === side && p.role === 'FW');
    taker.x = CENTRE_X + (side === 'blue' ? -BALL.r - ATHLETE.r + 5 : BALL.r + ATHLETE.r - 5);
    taker.y = CENTRE_Y;
    ball.x = CENTRE_X;
    ball.y = CENTRE_Y;
    ball.vx = 0;
    ball.vy = 0;
    ball.lastTouch = side;
    ball.carrier = null;
    state.kickoffSide = side;
  }

  function reset() {
    state.tally.blue = 0;
    state.tally.red = 0;
    state.clock = MATCH_TIME;
    state.phase = 'play';
    state.goalClock = 0;
    state.scorer = null;
    state.elapsed = 0;
    setKickoff('blue');
    handOverControl();
  }

  function closestOutfield(side) {
    let best = null;
    let bestGap = Infinity;
    for (const player of players) {
      if (player.side !== side || player.role === 'GK') continue;
      const d = gap(player.x, player.y, ball.x, ball.y);
      if (d < bestGap) {
        bestGap = d;
        best = player;
      }
    }
    return best;
  }

  function handOverControl() {
    const near = closestOutfield('blue');
    if (near !== null) state.control = players.indexOf(near);
  }

  function stayOnPitch(player) {
    player.x = Math.min(FIELD.x + FIELD.w - ATHLETE.r, Math.max(FIELD.x + ATHLETE.r, player.x));
    player.y = Math.min(FIELD.y + FIELD.h - ATHLETE.r, Math.max(FIELD.y + ATHLETE.r, player.y));
  }

  // Run at `speed` toward (tx, ty); returns the distance left when done.
  function steer(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      player.vx = 0;
      player.vy = 0;
      return d;
    }
    player.vx = (dx / d) * speed;
    player.vy = (dy / d) * speed;
    player.fx = dx / d;
    player.fy = dy / d;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    stayOnPitch(player);
    return d;
  }

  function strike(player, tx, ty, power) {
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    ball.carrier = null;
    ball.vx = (dx / d) * power;
    ball.vy = (dy / d) * power;
    ball.lastTouch = player.side;
    player.cool = BALL.cool;
    return KICK_EV;
  }

  function shootOnGoal(player, targetSide) {
    const gx = ownLine(targetSide);
    const aimY = CENTRE_Y + (rng() - 0.5) * GOAL_MOUTH * 0.45;
    return strike(player, gx, aimY, BALL.shot);
  }

  /** A keeper with the ball clears it upfield instead of dribbling out. */
  function clearUpfield(player) {
    const upfield = player.side === 'blue' ? CENTRE_X + 220 : CENTRE_X - 220;
    return strike(player, upfield, CENTRE_Y, 460);
  }

  function feedPass(player) {
    let best = null;
    let bestScore = -Infinity;
    const fwd = player.side === 'blue' ? 1 : -1;
    for (const mate of players) {
      if (mate.side !== player.side || mate === player) continue;
      const dx = (mate.x - ball.x) * fwd;
      const dy = mate.y - ball.y;
      const d = Math.hypot(dx, dy);
      if (d > 520 || d < 40) continue;
      const score = dx * 2 - Math.abs(dy) - d * 0.2;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (best === null) return 0;
    return strike(player, best.x + best.vx * 0.25, best.y + best.vy * 0.25, BALL.pass);
  }

  function inRange(player) {
    return player.cool <= 0 && gap(player.x, player.y, ball.x, ball.y) <= BALL.reach + BALL.r;
  }

  // --- the red side's brain -------------------------------------------------
  //
  // Each red player gets a job every tick: chase the ball, carry it upfield,
  // guard the line (keepers), or hold a shifted formation spot. The job is a
  // target point plus a speed; shooting and clearing are the only direct acts.

  function redJob(player) {
    const line = ownLine('red');
    const farLine = ownLine('blue');
    if (player.role === 'GK') {
      if (ball.carrier === player && player.cool <= 0) return { act: 'clear' };
      // Hold the middle of the goal while the ball is far away; only shuffle
      // across to track it once it comes close. A keeper glued to the ball's
      // height leaves no corner open, so the middle is the honest guard spot.
      const far = gap(ball.x, ball.y, line, CENTRE_Y) > 300;
      const gy = far ? CENTRE_Y : Math.min(MOUTH_HI - 10, Math.max(MOUTH_LO + 10, ball.y));
      const near = gap(player.x, player.y, ball.x, ball.y);
      return {
        act: 'run', tx: line - 26, ty: gy,
        speed: near < 90 ? ATHLETE.keeperPace * 1.35 : ATHLETE.keeperPace,
      };
    }
    const hunter = closestOutfield('red');
    const toBall = gap(player.x, player.y, ball.x, ball.y);
    const toGoal = gap(ball.x, ball.y, farLine, CENTRE_Y);
    if (player === hunter) {
      if (ball.carrier === player) {
        // Dribbling it: shoot when in range, else carry it upfield.
        if (toGoal < 340 && player.cool <= 0) return { act: 'shoot' };
        return {
          act: 'run', tx: farLine, ty: CENTRE_Y + (rng() - 0.5) * 120,
          speed: ATHLETE.pace * 0.92,
        };
      }
      // Close to a loose ball: strike it when in range of the far goal,
      // or run into it to trap it.
      if (toBall <= BALL.reach + BALL.r && player.cool <= 0 && toGoal < 340) {
        return { act: 'shoot' };
      }
      return { act: 'run', tx: ball.x, ty: ball.y, speed: ATHLETE.pace * 0.95 };
    }
    const spot = lineupSpot(player);
    return {
      act: 'run',
      tx: spot.x + (ball.x - CENTRE_X) * 0.3,
      ty: spot.y + (ball.y - CENTRE_Y) * 0.25,
      speed: ATHLETE.pace * 0.8,
    };
  }

  function runRed(player, dt) {
    const job = redJob(player);
    if (job.act === 'clear') return clearUpfield(player);
    if (job.act === 'shoot') return shootOnGoal(player, 'blue');
    if (job.act === 'run') steer(player, job.tx, job.ty, job.speed, dt);
    return 0;
  }

  // --- the blue side's supporting cast ---------------------------------------
  //
  // Everyone but the player you steer holds shape; a teammate who ends up
  // with the ball shoots when close or passes it on.

  function runBlueMate(player, dt) {
    if (player.role === 'GK') {
      if (ball.carrier === player && player.cool <= 0) {
        clearUpfield(player);
        return;
      }
      // Hold the middle of the goal while the ball is far away; only shuffle
      // across to track it once it comes close.
      const line = ownLine('blue');
      const far = gap(ball.x, ball.y, line, CENTRE_Y) > 300;
      const gy = far ? CENTRE_Y : Math.min(MOUTH_HI - 10, Math.max(MOUTH_LO + 10, ball.y));
      steer(player, line + 26, gy, ATHLETE.keeperPace, dt);
      return;
    }
    if (ball.carrier === player && player.cool <= 0) {
      const toGoal = gap(ball.x, ball.y, ownLine('red'), CENTRE_Y);
      if (toGoal < 340) shootOnGoal(player, 'red');
      else feedPass(player);
      return;
    }
    const spot = lineupSpot(player);
    steer(
      player,
      spot.x + (ball.x - CENTRE_X) * 0.3,
      spot.y + (ball.y - CENTRE_Y) * 0.25,
      ATHLETE.pace * 0.8, dt,
    );
  }

  // --- the ball ---------------------------------------------------------------

  function meetBall(player) {
    const dx = ball.x - player.x;
    const dy = ball.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    const touch = ATHLETE.r + BALL.r;
    if (d >= touch) return 0;
    const nx = dx / d;
    const ny = dy / d;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 380) {
      // A hard shot deflects off the player and comes loose; a keeper's block is a save.
      ball.carrier = null;
      ball.x = player.x + nx * touch;
      ball.y = player.y + ny * touch;
      const along = ball.vx * nx + ball.vy * ny;
      if (along < 0) {
        ball.vx -= 2 * along * nx;
        ball.vy -= 2 * along * ny;
        ball.vx *= 0.55;
        ball.vy *= 0.55;
      }
      player.wobble = ATHLETE.wobble;
      return player.role === 'GK' ? SAVE_EV : 0;
    }
    if (ball.carrier === null) {
      // A loose ball is trapped: this player now dribbles it.
      ball.carrier = player;
      ball.lastTouch = player.side;
      return 0;
    }
    if (ball.carrier === player) return 0;
    // Someone else has it: a tackle, gated by the cooldown, wins it.
    if (player.cool <= 0 && player.wobble <= 0) {
      const old = ball.carrier;
      old.wobble = ATHLETE.wobble;
      ball.carrier = player;
      ball.lastTouch = player.side;
      player.cool = 0.6;
      return 0;
    }
    // Tackle not ready: just push the ball out so the two never overlap.
    ball.x = player.x + nx * touch;
    ball.y = player.y + ny * touch;
    return 0;
  }

  /** A dribbled ball rides a step ahead of its carrier's boots. */
  function carryBall() {
    const holder = ball.carrier;
    if (holder === null) return;
    const ahead = ATHLETE.r + BALL.r - 2;
    ball.x = holder.x + holder.fx * ahead;
    ball.y = holder.y + holder.fy * ahead;
    ball.x = Math.min(FIELD.x + FIELD.w - BALL.r, Math.max(FIELD.x + BALL.r, ball.x));
    ball.y = Math.min(FIELD.y + FIELD.h - BALL.r, Math.max(FIELD.y + BALL.r, ball.y));
    ball.vx = holder.vx;
    ball.vy = holder.vy;
  }

  // Roll the free ball one tick. Goals are found by the line the ball crossed
  // since the last tick (so a fast shot cannot tunnel through the line); the
  // walls bounce everything else.
  function rollBall(dt) {
    const prevX = ball.x;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const decay = Math.exp(-BALL.drag * dt);
    ball.vx *= decay;
    ball.vy *= decay;
    if (ball.y < FIELD.y + BALL.r) {
      ball.y = FIELD.y + BALL.r;
      ball.vy = Math.abs(ball.vy) * 0.6;
    } else if (ball.y > FIELD.y + FIELD.h - BALL.r) {
      ball.y = FIELD.y + FIELD.h - BALL.r;
      ball.vy = -Math.abs(ball.vy) * 0.6;
    }
    const inMouth = ball.y > MOUTH_LO && ball.y < MOUTH_HI;
    if (inMouth && prevX > FIELD.x && ball.x - BALL.r <= FIELD.x) return 'red';
    if (inMouth && prevX < FIELD.x + FIELD.w && ball.x + BALL.r >= FIELD.x + FIELD.w) return 'blue';
    if (ball.x < FIELD.x + BALL.r) {
      ball.x = FIELD.x + BALL.r;
      ball.vx = Math.abs(ball.vx) * 0.6;
    } else if (ball.x > FIELD.x + FIELD.w - BALL.r) {
      ball.x = FIELD.x + FIELD.w - BALL.r;
      ball.vx = -Math.abs(ball.vx) * 0.6;
    }
    return null;
  }

  function awardGoal(scorer) {
    state.tally[scorer] += 1;
    state.scorer = scorer;
    state.phase = 'goal';
    state.goalClock = GOAL_PAUSE;
  }

  /**
   * One fixed tick. `pad` steers the blue player nearest the ball:
   * { x, y } a unit direction (0, 0 to stand), shoot and pass as booleans.
   * During a celebration the players stand still; the clock only runs in play.
   */
  function advance(dt, pad) {
    let events = 0;
    state.elapsed += dt;

    if (state.phase === 'goal') {
      state.goalClock -= dt;
      if (state.goalClock <= 0) {
        setKickoff(state.scorer === 'blue' ? 'red' : 'blue');
        state.phase = 'play';
        state.scorer = null;
        handOverControl();
      }
      return events;
    }
    if (state.phase === 'done') return events;

    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'done';
      return OVER_EV;
    }

    for (const player of players) {
      if (player.cool > 0) player.cool -= dt;
      if (player.wobble > 0) player.wobble -= dt;
    }

    handOverControl();
    const controlled = players[state.control];

    // The player you steer.
    if (controlled.wobble <= 0) {
      const len = Math.hypot(pad.x, pad.y);
      if (len > 0.01) {
        controlled.vx = (pad.x / len) * ATHLETE.pace;
        controlled.vy = (pad.y / len) * ATHLETE.pace;
        controlled.fx = pad.x / len;
        controlled.fy = pad.y / len;
      } else {
        controlled.vx = 0;
        controlled.vy = 0;
      }
      controlled.x += controlled.vx * dt;
      controlled.y += controlled.vy * dt;
      stayOnPitch(controlled);
      if (pad.shoot && inRange(controlled)) events |= shootOnGoal(controlled, 'red');
      else if (pad.pass && inRange(controlled)) events |= feedPass(controlled);
    }

    // Everyone else thinks for themselves.
    for (const player of players) {
      if (player === controlled || player.wobble > 0) continue;
      if (player.side === 'red') events |= runRed(player, dt);
      else runBlueMate(player, dt);
    }

    // The ball meets every player; a dribbled ball rides with its carrier,
    // a loose ball rolls, bounces and can cross a goal line.
    for (const player of players) events |= meetBall(player);
    if (ball.carrier !== null) {
      carryBall();
    } else {
      const scorer = rollBall(dt);
      if (scorer !== null) {
        awardGoal(scorer);
        events |= GOAL_EV;
      }
    }
    return events;
  }

  reset();
  return { state, reset, advance };
}
