import { firebaseConfig, isFirebaseConfigured } from "./firebase-config.js?v=68";

export { isFirebaseConfigured };

let db = null;
let api = null;
let roomCode = "";
let myId = "";
let host = false;
let roomUnsub = null;

function playerId() {
  let id = localStorage.getItem("tenrooms-pid");
  if (!id) {
    id = Math.random().toString(36).slice(2, 10);
    localStorage.setItem("tenrooms-pid", id);
  }
  return id;
}

function makeCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 4; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

async function ensure() {
  if (db) return;
  const appMod = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");
  const dbMod = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js");
  const app = appMod.initializeApp(firebaseConfig);
  db = dbMod.getDatabase(app);
  api = dbMod;
}

function basePlayer(name, color, skin) {
  return {
    name,
    color,
    skin: skin || "crew",
    x: 590,
    y: 370,
    facing: 0,
    hp: 100,
    alive: true,
    room: "",
    updated: Date.now(),
  };
}

export function amHost() {
  return host;
}

export function selfId() {
  return myId;
}

export function currentCode() {
  return roomCode;
}

export function adoptHost(next) {
  host = !!next;
}

export async function claimRematch() {
  await ensure();
  if (!roomCode || !myId) throw new Error("방이 없다.");
  const roomRef = api.ref(db, `rooms/${roomCode}`);
  const result = await api.runTransaction(roomRef, (cur) => {
    if (!cur) return cur;
    if (cur.phase === "lobby") return cur;
    cur.phase = "lobby";
    cur.hostId = myId;
    cur.world = null;
    cur.boss = null;
    cur.crew = null;
    cur.sights = null;
    cur.ballots = null;
    cur.countdownEnd = 0;
    return cur;
  });
  const data = result.snapshot.val();
  host = data?.hostId === myId;
  return data;
}

export async function createRoom({ name, color, difficulty, skin, rules, code, punch }) {
  await ensure();
  myId = playerId();
  host = true;
  const wanted = String(code || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
  roomCode = wanted || makeCode();
  const roomRef = api.ref(db, `rooms/${roomCode}`);
  const prev = await api.get(roomRef);
  if (prev.exists() && Object.keys(prev.val()?.players || {}).length) throw new Error("이미 쓰는 코드입니다.");
  await api.set(roomRef, {
    hostId: myId,
    phase: "lobby",
    difficulty,
    punch: punch !== false,
    rules: rules === "classic" ? "classic" : rules === "sample" ? "sample" : "crew",
    countdownEnd: 0,
    scatterAt: 0,
    powerFixAt: 0,
    reactorFixAt: 0,
    world: null,
    boss: null,
    players: { [myId]: basePlayer(name, color, skin) },
  });
  api.onDisconnect(api.ref(db, `rooms/${roomCode}/players/${myId}`)).remove();
  return roomCode;
}

export async function joinRoom({ code, name, color, skin }) {
  await ensure();
  myId = playerId();
  roomCode = String(code || "").trim().toUpperCase();
  const roomRef = api.ref(db, `rooms/${roomCode}`);
  const snap = await api.get(roomRef);
  if (!snap.exists()) throw new Error("없는 방 코드입니다.");
  const preview = snap.val();
  const seated = preview.players && preview.players[myId];
  if (!seated && Object.keys(preview.players || {}).length >= 4) throw new Error("방이 가득 찼습니다. 최대 4명입니다.");
  const result = await api.runTransaction(roomRef, (cur) => {
    if (!cur) return cur;
    if (!cur.players) cur.players = {};
    if (cur.players[myId]) return cur;
    if (Object.keys(cur.players).length >= 4) return cur;
    cur.players[myId] = basePlayer(name, color, skin);
    return cur;
  });
  const data = result.snapshot.val();
  if (!data) throw new Error("없는 방 코드입니다.");
  if (!data.players?.[myId]) throw new Error("방이 가득 찼습니다. 최대 4명입니다.");
  host = data.hostId === myId;
  api.onDisconnect(api.ref(db, `rooms/${roomCode}/players/${myId}`)).remove();
  return data;
}

export function watchRoom(cb) {
  if (roomUnsub) roomUnsub();
  roomUnsub = api.onValue(api.ref(db, `rooms/${roomCode}`), (snap) => cb(snap.val()));
}

export function pushSelf(data) {
  if (!db || !roomCode || !myId) return;
  api.update(api.ref(db, `rooms/${roomCode}/players/${myId}`), { ...data, updated: Date.now() }).catch(() => {});
}

export function pushRoom(data) {
  if (!host || !db || !roomCode) return Promise.resolve();
  return api.update(api.ref(db, `rooms/${roomCode}`), data).catch(() => {});
}

export function pushWorld(world) {
  if (!host || !db || !roomCode) return Promise.resolve();
  return api.set(api.ref(db, `rooms/${roomCode}/world`), world).catch(() => {});
}

export function pushBoss(boss) {
  if (!host || !db || !roomCode) return Promise.resolve();
  return api.set(api.ref(db, `rooms/${roomCode}/boss`), boss).catch(() => {});
}

export function pushCrew(data) {
  if (!host || !db || !roomCode) return Promise.resolve();
  return api.set(api.ref(db, `rooms/${roomCode}/crew`), data).catch(() => {});
}

export function pushRole(id, role) {
  if (!db || !roomCode || !id) return;
  api.update(api.ref(db, `rooms/${roomCode}/players/${id}`), { role }).catch(() => {});
}

export function markKilled(id, ejected) {
  if (!db || !roomCode || !id) return;
  api.update(api.ref(db, `rooms/${roomCode}/players/${id}`), { killedAt: Date.now(), ejected: !!ejected }).catch(() => {});
}

export function signal(data) {
  if (!db || !roomCode) return;
  api.update(api.ref(db, `rooms/${roomCode}`), data).catch(() => {});
}

export function castBallot(voterId, value) {
  if (!db || !roomCode || !voterId) return;
  api.update(api.ref(db, `rooms/${roomCode}/ballots`), { [voterId]: value }).catch(() => {});
}

export function clearBallots() {
  if (!host || !db || !roomCode) return;
  api.set(api.ref(db, `rooms/${roomCode}/ballots`), null).catch(() => {});
}

export function sendRevive(targetId, x, y) {
  if (!db || !roomCode) return;
  api.update(api.ref(db, `rooms/${roomCode}/players/${targetId}`), {
    reviveAt: Date.now(),
    reviveX: Math.round(x),
    reviveY: Math.round(y),
  }).catch(() => {});
}

function lootPayload(item) {
  const data = { type: item.type, x: Math.round(item.x), y: Math.round(item.y) };
  if (item.dura != null) data.dura = item.dura;
  if (item.left != null) data.left = item.left;
  return data;
}

export function replaceLoot(items) {
  if (!db || !roomCode) return Promise.resolve();
  const loot = {};
  for (const item of items) loot[String(item.uid)] = lootPayload(item);
  return api.set(api.ref(db, `rooms/${roomCode}/loot`), loot).catch(() => {});
}

export function placeLoot(item) {
  if (!db || !roomCode) return Promise.resolve();
  return api.set(api.ref(db, `rooms/${roomCode}/loot/${item.uid}`), lootPayload(item));
}

export function patchLoot(uid, data) {
  if (!db || !roomCode) return Promise.resolve();
  return api.update(api.ref(db, `rooms/${roomCode}/loot/${uid}`), data).catch(() => {});
}

export function removeLoot(uid) {
  if (!db || !roomCode) return Promise.resolve();
  return api.remove(api.ref(db, `rooms/${roomCode}/loot/${uid}`)).catch(() => {});
}

export async function claimLoot(uid) {
  if (!db || !roomCode) return false;
  const ref = api.ref(db, `rooms/${roomCode}/loot/${uid}`);
  const snap = await api.get(ref);
  if (!snap.exists()) return false;
  const result = await api.runTransaction(ref, (cur) => {
    if (cur == null) return;
    return null;
  });
  return result.committed;
}

export async function leaveRoom() {
  if (roomUnsub) roomUnsub();
  roomUnsub = null;
  if (db && roomCode && myId) {
    await api.remove(api.ref(db, `rooms/${roomCode}/players/${myId}`)).catch(() => {});
  }
  host = false;
  roomCode = "";
}
