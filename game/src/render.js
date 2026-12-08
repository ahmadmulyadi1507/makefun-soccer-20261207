// Drawing only: the match state and the current screen in, pixels out. The
// 1280 by 720 stage is fitted to the window and centred, the margin filled
// with the backdrop colour. Flat colours and canvas text for the scoreboard
// and the cards. Numbers are painted through a tiny cache, so a frame that
// changes nothing allocates nothing.
import { ATHLETE, BALL, FIELD, GOAL_DEPTH, GOAL_MOUTH, HUD_H, PAINT, SHIRT, STAGE, TYPEFACE } from './config.js';
import { createRandom } from './random.js';

export const SCR_TITLE = 'title';
export const SCR_PLAY = 'play';
export const SCR_PAUSE = 'paused';
export const SCR_DONE = 'over';

const CENTRE_X = FIELD.x + FIELD.w / 2;
const CENTRE_Y = FIELD.y + FIELD.h / 2;
const MOUTH_LO = CENTRE_Y - GOAL_MOUTH / 2;
const MOUTH_HI = CENTRE_Y + GOAL_MOUTH / 2;

// A label that rebuilds its text only when the value changes.
function cachedText(prefix) {
  let seen = null;
  let text = '';
  return (next) => {
    if (next !== seen) {
      seen = next;
      text = prefix + next;
    }
    return text;
  };
}

function clockString(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function createView(canvas) {
  const g = canvas.getContext('2d');
  const fit = { scale: 1, x: 0, y: 0 };
  const clockLabel = cachedText('');
  const blueLabel = cachedText('');
  const redLabel = cachedText('');

  // The crowd: fixed dots in the stands, so every frame (and every screenshot) agrees.
  const crowdSeed = createRandom(20261207);
  const crowd = Array.from({ length: 420 }, () => {
    const top = crowdSeed() < 0.5;
    return {
      x: 20 + crowdSeed() * (STAGE.w - 40),
      y: top ? 68 + crowdSeed() * 14 : FIELD.y + FIELD.h + 4 + crowdSeed() * 10,
      r: 2 + crowdSeed() * 2.5,
      c: ['#e8e8e8', '#f2c94c', '#7fb3ff', '#ff9d9d', '#9be29b'][Math.floor(crowdSeed() * 5)],
    };
  });

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio);
    const h = Math.round(window.innerHeight * ratio);
    canvas.width = w;
    canvas.height = h;
    fit.scale = Math.min(w / STAGE.w, h / STAGE.h);
    fit.x = (w - STAGE.w * fit.scale) / 2;
    fit.y = (h - STAGE.h * fit.scale) / 2;
  }

  const fonts = new Map();
  function write(value, x, y, size, color, align, bold = false) {
    const key = `${bold ? 'b' : ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${TYPEFACE}`);
    g.font = fonts.get(key);
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(value, x, y);
  }

  function disc(x, y, r, fill, stroke = null, width = 2) {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    if (stroke !== null) {
      g.strokeStyle = stroke;
      g.lineWidth = width;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.stroke();
    }
  }

  function line(x1, y1, x2, y2) {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  }

  function drawStands() {
    g.fillStyle = PAINT.stand;
    g.fillRect(0, HUD_H, STAGE.w, STAGE.h - HUD_H);
    for (const dot of crowd) {
      g.fillStyle = dot.c;
      g.beginPath();
      g.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
      g.fill();
    }
  }

  function drawField() {
    const stripes = 12;
    const stripeW = FIELD.w / stripes;
    for (let i = 0; i < stripes; i += 1) {
      g.fillStyle = i % 2 === 0 ? PAINT.stripeA : PAINT.stripeB;
      g.fillRect(FIELD.x + i * stripeW, FIELD.y, stripeW + 1, FIELD.h);
    }
    g.strokeStyle = PAINT.chalk;
    g.lineWidth = 3;
    g.strokeRect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
    line(CENTRE_X, FIELD.y, CENTRE_X, FIELD.y + FIELD.h);
    g.beginPath();
    g.arc(CENTRE_X, CENTRE_Y, 92, 0, Math.PI * 2);
    g.stroke();
    disc(CENTRE_X, CENTRE_Y, 4, PAINT.chalk);
    // Penalty boxes, goal areas and spots, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? FIELD.x : FIELD.x + FIELD.w;
      const dir = side === 0 ? 1 : -1;
      g.strokeRect(x0, CENTRE_Y - 150, 170 * dir, 300);
      g.strokeRect(x0, CENTRE_Y - 90, 78 * dir, 180);
      disc(x0 + 118 * dir, CENTRE_Y, 4, PAINT.chalk);
      for (const cy of [FIELD.y, FIELD.y + FIELD.h]) {
        g.beginPath();
        g.arc(x0, cy, 18, 0, Math.PI * 2);
        g.stroke();
      }
    }
  }

  function drawNet(side) {
    const x0 = side === 0 ? FIELD.x - GOAL_DEPTH : FIELD.x + FIELD.w;
    g.fillStyle = 'rgba(244, 248, 244, 0.16)';
    g.fillRect(x0, MOUTH_LO, GOAL_DEPTH, GOAL_MOUTH);
    g.strokeStyle = PAINT.chalk;
    g.lineWidth = 4;
    g.strokeRect(x0, MOUTH_LO, GOAL_DEPTH, GOAL_MOUTH);
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(244, 248, 244, 0.55)';
    for (let gx = x0 + 8; gx < x0 + GOAL_DEPTH; gx += 8) line(gx, MOUTH_LO, gx, MOUTH_HI);
    for (let gy = MOUTH_LO + 12; gy < MOUTH_HI; gy += 12) line(x0, gy, x0 + GOAL_DEPTH, gy);
  }

  function drawBoard(state) {
    g.fillStyle = PAINT.board;
    g.fillRect(0, 0, STAGE.w, HUD_H);
    g.fillStyle = PAINT.boardEdge;
    g.fillRect(0, HUD_H - 3, STAGE.w, 3);
    // Blue badge and score on the left, red on the right, clock in the middle.
    g.fillStyle = SHIRT.blue.main;
    g.fillRect(24, 12, 150, 40);
    write(SHIRT.blue.name, 99, 41, 24, '#ffffff', 'center', true);
    write(blueLabel(state.tally.blue), 198, 48, 40, PAINT.text, 'center', true);
    write(clockLabel(clockString(state.clock)), STAGE.w / 2, 48, 40, PAINT.text, 'center', true);
    write('KAMPUNG KICKOFF', STAGE.w / 2, 20, 13, PAINT.dim, 'center');
    write(redLabel(state.tally.red), STAGE.w - 198, 48, 40, PAINT.text, 'center', true);
    g.fillStyle = SHIRT.red.main;
    g.fillRect(STAGE.w - 174, 12, 150, 40);
    write(SHIRT.red.name, STAGE.w - 99, 41, 24, '#ffffff', 'center', true);
  }

  function drawShadow(x, y, r) {
    g.fillStyle = PAINT.shadow;
    g.beginPath();
    g.ellipse(x + 3, y + 5, r, r * 0.45, 0, 0, Math.PI * 2);
    g.fill();
  }

  // The player you steer, looked up by the match's index (set once per paint).
  let steered = null;

  function drawActors(state) {
    for (const player of state.players) {
      const kit = SHIRT[player.side];
      const shirt = player.role === 'GK' ? kit.keeper : kit.main;
      drawShadow(player.x, player.y, ATHLETE.r);
      if (player === steered) {
        disc(player.x, player.y, ATHLETE.r + 6, 'rgba(0, 0, 0, 0)', '#ffffff', 3);
        // A marker above the player you steer.
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.moveTo(player.x, player.y - ATHLETE.r - 16);
        g.lineTo(player.x - 8, player.y - ATHLETE.r - 28);
        g.lineTo(player.x + 8, player.y - ATHLETE.r - 28);
        g.closePath();
        g.fill();
      }
      disc(player.x, player.y, ATHLETE.r, shirt, kit.edge);
      write(String(player.num + 1), player.x, player.y + 6, 15, '#ffffff', 'center', true);
    }
    const ball = state.ball;
    drawShadow(ball.x, ball.y, BALL.r);
    disc(ball.x, ball.y, BALL.r, PAINT.ball, '#1c2733', 1.5);
    g.fillStyle = '#1c2733';
    g.beginPath();
    g.arc(ball.x - 2, ball.y - 1, 2.5, 0, Math.PI * 2);
    g.arc(ball.x + 4, ball.y + 3, 2, 0, Math.PI * 2);
    g.fill();
  }

  function drawCard(title, lines, prompt) {
    const width = 640;
    const lineH = 34;
    const top = 120;
    const height = top + lines.length * lineH + 76;
    const x = (STAGE.w - width) / 2;
    const y = (STAGE.h - height) / 2;
    g.fillStyle = PAINT.card;
    g.fillRect(x, y, width, height);
    g.strokeStyle = PAINT.boardEdge;
    g.lineWidth = 2;
    g.strokeRect(x, y, width, height);
    g.textBaseline = 'alphabetic';
    write(title, STAGE.w / 2, y + 78, 46, PAINT.text, 'center', true);
    lines.forEach((row, i) => {
      write(row, STAGE.w / 2, y + top + i * lineH, 21, PAINT.dim, 'center');
    });
    write(prompt, STAGE.w / 2, y + height - 38, 23, PAINT.gold, 'center');
  }

  function drawGoalBanner(state) {
    const scorer = SHIRT[state.scorer];
    g.fillStyle = 'rgba(13, 31, 20, 0.55)';
    g.fillRect(0, CENTRE_Y - 90, STAGE.w, 180);
    write('GOOOL!', STAGE.w / 2, CENTRE_Y + 8, 84, PAINT.gold, 'center', true);
    write(`${scorer.name} mencetak gol!  ${state.tally.blue} — ${state.tally.red}`, STAGE.w / 2, CENTRE_Y + 58, 28, PAINT.text, 'center', true);
  }

  const TITLE_ROWS = [
    'Sepak bola 5 lawan 5. Kamu Biru, lawan Merah (AI).',
    'Gerak: WASD / panah.  Tembak: Spasi.  Umpan: X.',
    'Klik juga bisa menembak.  P jeda, M suara.',
    'Menangkan laga 2 menit ini — gol terbanyak menang.',
    '',
  ];
  const PAUSE_ROWS = ['Istirahat sebentar. Bola menunggu.'];
  const DONE_ROWS = ['', '', ''];

  /** Paint one frame: the stands, the pitch, the players and ball, then the board or a card. */
  function paint(state, screen, best) {
    steered = state.players[state.control] ?? null;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = PAINT.backdrop;
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.setTransform(fit.scale, 0, 0, fit.scale, fit.x, fit.y);
    drawStands();
    drawField();
    drawNet(0);
    drawNet(1);
    drawActors(state);
    drawBoard(state);
    if (state.phase === 'goal' && screen === SCR_PLAY) {
      drawGoalBanner(state);
      return;
    }
    if (screen === SCR_TITLE) {
      TITLE_ROWS[4] = best > 0 ? `Kemenangan terbesarmu: selisih ${best} gol.` : 'Belum ada kemenangan tercatat.';
      drawCard('KAMPUNG KICKOFF', TITLE_ROWS, 'Tekan Spasi atau klik untuk kick-off');
      return;
    }
    if (screen === SCR_PAUSE) {
      drawCard('Jeda', PAUSE_ROWS, 'Tekan P untuk lanjut');
      return;
    }
    if (screen === SCR_DONE) {
      const won = state.tally.blue > state.tally.red;
      const drawn = state.tally.blue === state.tally.red;
      DONE_ROWS[0] = `${state.tally.blue} — ${state.tally.red}`;
      DONE_ROWS[1] = won ? 'BIRU MENANG! Kerja bagus, striker!' : drawn ? 'SERI! Sama kuat hari ini.' : 'MERAH MENANG. Coba lagi, striker!';
      DONE_ROWS[2] = best > 0 ? `Kemenangan terbesarmu: selisih ${best} gol.` : '';
      drawCard('FULL TIME', DONE_ROWS, 'Tekan Spasi atau klik untuk main lagi');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { paint };
}
