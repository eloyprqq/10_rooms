import { ANNEX, ROOMS, isWalkable, locate, roomById, roomCenter } from "./map.js?v=56";
import { ANNEX_TASKS, TASKS } from "./missions.js?v=56";

export const KILL_RANGE = 86 * 2;
export const KILL_COOL_OK = 10000;
export const KILL_COOL_FAIL = 15000;
export const IMPOSTOR_COUNT = 3;

const NAMES = ["강이안", "배수아", "한도윤", "정하늘", "오세린", "윤가람", "백시우", "문하준", "서리아", "최은호", "남도하", "배지민"];
const COLORS = ["#d7c4a3", "#e7e4dc", "#3e4a38", "#1c2433", "#c46a22", "#7ea2d8", "#d08978"];
const SKIN_IDS = ["crew", "medic", "eng", "night", "hazard", "crew", "medic"];

const TASK_ROOM = {
  meteor: "rooftop",
  "garden-trash": "garden",
  shields: "cctv",
  "oxygen-bedroom": "bedroom",
  "oxygen-supply1": "supply1",
  cafeteria: "cafeteria",
};

function shuffle(list, rng) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function roomForTask(id) {
  if (!id) return null;
  if (id.startsWith("data:")) return id.slice(5);
  if (TASK_ROOM[id]) return TASK_ROOM[id];
  const head = id.split("-")[0];
  return roomById(head) ? head : null;
}

export function createRoster(humans, rng = Math.random) {
  const used = new Set(humans.map((h) => h.name));
  const spare = NAMES.filter((name) => !used.has(name));
  const slots = humans.map((h) => ({
    id: h.id,
    name: h.name || "탐색자",
    color: h.color || "#d7c4a3",
    skin: h.skin || "crew",
    human: true,
  }));
  let n = 0;
  while (slots.length < 10 && n < spare.length) {
    slots.push({
      id: `ai-${n + 1}`,
      name: spare[n],
      color: COLORS[n % COLORS.length],
      skin: SKIN_IDS[n % SKIN_IDS.length],
      human: false,
    });
    n += 1;
  }
  const impostors = new Set(shuffle(slots.map((_, i) => i), rng).slice(0, IMPOSTOR_COUNT));
  return slots.map((s, i) => ({
    ...s,
    impostor: impostors.has(i),
    alive: true,
    ejected: false,
    x: 0,
    y: 0,
    facing: 0,
    room: "",
    suspicion: {},
    taskId: "",
    work: 0,
    killAt: 0,
    sabAt: 0,
    goal: null,
    wander: 0,
  }));
}

export function placeRoster(roster) {
  roster.forEach((c, i) => {
    const room = ROOMS[i % ROOMS.length];
    const center = roomCenter(room.id);
    c.x = center.x + ((i % 5) - 2) * 46;
    c.y = center.y + ((Math.floor(i / 5) % 3) - 1) * 36;
    c.room = room.id;
  });
}

function roomsNow(annexOpen) {
  return annexOpen ? ROOMS.concat(ANNEX) : ROOMS;
}

function pickTask(done, annexOpen, salt) {
  const list = (annexOpen ? ANNEX_TASKS : TASKS).filter((task) => !done.includes(task.id) && roomForTask(task.id));
  if (!list.length) return "";
  return list[salt % list.length].id;
}

function stepToward(c, tx, ty, dt) {
  const dx = tx - c.x;
  const dy = ty - c.y;
  const len = Math.hypot(dx, dy);
  if (len < 8) return true;
  const speed = 200;
  const step = Math.min(len, speed * dt);
  const nx = c.x + (dx / len) * step;
  const ny = c.y + (dy / len) * step;
  const ox = c.x;
  const oy = c.y;
  if (isWalkable(nx, c.y)) c.x = nx;
  if (isWalkable(c.x, ny)) c.y = ny;
  if (c.x === ox && c.y === oy) {
    const sx = Math.abs(dx) >= Math.abs(dy) ? 0 : Math.sign(dx) || 1;
    const sy = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dy) || 1 : 0;
    if (isWalkable(c.x + sx * 16, c.y + sy * 16)) {
      c.x += sx * 12;
      c.y += sy * 12;
    }
  }
  c.facing = Math.atan2(dy, dx);
  return false;
}

function retarget(c, rooms, now) {
  const room = rooms[Math.floor(Math.random() * rooms.length)];
  const center = roomCenter(room.id);
  c.goal = { x: center.x + (Math.random() * 70 - 35), y: center.y + (Math.random() * 50 - 25) };
  c.wander = now + 5000 + Math.random() * 4000;
}

export function chooseVote(person, living) {
  if (!person?.alive) return "skip";
  if (person.impostor) {
    const pool = living.filter((c) => c.alive && !c.impostor && c.id !== person.id);
    if (!pool.length) return "skip";
    return pool[Math.floor(Math.random() * pool.length)].id;
  }
  let best = null;
  let score = 0;
  for (const other of living) {
    if (!other.alive || other.id === person.id) continue;
    const s = person.suspicion?.[other.id] || 0;
    if (s > score) {
      score = s;
      best = other.id;
    }
  }
  if (best) return best;
  const pool = living.filter((c) => c.alive && c.id !== person.id);
  if (!pool.length) return "skip";
  return pool[Math.floor(Math.random() * pool.length)].id;
}

export function noteSuspicion(roster, victim, killerId) {
  if (!killerId || !victim) return;
  for (const c of roster) {
    if (!c.alive || c.impostor || c.id === killerId) continue;
    if (c.room && c.room === victim.room) c.suspicion[killerId] = (c.suspicion[killerId] || 0) + 4;
  }
}

export function tickRoster(roster, dt, env) {
  const events = [];
  const rooms = roomsNow(env.annexOpen);
  const living = roster.filter((c) => c.alive);
  let workers = 0;
  for (const c of roster) {
    if (!c.alive || c.human) continue;
    const loc = locate(c.x, c.y);
    c.room = loc.kind === "room" ? loc.id : "";
    if (c.impostor) {
      const prey = living.filter((o) => !o.impostor && o.id !== c.id);
      prey.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y));
      const target = prey[0];
      if (target && env.now >= (c.killAt || 0) && Math.hypot(target.x - c.x, target.y - c.y) <= KILL_RANGE) {
        events.push({ type: "kill", killer: c.id, victim: target.id });
        c.killAt = env.now + KILL_COOL_FAIL;
      } else if (target && Math.hypot(target.x - c.x, target.y - c.y) < 900) {
        stepToward(c, target.x, target.y, dt);
      } else {
        if (!c.goal || env.now > c.wander) retarget(c, rooms, env.now);
        if (c.goal && stepToward(c, c.goal.x, c.goal.y, dt)) c.wander = 0;
      }
      if (env.now >= (c.sabAt || 0)) {
        const blowReactor = !env.reactorOn && Math.random() < 0.45;
        if (blowReactor) {
          events.push({ type: "reactor", id: c.id });
          c.sabAt = env.now + 28000;
        } else if (env.power) {
          events.push({ type: "power", id: c.id });
          c.sabAt = env.now + 28000;
        }
      }
      continue;
    }
    if (workers >= 3) {
      if (!c.goal || env.now > c.wander) retarget(c, rooms, env.now);
      if (c.goal && stepToward(c, c.goal.x, c.goal.y, dt)) c.wander = 0;
      continue;
    }
    if (!c.taskId || env.done.includes(c.taskId)) {
      c.taskId = pickTask(env.done, env.annexOpen, roster.indexOf(c) + env.done.length);
      c.work = 0;
    }
    if (!c.taskId) {
      if (!c.goal || env.now > c.wander) retarget(c, rooms, env.now);
      if (c.goal && stepToward(c, c.goal.x, c.goal.y, dt)) c.wander = 0;
      continue;
    }
    workers += 1;
    const spot = roomCenter(roomForTask(c.taskId));
    if (stepToward(c, spot.x, spot.y, dt)) {
      c.work += dt;
      if (c.work >= 18) {
        events.push({ type: "task", id: c.taskId });
        c.taskId = "";
        c.work = 0;
      }
    }
  }
  return events;
}
