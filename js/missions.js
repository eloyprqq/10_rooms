const ROOM_NAME = {
  garden: "정원",
  electrical: "전기실",
  supply2: "보급소 2",
  map: "지도",
  cafeteria: "식당",
  supply1: "보급소 1",
  reactor: "원자로",
  cctv: "CCTV",
  bedroom: "침실",
  rooftop: "옥상",
};

export const DATA_ROOMS = ["garden", "supply2", "map", "cafeteria", "supply1", "cctv", "bedroom", "rooftop"];

export const TASKS = [
  { id: "meteor", name: "옥상", title: "운석 파괴" },
  { id: "garden-trash", name: "정원", title: "쓰레기통 비우기" },
  { id: "shields", name: "CCTV", title: "보호막 가동" },
  { id: "oxygen-bedroom", name: "침실", title: "산소통 비우기" },
  { id: "oxygen-supply1", name: "보급소 1", title: "산소통 비우기" },
  { id: "cafeteria", name: "식당", title: "쓰레기통 또는 루비" },
  ...DATA_ROOMS.map((id) => ({ id: `data:${id}`, name: ROOM_NAME[id], title: "데이터 업로드" })),
];

const ANNEX_NAME = {
  spare: "무기고",
  hold: "격납고",
  cool: "냉각실",
  filter: "여과실",
  archive: "기록고",
  settle: "침전조",
  vent: "환기실",
  pump: "펌프실",
  kiln: "소각실",
  watch: "관측대",
  upper: "상부관",
  drain: "배수실",
};

export const ANNEX_DATA = ["spare", "hold", "cool", "archive", "vent", "watch"];

export const ANNEX_TASKS = [
  { id: "spare-mag", name: "무기고", title: "탄창 장전" },
  { id: "data:spare", name: "무기고", title: "데이터 업로드" },
  { id: "data:hold", name: "격납고", title: "데이터 업로드" },
  { id: "hold-bolt", name: "격납고", title: "문 볼트" },
  { id: "cool-valve", name: "냉각실", title: "냉각 밸브" },
  { id: "data:cool", name: "냉각실", title: "데이터 업로드" },
  { id: "filter-swap", name: "여과실", title: "필터 교체" },
  { id: "filter-flow", name: "여과실", title: "유량 조절" },
  { id: "archive-scan", name: "기록고", title: "문서 스캔" },
  { id: "data:archive", name: "기록고", title: "데이터 업로드" },
  { id: "settle-sludge", name: "침전조", title: "슬러지 배출" },
  { id: "vent-fan", name: "환기실", title: "팬 정렬" },
  { id: "data:vent", name: "환기실", title: "데이터 업로드" },
  { id: "pump-leak", name: "펌프실", title: "누수 차단" },
  { id: "kiln-light", name: "소각실", title: "소각로 점화" },
  { id: "kiln-ash", name: "소각실", title: "재 처리" },
  { id: "watch-aim", name: "관측대", title: "표적 조준" },
  { id: "data:watch", name: "관측대", title: "데이터 업로드" },
  { id: "upper-pipe", name: "상부관", title: "배관 연결" },
  { id: "upper-vent", name: "상부관", title: "압력 해제" },
  { id: "drain-pump", name: "배수실", title: "배수" },
  { id: "drain-grate", name: "배수실", title: "배수구 청소" },
];

let onDone = () => {};
let onDownload = () => {};
let onSignal = () => {};
let onGrant = () => {};
let open = false;
let token = 0;
let raf = 0;

function $(id) {
  return document.getElementById(id);
}

function has(list, id) {
  return (list || []).includes(id);
}

function roomTitle(id) {
  return SAMPLE_NAME[id] || ROOM_NAME[id] || ANNEX_NAME[id] || id;
}

export function actionsFor(roomId, progress) {
  if (String(roomId).startsWith("s2-")) return sampleActions(roomId, progress);
  const done = progress?.done || [];
  const got = progress?.got || [];
  const actions = [];
  if (DATA_ROOMS.includes(roomId) && !has(got, roomId) && !has(done, `data:${roomId}`)) {
    actions.push({ kind: "download", label: "데이터 다운로드" });
  }
  if (roomId === "garden" && !has(done, "garden-trash")) actions.push({ kind: "trash", label: "쓰레기통 비우기" });
  if (roomId === "rooftop" && !has(done, "meteor")) actions.push({ kind: "meteor", label: "운석 파괴" });
  if (roomId === "cctv" && !has(done, "shields")) actions.push({ kind: "shields", label: "보호막 가동" });
  if (roomId === "bedroom" && !has(done, "oxygen-bedroom")) actions.push({ kind: "oxygen", label: "산소통 비우기" });
  if (roomId === "supply1" && !has(done, "oxygen-supply1")) actions.push({ kind: "oxygen", label: "산소통 비우기" });
  if (roomId === "cafeteria" && !has(done, "cafeteria")) {
    actions.push({ kind: "trash-link", label: "쓰레기통 비우기" });
    actions.push({ kind: "ruby", label: "루비 보관" });
  }
  if (ANNEX_DATA.includes(roomId) && !has(got, roomId) && !has(done, `data:${roomId}`)) {
    actions.push({ kind: "download", label: "데이터 다운로드" });
  }
  if (roomId === "spare" && !has(done, "spare-mag")) actions.push({ kind: "mag", label: "탄창 장전" });
  if (roomId === "hold" && !has(done, "hold-bolt")) actions.push({ kind: "bolt", label: "문 볼트" });
  if (roomId === "cool" && !has(done, "cool-valve")) actions.push({ kind: "valve", label: "냉각 밸브" });
  if (roomId === "filter" && !has(done, "filter-swap")) actions.push({ kind: "filters", label: "필터 교체" });
  if (roomId === "filter" && !has(done, "filter-flow")) actions.push({ kind: "flow", label: "유량 조절" });
  if (roomId === "archive" && !has(done, "archive-scan")) actions.push({ kind: "scan", label: "문서 스캔" });
  if (roomId === "settle" && !has(done, "settle-sludge")) actions.push({ kind: "sludge", label: "슬러지 배출" });
  if (roomId === "vent" && !has(done, "vent-fan")) actions.push({ kind: "fan", label: "팬 정렬" });
  if (roomId === "pump" && !has(done, "pump-leak")) actions.push({ kind: "leak", label: "누수 차단" });
  if (roomId === "kiln" && !has(done, "kiln-light")) actions.push({ kind: "ignite", label: "소각로 점화" });
  if (roomId === "kiln" && !has(done, "kiln-ash")) actions.push({ kind: "ash", label: "재 처리" });
  if (roomId === "watch" && !has(done, "watch-aim")) actions.push({ kind: "aim", label: "표적 조준" });
  if (roomId === "upper" && !has(done, "upper-pipe")) actions.push({ kind: "pipes", label: "배관 연결" });
  if (roomId === "upper" && !has(done, "upper-vent")) actions.push({ kind: "pressure", label: "압력 해제" });
  if (roomId === "drain" && !has(done, "drain-pump")) actions.push({ kind: "bilge", label: "배수" });
  if (roomId === "drain" && !has(done, "drain-grate")) actions.push({ kind: "grate", label: "배수구 청소" });
  if (roomId === "electrical") {
    const pending = DATA_ROOMS.concat(ANNEX_DATA).filter((id) => has(got, id) && !has(done, `data:${id}`));
    if (pending.length) actions.push({ kind: "upload", label: "데이터 업로드", pending });
  }
  return actions;
}

export function initMissions(handlers) {
  onDone = handlers.onDone;
  onDownload = handlers.onDownload;
  onSignal = handlers.onSignal || (() => {});
  onGrant = handlers.onGrant || (() => {});
  const closeBtn = $("mission-close");
  if (closeBtn) closeBtn.addEventListener("click", closeMission);
}

export function missionOpen() {
  return open;
}

export function showNote(title, text) {
  begin("기록");
  $("mission-title").textContent = title;
  $("mission-msg").textContent = "";
  const note = document.createElement("p");
  note.className = "mission-note";
  note.style.whiteSpace = "pre-wrap";
  note.textContent = text;
  $("mission-body").appendChild(note);
}

export function closeMission() {
  token += 1;
  open = false;
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  $("mission-overlay").classList.add("hidden");
  $("mission-body").innerHTML = "";
}

export function openRoomTasks(roomId, progress) {
  const actions = actionsFor(roomId, progress);
  if (!actions.length) return false;
  begin(roomTitle(roomId));
  if (actions.length === 1) run(actions[0], roomId);
  else menu(actions, roomId);
  return true;
}

function begin(kicker) {
  closeMission();
  open = true;
  $("mission-kicker").textContent = kicker;
  $("mission-title").textContent = "할 일";
  $("mission-msg").textContent = "";
  $("mission-overlay").classList.remove("hidden");
}

function menu(actions, roomId) {
  const body = $("mission-body");
  $("mission-msg").textContent = "할 일을 고르세요.";
  const row = document.createElement("div");
  row.className = "mission-row";
  for (const action of actions) {
    const el = button(action.label);
    el.addEventListener("click", () => {
      body.innerHTML = "";
      run(action, roomId);
    });
    row.appendChild(el);
  }
  body.appendChild(row);
}

function run(action, roomId) {
  const mine = token;
  const body = $("mission-body");
  const msg = $("mission-msg");
  $("mission-title").textContent = action.label;
  const succeed = (taskId) => {
    if (mine !== token || !open) return;
    msg.textContent = "완료.";
    const stamp = token;
    setTimeout(() => {
      if (stamp !== token) return;
      closeMission();
      if (action.signal) onSignal();
      else onDone(taskId);
    }, 1100);
  };
  if (action.kind === "download") return download(roomId, body, msg, mine);
  if (action.kind === "upload") return upload(action.pending, body, msg, mine);
  if (action.kind === "meteor") return meteors(body, msg, succeed, mine);
  if (action.kind === "trash") return garbage(body, msg, succeed, false);
  if (action.kind === "trash-link") return garbage(body, msg, succeed, true);
  if (action.kind === "ruby") return ruby(body, msg, succeed);
  if (action.kind === "shields") return shields(body, msg, succeed);
  if (action.kind === "oxygen") return oxygen(body, msg, succeed, roomId === "bedroom" ? "oxygen-bedroom" : "oxygen-supply1");
  if (action.kind === "mag") return dragOnto(body, msg, succeed, "spare-mag", "탄창을 총에 끌어 넣으세요.", "탄창", "총");
  if (action.kind === "bolt") return ordered(body, msg, succeed, "hold-bolt", "볼트를 1부터 누르세요.", ["1", "2", "3", "4"]);
  if (action.kind === "valve") return timing(body, msg, succeed, "cool-valve", "초록 구간에서 밸브를 맞추세요.");
  if (action.kind === "filters") return taps(body, msg, succeed, "filter-swap", "더러운 필터를 누르세요.", ["필터", "필터", "필터"], "교체");
  if (action.kind === "flow") return timing(body, msg, succeed, "filter-flow", "초록 구간에서 유량을 맞추세요.");
  if (action.kind === "scan") return ordered(body, msg, succeed, "archive-scan", "문서를 순서대로 스캔하세요.", ["1", "2", "3"]);
  if (action.kind === "sludge") return pullDown(body, msg, succeed, action.signal ? "" : "settle-sludge", "레버를 내려 침전물을 내보내세요.");
  if (action.kind === "fan") return timing(body, msg, succeed, "vent-fan", "초록 구간에서 팬을 맞추세요.");
  if (action.kind === "leak") return taps(body, msg, succeed, "pump-leak", "새는 이음새를 조이세요.", ["누수", "누수"], "잠금");
  if (action.kind === "ignite") return taps(body, msg, succeed, "kiln-light", "연료를 넣고 점화하세요.", ["연료", "점화"], "완료");
  if (action.kind === "ash") return dragOnto(body, msg, succeed, "kiln-ash", "재를 배출구로 끌어 넣으세요.", "재", "배출구");
  if (action.kind === "aim") return aim(body, msg, succeed, mine);
  if (action.kind === "pipes") return pipes(body, msg, succeed);
  if (action.kind === "pressure") return ordered(body, msg, succeed, "upper-vent", "밸브를 순서대로 여세요.", ["1", "2", "3"]);
  if (action.kind === "bilge") return taps(body, msg, succeed, "drain-pump", "펌프를 세 번 돌리세요.", ["펌프", "펌프", "펌프"], "가동");
  if (action.kind === "grate") return taps(body, msg, succeed, "drain-grate", "막힌 격자를 들어내세요.", ["격자", "격자", "격자"], "제거");
  if (action.kind === "voice") return voiceType(body, msg, succeed, action);
  if (action.kind === "print") return fingerPrint(body, msg, succeed, action.task);
  if (action.kind === "rage") return rageTry(body, msg, succeed, mine);
  if (action.kind === "cook") return cookPot(body, msg, succeed);
  if (action.kind === "dishes") return washDishes(body, msg, succeed);
  if (action.kind === "check") return ordered(body, msg, succeed, action.task, "부품을 순서대로 확인하세요.", ["총열", "탄창", "방아쇠"]);
  if (action.kind === "targets") return shootTargets(body, msg, succeed);
  if (action.kind === "vent-pressure") return pullDown(body, msg, succeed, action.task, "밸브를 끝까지 내려 압력을 빼세요.");
  if (action.kind === "mash") return mashKeys(body, msg, succeed, action.task);
  if (action.kind === "pass") return passCode(body, msg, succeed);
  if (action.kind === "lab") return waitBar(body, msg, succeed, action.task, 5000, "샘플이 반응하는 중이다.");
  if (action.kind === "record") return waitBar(body, msg, succeed, action.task, 800, "기록을 가방에 넣는다.");
  if (action.kind === "gym") return gymSet(body, msg, mine);
  if (action.kind === "supply") return supplyCrate(roomId, body, msg);
}

function supplyCrate(roomId, body, msg) {
  msg.textContent = "20초마다 한 번 받는다.";
  const go = button("받기");
  go.addEventListener("click", () => {
    onGrant(`supply:${roomId}`);
    closeMission();
  });
  body.appendChild(go);
}

export function openSediment() {
  begin("침전조");
  run({ kind: "sludge", label: "침전물 신호 닫기", signal: true }, "settle");
}

function button(label) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "mission-btn";
  el.textContent = label;
  return el;
}

function download(roomId, body, msg, mine) {
  msg.textContent = "받는 중입니다.";
  const bar = meter(body);
  const started = performance.now();
  const tick = (now) => {
    if (mine !== token) return;
    const p = Math.min(1, (now - started) / 2200);
    bar.style.width = `${p * 100}%`;
    if (p < 1) {
      raf = requestAnimationFrame(tick);
      return;
    }
    msg.textContent = "받았다. 전기실에서 올려라.";
    const stamp = token;
    setTimeout(() => {
      if (stamp !== token) return;
      closeMission();
      onDownload(roomId);
    }, 400);
  };
  raf = requestAnimationFrame(tick);
}

function upload(pending, body, msg, mine) {
  msg.textContent = `${pending.length}개 올리는 중.`;
  const bar = meter(body);
  const list = document.createElement("p");
  list.className = "mission-note";
  list.textContent = pending.map((id) => roomTitle(id)).join(", ");
  body.appendChild(list);
  const started = performance.now();
  const total = pending.length * 900;
  let sent = 0;
  const tick = (now) => {
    if (mine !== token) return;
    const elapsed = now - started;
    bar.style.width = `${Math.min(100, (elapsed / total) * 100)}%`;
    const due = Math.min(pending.length, Math.floor(elapsed / 900));
    while (sent < due) {
      onDone(`data:${pending[sent]}`);
      sent += 1;
    }
    if (elapsed < total) {
      raf = requestAnimationFrame(tick);
      return;
    }
    onDone(pending.map((id) => `data:${id}`).join(","));
    msg.textContent = "업로드 완료.";
    const stamp = token;
    setTimeout(() => {
      if (stamp !== token) return;
      closeMission();
    }, 400);
  };
  raf = requestAnimationFrame(tick);
}

function meter(body) {
  const track = document.createElement("div");
  track.className = "data-track";
  const fill = document.createElement("div");
  fill.className = "data-fill";
  track.appendChild(fill);
  body.appendChild(track);
  return fill;
}

function meteors(body, msg, succeed, mine) {
  msg.textContent = "운석 20개를 맞추세요.";
  const canvas = document.createElement("canvas");
  canvas.className = "space-view";
  canvas.width = 560;
  canvas.height = 320;
  body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  const rocks = [];
  let hits = 0;
  let laser = null;
  const spawn = () => {
    const edge = Math.floor(Math.random() * 4);
    const rock = { r: 14 + Math.random() * 10, spin: Math.random() * 6 };
    if (edge === 0) {
      rock.x = Math.random() * 560;
      rock.y = -20;
    } else if (edge === 1) {
      rock.x = 580;
      rock.y = Math.random() * 260;
    } else if (edge === 2) {
      rock.x = Math.random() * 560;
      rock.y = 300;
    } else {
      rock.x = -20;
      rock.y = Math.random() * 260;
    }
    const tx = 180 + Math.random() * 200;
    const ty = 80 + Math.random() * 120;
    const d = Math.hypot(tx - rock.x, ty - rock.y) || 1;
    const speed = 0.18 + Math.random() * 0.1;
    rock.vx = ((tx - rock.x) / d) * speed;
    rock.vy = ((ty - rock.y) / d) * speed;
    rocks.push(rock);
  };
  const fire = (x, y) => {
    laser = { x, y, until: performance.now() + 140 };
  };
  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    fire(x, y);
    for (let i = rocks.length - 1; i >= 0; i--) {
      const rock = rocks[i];
      if (Math.hypot(rock.x - x, rock.y - y) <= rock.r + 8) {
        rocks.splice(i, 1);
        hits += 1;
        msg.textContent = `파괴 ${hits}/20`;
        if (hits >= 20) succeed("meteor");
        return;
      }
    }
  });
  let last = performance.now();
  const tick = (now) => {
    if (mine !== token) return;
    const dt = Math.min(32, now - last);
    last = now;
    if (rocks.length < 4 && hits < 20) spawn();
    ctx.fillStyle = "#070b16";
    ctx.fillRect(0, 0, 560, 320);
    ctx.fillStyle = "#d8e4ff";
    for (let i = 0; i < 28; i++) ctx.fillRect((i * 97) % 560, (i * 53) % 300, 2, 2);
    for (let i = rocks.length - 1; i >= 0; i--) {
      const rock = rocks[i];
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.spin += 0.01;
      if (rock.x < -40 || rock.x > 600 || rock.y < -40 || rock.y > 360) rocks.splice(i, 1);
      else {
        ctx.save();
        ctx.translate(rock.x, rock.y);
        ctx.rotate(rock.spin);
        ctx.fillStyle = "#8d7a68";
        ctx.beginPath();
        ctx.moveTo(rock.r, 0);
        ctx.lineTo(rock.r * 0.3, rock.r * 0.8);
        ctx.lineTo(-rock.r * 0.7, rock.r * 0.4);
        ctx.lineTo(-rock.r, -rock.r * 0.3);
        ctx.lineTo(-rock.r * 0.2, -rock.r);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.fillStyle = "#9fd0c8";
    ctx.fillRect(262, 292, 36, 18);
    if (laser && now < laser.until) {
      ctx.strokeStyle = "#d8fff4";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(280, 292);
      ctx.lineTo(laser.x, laser.y);
      ctx.stroke();
      ctx.fillStyle = "#eafff8";
      ctx.beginPath();
      ctx.arc(laser.x, laser.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

function garbage(body, msg, succeed, linked) {
  msg.textContent = linked ? "레버를 내리면 쓰레기가 창고로 갑니다." : "레버를 아래로 내리세요.";
  const wrap = document.createElement("div");
  wrap.className = linked ? "garbage linked" : "garbage";
  const track = document.createElement("div");
  track.className = "lever-track";
  const handle = document.createElement("div");
  handle.className = "lever-handle";
  track.appendChild(handle);
  const chute = document.createElement("div");
  chute.className = "chute";
  const mouth = document.createElement("div");
  mouth.className = "chute-mouth";
  mouth.textContent = "배출구";
  chute.appendChild(mouth);
  wrap.appendChild(track);
  if (linked) {
    const pipe = document.createElement("div");
    pipe.className = "pipe";
    const house = document.createElement("div");
    house.className = "warehouse";
    house.textContent = "창고";
    wrap.appendChild(pipe);
    wrap.appendChild(house);
    house.appendChild(mouth);
  } else {
    wrap.appendChild(chute);
  }
  body.appendChild(wrap);
  let dragging = false;
  const place = (clientY) => {
    const rect = track.getBoundingClientRect();
    const y = Math.max(0, Math.min(rect.height - 36, clientY - rect.top - 18));
    handle.style.top = `${y}px`;
    if (y > rect.height - 52) dump();
  };
  let dumped = false;
  const dump = () => {
    if (dumped) return;
    dumped = true;
    dragging = false;
    const outlet = linked ? wrap.querySelector(".warehouse") : mouth;
    for (let i = 0; i < 6; i++) {
      const bit = document.createElement("i");
      bit.className = linked ? "trash-bit along" : "trash-bit";
      bit.style.animationDelay = `${i * 0.08}s`;
      outlet.appendChild(bit);
    }
    msg.textContent = linked ? "쓰레기가 창고로 빠졌다." : "쓰레기가 배출구로 나왔다.";
    succeed(linked ? "cafeteria" : "garden-trash");
  };
  handle.addEventListener("pointerdown", (e) => {
    dragging = true;
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener("pointermove", (e) => {
    if (dragging) place(e.clientY);
  });
  handle.addEventListener("pointerup", () => {
    dragging = false;
  });
}

function ruby(body, msg, succeed) {
  msg.textContent = "루비를 보관함으로 끌어 넣으세요.";
  const stage = document.createElement("div");
  stage.className = "ruby-stage";
  const gem = document.createElement("div");
  gem.className = "ruby";
  gem.textContent = "루비";
  const safe = document.createElement("div");
  safe.className = "safe";
  safe.textContent = "보관함";
  stage.appendChild(gem);
  stage.appendChild(safe);
  body.appendChild(stage);
  let dragging = false;
  gem.addEventListener("pointerdown", (e) => {
    dragging = true;
    gem.setPointerCapture(e.pointerId);
  });
  gem.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const rect = stage.getBoundingClientRect();
    gem.style.left = `${e.clientX - rect.left - 28}px`;
    gem.style.top = `${e.clientY - rect.top - 22}px`;
  });
  const drop = () => {
    if (!dragging) return;
    dragging = false;
    const a = gem.getBoundingClientRect();
    const b = safe.getBoundingClientRect();
    const cx = a.left + a.width / 2;
    const cy = a.top + a.height / 2;
    if (cx > b.left && cx < b.right && cy > b.top && cy < b.bottom) {
      gem.remove();
      safe.textContent = "보관됨";
      safe.classList.add("full");
      msg.textContent = "루비를 넣었다.";
      succeed("cafeteria");
    }
  };
  gem.addEventListener("pointerup", drop);
  gem.addEventListener("pointercancel", () => {
    dragging = false;
  });
}

function shields(body, msg, succeed) {
  msg.textContent = "빨간 육각형을 눌러 하얗게 바꾸세요.";
  const grid = document.createElement("div");
  grid.className = "hex-grid";
  let left = 8;
  for (let i = 0; i < 8; i++) {
    const hex = document.createElement("button");
    hex.type = "button";
    hex.className = "hex";
    hex.addEventListener("click", () => {
      if (hex.classList.contains("lit")) return;
      hex.classList.add("lit");
      left -= 1;
      if (left === 0) lightHull();
    });
    grid.appendChild(hex);
  }
  const hull = document.createElement("div");
  hull.className = "hull";
  hull.innerHTML = "<i></i><i></i><i></i><i></i><i></i><i></i>";
  body.appendChild(grid);
  body.appendChild(hull);
  const lightHull = () => {
    msg.textContent = "함선 바깥 전등이 켜진다.";
    hull.classList.add("on");
    succeed("shields");
  };
}

function oxygen(body, msg, succeed, taskId) {
  msg.textContent = "산소통 세 개의 밸브를 여세요.";
  const row = document.createElement("div");
  row.className = "mission-row";
  let left = 3;
  for (let i = 0; i < 3; i++) {
    const tank = document.createElement("button");
    tank.type = "button";
    tank.className = "canister";
    tank.textContent = "산소";
    tank.addEventListener("click", () => {
      if (tank.disabled) return;
      tank.disabled = true;
      tank.classList.add("vent");
      tank.textContent = "비움";
      left -= 1;
      msg.textContent = left ? "기체가 빠진다." : "산소통이 비었다.";
      if (left === 0) succeed(taskId);
    });
    row.appendChild(tank);
  }
  body.appendChild(row);
}

function taps(body, msg, succeed, taskId, hint, labels, after) {
  msg.textContent = hint;
  const row = document.createElement("div");
  row.className = "mission-row";
  let left = labels.length;
  for (const label of labels) {
    const el = button(label);
    el.addEventListener("click", () => {
      if (el.disabled) return;
      el.disabled = true;
      el.textContent = after;
      left -= 1;
      if (left === 0) succeed(taskId);
    });
    row.appendChild(el);
  }
  body.appendChild(row);
}

function ordered(body, msg, succeed, taskId, hint, labels) {
  msg.textContent = hint;
  const row = document.createElement("div");
  row.className = "mission-row";
  let step = 0;
  const buttons = labels.map((label) => button(label));
  const paint = () => {
    buttons.forEach((el, i) => {
      el.disabled = i !== step;
      el.textContent = i < step ? "완료" : labels[i];
    });
  };
  buttons.forEach((el, i) => {
    el.addEventListener("click", () => {
      if (i !== step) {
        step = 0;
        msg.textContent = "순서가 어긋났다.";
        paint();
        return;
      }
      step += 1;
      if (step >= labels.length) succeed(taskId);
      else paint();
    });
    row.appendChild(el);
  });
  body.appendChild(row);
  paint();
}

function timing(body, msg, succeed, taskId, hint) {
  msg.textContent = hint;
  const track = document.createElement("div");
  track.className = "data-track";
  track.style.position = "relative";
  track.style.height = "28px";
  const zone = document.createElement("div");
  zone.style.cssText = "position:absolute;left:38%;width:24%;top:0;bottom:0;background:#2f6b45;";
  const knob = document.createElement("div");
  knob.style.cssText = "position:absolute;top:0;width:10px;height:100%;background:#f4efe4;";
  track.append(zone, knob);
  const press = button("맞추기");
  body.append(track, press);
  let p = 0;
  let dir = 1;
  const tick = () => {
    if (!open) return;
    p += dir * 0.01;
    if (p >= 1 || p <= 0) dir *= -1;
    knob.style.left = `calc(${p * 100}% - 5px)`;
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  press.addEventListener("click", () => {
    if (p >= 0.38 && p <= 0.62) succeed(taskId);
    else msg.textContent = "구간을 벗어났다.";
  });
}

function dragOnto(body, msg, succeed, taskId, hint, itemLabel, slotLabel) {
  msg.textContent = hint;
  const stage = document.createElement("div");
  stage.className = "ruby-stage";
  const item = document.createElement("div");
  item.className = "ruby";
  item.textContent = itemLabel;
  const slot = document.createElement("div");
  slot.className = "safe";
  slot.textContent = slotLabel;
  stage.append(item, slot);
  body.appendChild(stage);
  let dragging = false;
  item.addEventListener("pointerdown", (e) => {
    dragging = true;
    item.setPointerCapture(e.pointerId);
  });
  item.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const rect = stage.getBoundingClientRect();
    item.style.left = `${e.clientX - rect.left - 28}px`;
    item.style.top = `${e.clientY - rect.top - 22}px`;
  });
  const drop = () => {
    if (!dragging) return;
    dragging = false;
    const a = item.getBoundingClientRect();
    const b = slot.getBoundingClientRect();
    const cx = a.left + a.width / 2;
    const cy = a.top + a.height / 2;
    if (cx > b.left && cx < b.right && cy > b.top && cy < b.bottom) {
      item.remove();
      slot.textContent = "완료";
      slot.classList.add("full");
      succeed(taskId);
    }
  };
  item.addEventListener("pointerup", drop);
  item.addEventListener("pointercancel", () => {
    dragging = false;
  });
}

function pullDown(body, msg, succeed, taskId, hint) {
  msg.textContent = hint;
  const wrap = document.createElement("div");
  wrap.className = "garbage";
  const track = document.createElement("div");
  track.className = "lever-track";
  const handle = document.createElement("div");
  handle.className = "lever-handle";
  track.appendChild(handle);
  wrap.appendChild(track);
  body.appendChild(wrap);
  let dragging = false;
  let dumped = false;
  const place = (clientY) => {
    const rect = track.getBoundingClientRect();
    const y = Math.max(0, Math.min(rect.height - 36, clientY - rect.top - 18));
    handle.style.top = `${y}px`;
    if (y > rect.height - 52) dump();
  };
  const dump = () => {
    if (dumped) return;
    dumped = true;
    dragging = false;
    succeed(taskId);
  };
  handle.addEventListener("pointerdown", (e) => {
    dragging = true;
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener("pointermove", (e) => {
    if (dragging) place(e.clientY);
  });
  handle.addEventListener("pointerup", () => {
    dragging = false;
  });
}

function aim(body, msg, succeed, mine) {
  msg.textContent = "표적을 십자에 맞추세요.";
  const canvas = document.createElement("canvas");
  canvas.className = "space-view";
  canvas.width = 560;
  canvas.height = 320;
  body.appendChild(canvas);
  const g = canvas.getContext("2d");
  const target = { x: 120 + Math.random() * 320, y: 70 + Math.random() * 160 };
  let cross = { x: 80, y: 240 };
  const draw = () => {
    if (mine !== token) return;
    g.fillStyle = "#101820";
    g.fillRect(0, 0, 560, 320);
    g.strokeStyle = "#d7e2ea";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cross.x - 16, cross.y);
    g.lineTo(cross.x + 16, cross.y);
    g.moveTo(cross.x, cross.y - 16);
    g.lineTo(cross.x, cross.y + 16);
    g.stroke();
    g.fillStyle = "#e23b3b";
    g.beginPath();
    g.arc(target.x, target.y, 10, 0, Math.PI * 2);
    g.fill();
    raf = requestAnimationFrame(draw);
  };
  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    cross = {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  });
  canvas.addEventListener("pointerdown", () => {
    if (Math.hypot(cross.x - target.x, cross.y - target.y) <= 22) succeed("watch-aim");
    else msg.textContent = "빗나갔다.";
  });
  raf = requestAnimationFrame(draw);
}

function pipes(body, msg, succeed) {
  msg.textContent = "같은 색을 이으세요.";
  const colors = [
    { id: "red", hex: "#d64545" },
    { id: "blue", hex: "#3d74d6" },
    { id: "yellow", hex: "#e0b341" },
  ];
  const right = [...colors].sort(() => Math.random() - 0.5);
  const row = document.createElement("div");
  row.className = "mission-row";
  let picked = null;
  let leftCount = 0;
  const linked = new Set();
  for (const color of colors) {
    const el = button("");
    el.style.background = color.hex;
    el.addEventListener("click", () => {
      picked = color.id;
      msg.textContent = "오른쪽 같은 색을 누르세요.";
    });
    row.appendChild(el);
  }
  for (const color of right) {
    const el = button("");
    el.style.background = color.hex;
    el.addEventListener("click", () => {
      if (!picked) return;
      if (picked === color.id && !linked.has(color.id)) {
        linked.add(color.id);
        leftCount += 1;
        el.disabled = true;
        msg.textContent = "연결되었다.";
        if (leftCount === colors.length) succeed("upper-pipe");
      } else msg.textContent = "색이 다르다.";
      picked = null;
    });
    row.appendChild(el);
  }
  body.appendChild(row);
}

const SAMPLE_NAME = {
  "s2-reactor": "원자로",
  "s2-armory": "무기고",
  "s2-cafe": "식당",
  "s2-dock": "도킹장",
  "s2-prep": "선착준비실",
  "s2-supply1": "보급소 1",
  "s2-supply2": "보급소 2",
  "s2-execute": "사형장",
  "s2-gym": "헬스장",
  "s2-supply3": "보급소 3",
  "s2-pier": "선착장",
  "s2-elec": "전기실",
};

export const SAMPLE_DATA = ["s2-armory", "s2-cafe", "s2-dock", "s2-supply1", "s2-supply2", "s2-execute", "s2-gym", "s2-supply3", "s2-pier"];

const VOICE = {
  "s2-execute": "사형장의 기록은 지워졌다. 샘플을 옮긴 사람은 이름을 남기지 않았다.",
  "s2-cafe": "식당의 냄비는 아직 따뜻하다. 누군가 밤사이에 음식을 끓였다.",
  "s2-gym": "헬스장의 바닥에는 젖은 발자국이 실험실 쪽으로 이어져 있다.",
  "s2-supply1": "보급소의 장부에서 에코샘플 한 병이 비어 있다.",
  "s2-supply2": "두 번째 보급소의 문은 아주 짧은 말로만 열린다.",
  "s2-supply3": "세 번째 보급소의 배양기는 아직 돌아가고 있다.",
};

export const SAMPLE_TASKS = [
  ...SAMPLE_DATA.map((id) => ({ id: `data:${id}`, name: SAMPLE_NAME[id], title: "에코 샘플 올리기" })),
  { id: "s2-voice-execute", name: "사형장", title: "음성 인식" },
  { id: "s2-voice-cafe", name: "식당", title: "음성 인식" },
  { id: "s2-voice-gym", name: "헬스장", title: "음성 인식" },
  { id: "s2-voice-s1", name: "보급소 1", title: "음성 인식" },
  { id: "s2-voice-s2", name: "보급소 2", title: "음성 인식" },
  { id: "s2-voice-s3", name: "보급소 3", title: "음성 인식" },
  { id: "s2-print-arm", name: "무기고", title: "지문 인식" },
  { id: "s2-print-dock", name: "도킹장", title: "지문 인식" },
  { id: "s2-print-prep", name: "선착준비실", title: "지문 인식" },
  { id: "s2-rage", name: "원자로", title: "광폭화" },
  { id: "s2-cook", name: "식당", title: "음식 제조" },
  { id: "s2-dishes", name: "식당", title: "그릇 닦기" },
  { id: "s2-check", name: "무기고", title: "무기 점검" },
  { id: "s2-targets", name: "무기고", title: "사격 훈련" },
  { id: "s2-pressure", name: "도킹장", title: "압력 풀기" },
  { id: "s2-mash", name: "선착준비실", title: "300자 입력" },
  { id: "s2-book", name: "보급소 1", title: "기록 확인" },
  { id: "s2-pass", name: "보급소 2", title: "비밀번호" },
  { id: "s2-lab", name: "보급소 3", title: "샘플 실험" },
  { id: "s2-gym", name: "헬스장", title: "운동" },
];

export const SAMPLE_ROOM_TASKS = {
  "s2-reactor": ["s2-rage"],
  "s2-armory": ["s2-print-arm", "s2-check", "s2-targets", "data:s2-armory"],
  "s2-cafe": ["s2-voice-cafe", "s2-cook", "s2-dishes", "data:s2-cafe"],
  "s2-dock": ["s2-print-dock", "s2-pressure", "data:s2-dock"],
  "s2-prep": ["s2-print-prep", "s2-mash"],
  "s2-supply1": ["s2-voice-s1", "s2-book", "data:s2-supply1"],
  "s2-supply2": ["s2-voice-s2", "s2-pass", "data:s2-supply2"],
  "s2-execute": ["s2-voice-execute", "data:s2-execute"],
  "s2-gym": ["s2-voice-gym", "s2-gym", "data:s2-gym"],
  "s2-supply3": ["s2-voice-s3", "s2-lab", "data:s2-supply3"],
  "s2-pier": ["data:s2-pier"],
  "s2-elec": [],
};

function sampleActions(roomId, progress) {
  const done = progress?.done || [];
  const got = progress?.got || [];
  const actions = [];
  const absent = (id) => !done.includes(id);
  if (SAMPLE_DATA.includes(roomId) && !got.includes(roomId) && absent(`data:${roomId}`)) {
    actions.push({ kind: "download", label: "에코 샘플 다운로드" });
  }
  if (roomId === "s2-elec") {
    const pending = SAMPLE_DATA.filter((id) => got.includes(id) && absent(`data:${id}`));
    if (pending.length) actions.push({ kind: "upload", label: "에코 샘플 올리기", pending });
  }
  if (VOICE[roomId]) {
    const id = {
      "s2-execute": "s2-voice-execute",
      "s2-cafe": "s2-voice-cafe",
      "s2-gym": "s2-voice-gym",
      "s2-supply1": "s2-voice-s1",
      "s2-supply2": "s2-voice-s2",
      "s2-supply3": "s2-voice-s3",
    }[roomId];
    if (absent(id)) actions.push({ kind: "voice", label: "음성 인식", task: id, line: VOICE[roomId] });
  }
  if (roomId === "s2-armory" && absent("s2-print-arm")) actions.push({ kind: "print", label: "지문 인식", task: "s2-print-arm" });
  if (roomId === "s2-dock" && absent("s2-print-dock")) actions.push({ kind: "print", label: "지문 인식", task: "s2-print-dock" });
  if (roomId === "s2-prep" && absent("s2-print-prep")) actions.push({ kind: "print", label: "지문 인식", task: "s2-print-prep" });
  if (roomId === "s2-reactor" && absent("s2-rage")) actions.push({ kind: "rage", label: "광폭화 시도" });
  if (roomId === "s2-cafe" && absent("s2-cook")) actions.push({ kind: "cook", label: "음식 제조" });
  if (roomId === "s2-cafe" && absent("s2-dishes")) actions.push({ kind: "dishes", label: "더러운 그릇 닦기" });
  if (roomId === "s2-armory" && absent("s2-check")) actions.push({ kind: "check", label: "무기 점검", task: "s2-check" });
  if (roomId === "s2-armory" && absent("s2-targets")) actions.push({ kind: "targets", label: "과녁 3개 맞추기" });
  if (roomId === "s2-dock" && absent("s2-pressure")) actions.push({ kind: "vent-pressure", label: "압력 풀기", task: "s2-pressure" });
  if (roomId === "s2-prep" && absent("s2-mash")) actions.push({ kind: "mash", label: "300자 치기", task: "s2-mash" });
  if (roomId === "s2-supply1" && absent("s2-book")) actions.push({ kind: "record", label: "기록 확인", task: "s2-book" });
  if (roomId === "s2-supply2" && absent("s2-pass")) actions.push({ kind: "pass", label: "비밀번호 입력" });
  if (roomId === "s2-supply3" && absent("s2-lab")) actions.push({ kind: "lab", label: "샘플 실험", task: "s2-lab" });
  if (roomId === "s2-gym" && absent("s2-gym")) actions.push({ kind: "gym", label: "운동하기" });
  if (roomId === "s2-supply1" || roomId === "s2-supply2" || roomId === "s2-supply3") {
    actions.push({ kind: "supply", label: "보급 받기" });
  }
  return actions;
}

function waitBar(body, msg, succeed, taskId, ms, label) {
  msg.textContent = label;
  const bar = meter(body);
  const started = performance.now();
  const tick = (now) => {
    if (!open) return;
    const p = Math.min(1, (now - started) / ms);
    bar.style.width = `${p * 100}%`;
    if (p < 1) {
      raf = requestAnimationFrame(tick);
      return;
    }
    succeed(taskId);
  };
  raf = requestAnimationFrame(tick);
}

function voiceType(body, msg, succeed, action) {
  msg.textContent = "아래 문장을 그대로 치세요.";
  const line = document.createElement("p");
  line.className = "mission-note";
  line.textContent = action.line;
  const input = document.createElement("textarea");
  input.className = "mission-note";
  input.rows = 3;
  input.style.width = "100%";
  const go = button("확인");
  go.addEventListener("click", () => {
    const fold = (s) => s.replace(/\s/g, "");
    if (fold(input.value) === fold(action.line)) succeed(action.task);
    else msg.textContent = "문장이 다르다.";
  });
  body.append(line, input, go);
}

function fingerPrint(body, msg, succeed, taskId) {
  msg.textContent = "WASD로 손가락을 칸 안에 1초 두세요.";
  const stage = document.createElement("div");
  stage.style.position = "relative";
  stage.style.height = "220px";
  stage.style.background = "#1b140f";
  stage.style.marginTop = "8px";
  const pad = document.createElement("div");
  pad.style.position = "absolute";
  pad.style.width = "54px";
  pad.style.height = "70px";
  pad.style.border = "2px solid #e2c14a";
  pad.style.left = `${40 + Math.random() * 180}px`;
  pad.style.top = `${30 + Math.random() * 90}px`;
  const finger = document.createElement("div");
  finger.style.position = "absolute";
  finger.style.width = "22px";
  finger.style.height = "28px";
  finger.style.borderRadius = "12px";
  finger.style.background = "#d7c4a3";
  finger.style.left = "16px";
  finger.style.top = "16px";
  stage.append(pad, finger);
  body.appendChild(stage);
  let x = 16;
  let y = 16;
  let held = 0;
  let last = performance.now();
  const tick = (now) => {
    if (!open) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (keysHeld("KeyA")) x -= 140 * dt;
    if (keysHeld("KeyD")) x += 140 * dt;
    if (keysHeld("KeyW")) y -= 140 * dt;
    if (keysHeld("KeyS")) y += 140 * dt;
    x = Math.max(0, Math.min(300, x));
    y = Math.max(0, Math.min(180, y));
    finger.style.left = `${x}px`;
    finger.style.top = `${y}px`;
    const pr = pad.getBoundingClientRect();
    const fr = finger.getBoundingClientRect();
    const inside = fr.left > pr.left && fr.right < pr.right && fr.top > pr.top && fr.bottom < pr.bottom;
    held = inside ? held + dt : 0;
    msg.textContent = inside ? "그대로 두세요." : "WASD로 칸 안에 넣으세요.";
    if (held >= 1) {
      succeed(taskId);
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

function keysHeld(code) {
  return typeof window !== "undefined" && window.__tenKeys ? window.__tenKeys.has(code) : false;
}

function rageTry(body, msg, succeed, mine) {
  msg.textContent = "성공 확률은 반이다. 실패하면 피해 50, 5초 뒤 다시.";
  const go = button("광폭화");
  let ready = 0;
  go.addEventListener("click", () => {
    if (mine !== token) return;
    if (performance.now() < ready) {
      msg.textContent = `${Math.ceil((ready - performance.now()) / 1000)}초 남았다.`;
      return;
    }
    if (Math.random() < 0.5) succeed("s2-rage");
    else {
      ready = performance.now() + 5000;
      onGrant("rage-fail");
      msg.textContent = "실패했다. 5초 뒤에 다시.";
    }
  });
  body.appendChild(go);
}

function cookPot(body, msg, succeed) {
  msg.textContent = "재료를 모두 넣은 뒤 끓이세요.";
  const need = ["면", "소스", "고기"];
  const have = new Set();
  const row = document.createElement("div");
  row.className = "mission-row";
  for (const name of need) {
    const el = button(name);
    el.addEventListener("click", () => {
      have.add(name);
      el.disabled = true;
      msg.textContent = `${name}을 냄비에 넣었다.`;
    });
    row.appendChild(el);
  }
  const boil = button("끓이기");
  boil.addEventListener("click", () => {
    if (have.size < need.length) {
      msg.textContent = "재료가 부족하다.";
      return;
    }
    succeed("s2-cook");
  });
  body.append(row, boil);
}

function washDishes(body, msg, succeed) {
  msg.textContent = "더러운 그릇을 모두 닦으세요.";
  let left = 3;
  const row = document.createElement("div");
  row.className = "mission-row";
  for (let i = 0; i < 3; i++) {
    const el = button("더러운 그릇");
    el.addEventListener("click", () => {
      if (el.disabled) return;
      el.disabled = true;
      el.textContent = "깨끗하다";
      left -= 1;
      if (!left) succeed("s2-dishes");
    });
    row.appendChild(el);
  }
  body.appendChild(row);
}

function shootTargets(body, msg, succeed) {
  msg.textContent = "과녁 3개를 누르세요.";
  let left = 3;
  const stage = document.createElement("div");
  stage.style.position = "relative";
  stage.style.height = "180px";
  for (let i = 0; i < 3; i++) {
    const el = button("과녁");
    el.style.position = "absolute";
    el.style.left = `${20 + i * 110}px`;
    el.style.top = `${30 + (i % 2) * 60}px`;
    el.addEventListener("click", () => {
      if (el.disabled) return;
      el.disabled = true;
      left -= 1;
      if (!left) succeed("s2-targets");
    });
    stage.appendChild(el);
  }
  body.appendChild(stage);
}

function mashKeys(body, msg, succeed, taskId) {
  msg.textContent = "아무 키나 300번.";
  let n = 0;
  const onKey = (e) => {
    if (!open || e.key === "Escape") return;
    n += 1;
    msg.textContent = `${n}/300`;
    if (n >= 300) {
      window.removeEventListener("keydown", onKey);
      succeed(taskId);
    }
  };
  window.addEventListener("keydown", onKey);
  body.appendChild(document.createElement("p"));
}

function passCode(body, msg, succeed) {
  msg.textContent = "비밀번호를 치세요. 아주 짧은 두 글자.";
  const input = document.createElement("input");
  input.className = "mission-note";
  input.maxLength = 12;
  const go = button("확인");
  go.addEventListener("click", () => {
    if (input.value.trim() === "아이") succeed("s2-pass");
    else msg.textContent = "비밀번호가 아니다.";
  });
  body.append(input, go);
}

function gymSet(body, msg, mine) {
  msg.textContent = "운동한다. 여럿이면 두 명 이상이 해야 끝난다.";
  const bar = meter(body);
  const started = performance.now();
  const tick = (now) => {
    if (mine !== token) return;
    const p = Math.min(1, (now - started) / 6000);
    bar.style.width = `${p * 100}%`;
    if (p < 1) {
      raf = requestAnimationFrame(tick);
      return;
    }
    onGrant("gym");
    msg.textContent = "운동을 마쳤다.";
    const stamp = token;
    setTimeout(() => {
      if (stamp !== token) return;
      closeMission();
    }, 700);
  };
  raf = requestAnimationFrame(tick);
}
