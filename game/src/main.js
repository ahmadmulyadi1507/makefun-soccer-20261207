// Boot and the one loop: the pad is read every frame, the match advances in
// fixed 1/60 s ticks (several in a slow frame, none in a fast one), and the
// view paints what is there. The game moves between four screens: title, play,
// paused and full time. A goal freezes play for a short celebration, then a
// kick-off.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, DT, SOUND_KEY } from './config.js';
import { createRandom } from './random.js';
import { createGame, GOAL_EV, KICK_EV, OVER_EV, SAVE_EV } from './world.js';
import { BTN_MUTE, BTN_PASS, BTN_PAUSE, BTN_SHOOT, BTN_START, createPad } from './input.js';
import { createView, SCR_DONE, SCR_PAUSE, SCR_PLAY, SCR_TITLE } from './render.js';
import { createSfx } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const query = new URLSearchParams(window.location.search);
const shot = query.get('shot');
const seedText = Number.parseInt(query.get('seed') ?? '', 10);
const seed = Number.isInteger(seedText) ? seedText : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = createGame(createRandom(seed));
const view = createView(canvas);
const sfx = createSfx(loadSound());

function loadBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function storeBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function loadSound() {
  try {
    return window.localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

function storeSound(on) {
  try {
    window.localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    // Storage can be off: the choice then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    view.paint(game.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const pad = createPad(canvas);
  let screen = SCR_TITLE;
  let best = loadBest();
  let debt = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function say(message) {
    status.textContent = message;
  }

  function kickOff() {
    game.reset();
    debt = 0;
    screen = SCR_PLAY;
    sfx.unlock();
    say('Kick-off! Kamu Biru. Cetak gol sebanyak-banyaknya dalam 2 menit.');
  }

  function fullTime() {
    screen = SCR_DONE;
    const margin = game.state.tally.blue - game.state.tally.red;
    if (margin > best) {
      best = margin;
      storeBest(best);
    }
    sfx.whistle(true);
    say(`Full time. Biru ${game.state.tally.blue}, Merah ${game.state.tally.red}.`);
  }

  function onButtons(buttons) {
    if (buttons & BTN_MUTE) {
      sfx.setEnabled(!sfx.isEnabled());
      storeSound(sfx.isEnabled());
      say(sfx.isEnabled() ? 'Suara hidup.' : 'Suara mati.');
    }
    if (buttons & BTN_START && (screen === SCR_TITLE || screen === SCR_DONE)) kickOff();
    else if (buttons & BTN_PAUSE && screen === SCR_PLAY) {
      screen = SCR_PAUSE;
      say('Jeda.');
    } else if (buttons & (BTN_PAUSE | BTN_START) && screen === SCR_PAUSE) {
      screen = SCR_PLAY;
      say('Lanjut.');
    }
  }

  function tick(buttons) {
    if (screen === SCR_TITLE) return;
    const dir = pad.steer();
    const events = game.advance(DT, {
      x: dir.x,
      y: dir.y,
      shoot: Boolean(buttons & BTN_SHOOT),
      pass: Boolean(buttons & BTN_PASS),
    });
    if (events & KICK_EV) sfx.kick();
    if (events & SAVE_EV) sfx.save();
    if (events & GOAL_EV) {
      sfx.goal();
      say(`Gol! Biru ${game.state.tally.blue}, Merah ${game.state.tally.red}.`);
    }
    if (events & OVER_EV) fullTime();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    debt += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // The presses are taken once per frame; a shoot or pass fires on the first
    // fixed tick only, so a press between frames is never lost or repeated.
    const buttons = pad.consume();
    onButtons(buttons);
    if (screen === SCR_PLAY) {
      let first = true;
      while (debt >= DT && screen === SCR_PLAY) {
        tick(first ? buttons : 0);
        first = false;
        debt -= DT;
      }
    } else {
      debt = 0;
    }
    view.paint(game.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCR_PLAY) {
      screen = SCR_PAUSE;
      say('Jeda.');
    }
  });

  say('Kampung Kickoff. Tekan Spasi atau klik untuk kick-off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
