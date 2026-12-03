import { ANNEX, ROOMS, adjacentCorridors, corridorById, isWalkable, locate, roomById, roomCenter } from "./map.js?v=63";
import { ANNEX_TASKS, TASKS } from "./missions.js?v=63";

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
    clues: {},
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

function stepToward(c, tx, ty, dt, speed = 230) {
  const dx = tx - c.x;
  const dy = ty - c.y;
  const len = Math.hypot(dx, dy);
  if (len < 18) return true;
  const step = Math.min(len, speed * dt);
  const nx = c.x + (dx / len) * step;
  const ny = c.y + (dy / len) * step;
  const ox = c.x;
  const oy = c.y;
  if (isWalkable(nx, c.y)) c.x = nx;
  if (isWalkable(c.x, ny)) c.y = ny;
  if (Math.hypot(c.x - ox, c.y - oy) < 0.4) {
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const [sx, sy] of dirs) {
      if (isWalkable(c.x + sx * 22, c.y + sy * 22)) {
        c.x += sx * 16;
        c.y += sy * 16;
        break;
      }
    }
  }
  if (len > 1) c.facing = Math.atan2(dy, dx);
  return false;
}

function exitPoints(corr, fromRoom) {
  if (!corr) return [];
  if (corr.kind === "diag") {
    const center = roomCenter(fromRoom);
    const ends = [
      { x: corr.x1, y: corr.y1 },
      { x: corr.x2, y: corr.y2 },
    ];
    ends.sort((a, b) => Math.hypot(a.x - center.x, a.y - center.y) - Math.hypot(b.x - center.x, b.y - center.y));
    return ends;
  }
  return [{ x: corr.x + corr.w / 2, y: corr.y + corr.h / 2 }];
}

function neighbors(roomId) {
  const out = [];
  for (const corr of adjacentCorridors(roomId)) {
    if (!corr || corr.a === corr.b) continue;
    const next = corr.a === roomId ? corr.b : corr.a;
    if (!roomById(next)) continue;
    out.push({ room: next, via: corr });
  }
  return out;
}

function route(fromId, toId) {
  if (!fromId || !toId || !roomById(toId)) return null;
  if (fromId === toId) {
    const end = roomCenter(toId);
    return [{ x: end.x, y: end.y }];
  }
  const prev = new Map([[fromId, null]]);
  const queue = [fromId];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === toId) break;
    for (const next of neighbors(cur)) {
      if (prev.has(next.room)) continue;
      prev.set(next.room, { from: cur, via: next.via });
      queue.push(next.room);
    }
  }
  if (!prev.has(toId)) return null;
  const hops = [];
  let cur = toId;
  while (prev.get(cur)) {
    const step = prev.get(cur);
    hops.push(step);
    cur = step.from;
  }
  hops.reverse();
  const points = [];
  let from = fromId;
  for (const hop of hops) {
    points.push(...exitPoints(hop.via, from));
    from = hop.via.a === from ? hop.via.b : hop.via.a;
  }
  const end = roomCenter(toId);
  points.push({ x: end.x, y: end.y });
  return points;
}

function startsFor(c) {
  const loc = locate(c.x, c.y);
  if (loc.kind === "room") return [loc.id];
  if (loc.kind === "corridor") {
    const corr = corridorById(loc.id);
    if (!corr) return [];
    return corr.a === corr.b ? [corr.a] : [corr.a, corr.b];
  }
  let best = "cafeteria";
  let dist = Infinity;
  for (const room of ROOMS.concat(ANNEX)) {
    const p = roomCenter(room.id);
    const d = Math.hypot(p.x - c.x, p.y - c.y);
    if (d < dist) {
      dist = d;
      best = room.id;
    }
  }
  return [best];
}

function buildPath(c, dest) {
  let best = null;
  for (const start of startsFor(c)) {
    const points = route(start, dest);
    if (!points) continue;
    if (!best || points.length < best.length) best = points;
  }
  return best;
}

function moveTo(c, x, y, roomId, dt, now, speed) {
  const loc = locate(c.x, c.y);
  if (loc.kind === "room" && loc.id === roomId) {
    c.path = null;
    c.routeTo = roomId;
    return stepToward(c, x, y, dt, speed);
  }
  if (c.routeTo !== roomId || !c.path?.length || now - (c.routeAt || 0) > 1600) {
    const path = buildPath(c, roomId) || [];
    const last = path[path.length - 1];
    if (!last || Math.hypot(last.x - x, last.y - y) > 24) path.push({ x, y });
    c.path = path;
    c.routeTo = roomId;
    c.routeAt = now;
    c.stuck = 0;
  }
  const point = c.path[0];
  if (!point) return stepToward(c, x, y, dt, speed);
  const beforeX = c.x;
  const beforeY = c.y;
  const arrived = stepToward(c, point.x, point.y, dt, speed);
  if (arrived) c.path.shift();
  if (Math.hypot(c.x - beforeX, c.y - beforeY) < 0.5) c.stuck = (c.stuck || 0) + dt;
  else c.stuck = 0;
  if (c.stuck > 0.55) {
    c.path.shift();
    c.stuck = 0;
    c.routeAt = 0;
  }
  return !c.path?.length && Math.hypot(c.x - x, c.y - y) < 28;
}

function crowdAround(person, living, power) {
  const reach = power ? 640 : 170;
  let n = 0;
  for (const other of living) {
    if (!other.alive || other.impostor || other.id === person.id) continue;
    if (Math.hypot(other.x - person.x, other.y - person.y) < reach) n += 1;
  }
  return n;
}

function witnessed(killer, victim, living, power) {
  const reach = power ? 760 : 190;
  return living.some((other) => other.alive && !other.impostor && other.id !== killer.id && other.id !== victim.id && Math.hypot(other.x - killer.x, other.y - killer.y) < reach);
}

function bestTask(c, roster, list) {
  let best = "";
  let score = Infinity;
  for (const task of list) {
    const room = roomForTask(task.id);
    if (!room) continue;
    const spot = roomCenter(room);
    let claimed = 0;
    for (const other of roster) {
      if (other !== c && other.alive && !other.impostor && other.taskId === task.id) claimed += 1;
    }
    const dist = Math.hypot(spot.x - c.x, spot.y - c.y) + claimed * 1400;
    if (dist < score) {
      score = dist;
      best = task.id;
    }
  }
  return best;
}

function nearestCorpse(c, roster) {
  let best = null;
  let dist = Infinity;
  for (const other of roster) {
    if (other.alive || other.ejected) continue;
    const x = other.corpse?.x ?? other.x;
    const y = other.corpse?.y ?? other.y;
    const d = Math.hypot(x - c.x, y - c.y);
    if (d < dist) {
      dist = d;
      best = other;
    }
  }
  return best ? { body: best, dist } : null;
}

function retarget(c, rooms, now) {
  const room = rooms[Math.floor(Math.random() * rooms.length)];
  const center = roomCenter(room.id);
  c.goal = { x: center.x, y: center.y, room: room.id };
  c.wander = now + 7000 + Math.random() * 4000;
  c.routeTo = "";
}

function particle(name) {
  const ch = String(name || "").charCodeAt(String(name || "").length - 1);
  if (ch < 0xac00 || ch > 0xd7a3) return "이";
  return (ch - 0xac00) % 28 ? "이" : "가";
}

function addClue(person, id, weight, why) {
  if (!person || person.id === id) return;
  if (!person.clues) person.clues = {};
  const prev = person.clues[id];
  person.clues[id] = { weight: (prev?.weight || 0) + weight, why: why || prev?.why || "" };
  person.suspicion[id] = person.clues[id].weight;
}

function nearBody(person, victim) {
  const x = victim.corpse?.x ?? victim.x;
  const y = victim.corpse?.y ?? victim.y;
  return (person.room && person.room === victim.room) || Math.hypot(person.x - x, person.y - y) < 320;
}

export function chooseVote(person, living) {
  const skip = (why) => ({ id: "skip", why });
  if (!person?.alive) return skip("이미 쓰러져 있다");
  const others = living.filter((c) => c.alive && c.id !== person.id);
  if (!others.length) return skip("남은 사람이 없다");
  if (person.impostor) {
    const crew = others.filter((c) => !c.impostor);
    let best = null;
    let score = 0;
    for (const target of crew) {
      let heat = 0;
      for (const mate of living) {
        if (!mate.alive || mate.impostor || mate.id === target.id) continue;
        heat += mate.clues?.[target.id]?.weight || 0;
      }
      if (heat > score) {
        score = heat;
        best = target;
      }
    }
    if (!best || score < 3) return skip("의심이 모일 사람이 없다");
    return { id: best.id, why: `${best.name}${particle(best.name)} 의심받고 있다` };
  }
  let best = null;
  let score = 0;
  let second = 0;
  let why = "";
  for (const other of others) {
    const clue = person.clues?.[other.id];
    const s = clue?.weight || 0;
    if (s > score) {
      second = score;
      score = s;
      best = other;
      why = clue?.why || `${other.name}${particle(other.name)} 의심된다`;
    } else if (s > second) second = s;
  }
  if (!best || score < 3 || score - second < 2) return skip("근거가 부족해 스킵한다");
  return { id: best.id, why };
}

export function noteSuspicion(roster, victim, killerId) {
  if (!victim) return;
  const nearby = roster.filter((c) => c.alive && c.id !== victim.id && nearBody(c, victim));
  for (const watcher of roster) {
    if (!watcher.alive || watcher.impostor || watcher.id === victim.id || !nearBody(watcher, victim)) continue;
    const suspects = nearby.filter((c) => c.id !== watcher.id);
    if (!suspects.length) continue;
    if (suspects.length === 1) {
      const one = suspects[0];
      addClue(watcher, one.id, 6, `${one.name}${particle(one.name)} 시신 옆에 혼자 있었다`);
    } else {
      for (const one of suspects) addClue(watcher, one.id, 3, `${one.name}${particle(one.name)} 시신 옆에 있었다`);
    }
    if (killerId && suspects.some((c) => c.id === killerId)) {
      const killer = suspects.find((c) => c.id === killerId);
      addClue(watcher, killerId, 4, `${killer.name}${particle(killer.name)} 쓰러질 때 그 방에 있었다`);
    }
  }
}

export function noteSabotage(roster, roomId, roomName) {
  const there = roster.filter((c) => c.alive && c.room === roomId);
  for (const watcher of roster) {
    if (!watcher.alive || watcher.impostor || watcher.room !== roomId) continue;
    for (const one of there) {
      if (one.id === watcher.id) continue;
      addClue(watcher, one.id, 4, `${one.name}${particle(one.name)} ${roomName}에 있었다`);
    }
  }
}

function roomOf(x, y, fallback) {
  const where = locate(x, y);
  if (where.kind === "room") return where.id;
  if (where.kind === "corridor") {
    const corr = corridorById(where.id);
    if (!corr) return fallback;
    const a = roomCenter(corr.a);
    const b = corr.b === corr.a ? a : roomCenter(corr.b);
    return Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? corr.b : corr.a;
  }
  return fallback;
}

function chaseSpot() {
  const trial = roomById("trial");
  if (!trial) return roomCenter("cafeteria");
  return { x: trial.x + trial.w + 1100, y: trial.y + trial.h / 2, room: "trial" };
}

export function tickRoster(roster, dt, env) {
  const events = [];
  const rooms = roomsNow(env.annexOpen || env.skyOpen);
  const living = roster.filter((c) => c.alive);
  const tasks = (env.annexOpen ? ANNEX_TASKS : TASKS).filter((task) => !env.done.includes(task.id) && roomForTask(task.id));
  const crewAi = roster.filter((c) => c.alive && !c.human && !c.impostor);
  let medic = null;
  let medicDist = Infinity;
  let lights = null;
  let lightsDist = Infinity;
  let reactor = null;
  let reactorDist = Infinity;
  if (!env.boss) {
    for (const c of crewAi) {
      const corpse = nearestCorpse(c, roster);
      if (corpse && corpse.dist < medicDist) {
        medic = c.id;
        medicDist = corpse.dist;
      }
    }
    const elec = roomCenter("electrical");
    const core = roomCenter("reactor");
    if (!env.power && !env.powerStopped) {
      for (const c of crewAi) {
        if (c.id === medic) continue;
        const d = Math.hypot(elec.x - c.x, elec.y - c.y);
        if (d < lightsDist) {
          lights = c.id;
          lightsDist = d;
        }
      }
    }
    if (env.reactorOn) {
      for (const c of crewAi) {
        if (c.id === medic || c.id === lights) continue;
        const d = Math.hypot(core.x - c.x, core.y - c.y);
        if (d < reactorDist) {
          reactor = c.id;
          reactorDist = d;
        }
      }
    }
  }
  for (const c of roster) {
    if (!c.alive || c.human) continue;
    const loc = locate(c.x, c.y);
    c.room = loc.kind === "room" ? loc.id : "";
    if (env.boss) {
      const spot = chaseSpot();
      const there = loc.id === "trial" || loc.id === "endless";
      if (there) stepToward(c, spot.x, spot.y, dt, c.impostor ? 250 : 235);
      else moveTo(c, spot.x, spot.y, "trial", dt, env.now, 240);
      continue;
    }
    if (c.impostor) {
      const prey = living.filter((o) => o.alive && !o.impostor && o.id !== c.id);
      prey.sort((a, b) => crowdAround(a, living, env.power) * 4000 + Math.hypot(a.x - c.x, a.y - c.y) - (crowdAround(b, living, env.power) * 4000 + Math.hypot(b.x - c.x, b.y - c.y)));
      const target = prey[0];
      const alone = target && crowdAround(target, living, env.power) === 0;
      const dist = target ? Math.hypot(target.x - c.x, target.y - c.y) : Infinity;
      if (target && alone && env.now >= (c.killAt || 0) && dist <= KILL_RANGE && !witnessed(c, target, living, env.power)) {
        events.push({ type: "kill", killer: c.id, victim: target.id });
        c.killAt = env.now + KILL_COOL_FAIL;
      } else if (target && alone) {
        const room = roomOf(target.x, target.y, c.room || "cafeteria");
        moveTo(c, target.x, target.y, room, dt, env.now, 255);
      } else if (target && dist < 280) {
        const next = neighbors(c.room || "cafeteria")[0];
        const awayId = next?.room || "cafeteria";
        const spot = roomCenter(awayId);
        moveTo(c, spot.x, spot.y, awayId, dt, env.now, 240);
      } else if (env.now >= (c.sabAt || 0)) {
        if (c.errand !== "electrical" && c.errand !== "reactor") {
          c.errand = !env.reactorOn && Math.random() < 0.45 ? "reactor" : env.power ? "electrical" : "reactor";
        }
        const spot = roomCenter(c.errand);
        const arrived = moveTo(c, spot.x, spot.y, c.errand, dt, env.now, 240);
        if (arrived) {
          events.push({ type: c.errand === "electrical" ? "power" : "reactor", id: c.id });
          c.sabAt = env.now + 26000;
          c.errand = "";
          c.routeTo = "";
        }
      } else {
        if (!c.goal || env.now > c.wander) retarget(c, rooms, env.now);
        if (c.goal) moveTo(c, c.goal.x, c.goal.y, c.goal.room, dt, env.now, 210);
      }
      continue;
    }
    if (c.id === medic) {
      const corpse = nearestCorpse(c, roster);
      if (corpse) {
        const x = corpse.body.corpse?.x ?? corpse.body.x;
        const y = corpse.body.corpse?.y ?? corpse.body.y;
        moveTo(c, x, y, roomOf(x, y, c.room || "cafeteria"), dt, env.now, 245);
      }
      continue;
    }
    if (c.id === lights) {
      const spot = roomCenter("electrical");
      if (moveTo(c, spot.x, spot.y, "electrical", dt, env.now, 240)) {
        c.work += dt;
        if (c.work >= 4) {
          events.push({ type: "fixpower", id: c.id });
          c.work = 0;
        }
      }
      continue;
    }
    if (c.id === reactor) {
      const spot = roomCenter("reactor");
      if (moveTo(c, spot.x, spot.y, "reactor", dt, env.now, 240)) {
        c.work += dt;
        if (c.work >= 5) {
          events.push({ type: "fixreactor", id: c.id });
          c.work = 0;
        }
      }
      continue;
    }
    if (!c.taskId || env.done.includes(c.taskId)) {
      c.taskId = bestTask(c, roster, tasks);
      c.work = 0;
      c.routeTo = "";
    }
    if (!c.taskId) {
      if (!c.goal || env.now > c.wander) retarget(c, rooms, env.now);
      if (c.goal) moveTo(c, c.goal.x, c.goal.y, c.goal.room, dt, env.now, 210);
      continue;
    }
    const room = roomForTask(c.taskId);
    const spot = roomCenter(room);
    if (moveTo(c, spot.x, spot.y, room, dt, env.now, 230)) {
      c.work += dt;
      if (c.work >= 7) {
        events.push({ type: "task", id: c.taskId });
        c.taskId = "";
        c.work = 0;
        c.routeTo = "";
      }
    }
  }
  return events;
}
