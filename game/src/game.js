// PEARL REEF — outswim the tide. A big orange fish, a shell key, a clam gate,
// pearls, jellyfish, currents, whirlpools — and a rising tide that floods the
// reef row by row from the bottom. Six hand-made reefs, keyboard + mouse.
"use strict";
const cv = document.getElementById("game"), ctx = cv.getContext("2d");
const W = 1280, H = 720;
const BX = 16, BY = 16, BW = 856, BH = 688;      // reef board: fills the left 68%
const PX = 888, PW = 376;                        // compact, filled side panel
const LEVELS = window.PEARL_LEVELS;
const params = new URLSearchParams(location.search);
const shot = params.get("shot");   // ?shot=cover|play|portal|win = screenshot scenes

let levelIdx = 0, grid = [], cols = 0, rows = 0, cw = 0, ch = 0;
let start = {x:1,y:1}, exit = {x:1,y:1}, keyPos = null, gatePos = null;
let hero = {x:1,y:1,dir:1}, trail = [], visited = new Set(), pearlsLeft = new Set();
let jellies = [], hasKey = false, gateOpen = false, won = false, allDone = false;
let moves = 0, pearls = 0, pearlsTotal = 0, elapsed = 0, timerOn = false, lastTick = 0;
let message = "", msgUntil = 0, swimQueue = [], swimAt = 0, jellyAt = 0, portalLock = false;
let soundOn = true, audio = null, animT = 0, buttons = [], stars = 0;
let tideRows = 0, tideClock = 0;   // flooded rows from the bottom; rises over time
const TIDE_EVERY = 8;              // seconds of swimming per flooded row
const key2 = (x,y) => x + "," + y;
const cell = (x,y) => (grid[y] && grid[y][x]) || "#";
const hash = (x,y,n) => { let h = (x*374761393 + y*668265263 + n*974711) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0; return ((h ^ (h >> 16)) >>> 0) / 4294967295; };
const fmt = s => Math.floor(s/60) + ":" + String(Math.floor(s%60)).padStart(2,"0");
const best = () => { try { return JSON.parse(localStorage.getItem("pearlReefBest") || "{}"); }
  catch(e) { return {}; } };

function blip(freq, dur, type, vol) {
  if (!soundOn) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type || "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.08, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + (dur || 0.12));
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + (dur || 0.12));
  } catch(e) { /* sound is a garnish, never a blocker */ }
}
function say(text) { message = text; msgUntil = performance.now() + 3400; }

function loadLevel(idx) {
  levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
  grid = LEVELS[levelIdx].grid; rows = grid.length; cols = grid[0].length;
  cw = BW / cols; ch = BH / rows;
  pearlsLeft = new Set(); jellies = []; visited = new Set(); trail = [];
  hasKey = gateOpen = won = allDone = timerOn = portalLock = false;
  moves = pearls = elapsed = stars = 0; swimQueue = [];
  tideRows = 0; tideClock = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const c = grid[y][x];
    if (c === "S") start = {x, y};
    if (c === "E") exit = {x, y};
    if (c === "K") keyPos = {x, y};
    if (c === "G") gatePos = {x, y};
    if (c === "o") pearlsLeft.add(key2(x, y));
    if (c === "J") jellies.push({x, y, dx: 1, home: {x, y}});
  }
  pearlsTotal = pearlsLeft.size;
  hero = {x: start.x, y: start.y, dir: 1};
  chart(hero.x, hero.y);
  say("Find the shell key, open the clam — outswim the tide!");
}
function chart(x, y) {           // the map fills as you go: this tile + neighbours
  for (const [dx,dy] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]])
    if (cell(x+dx, y+dy) !== "#") visited.add(key2(x+dx, y+dy));
}
function chartedPct() {
  let floor = 0; for (const row of grid) for (const c of row) if (c !== "#") floor++;
  return Math.round(100 * visited.size / floor);
}
function passable(x, y) {
  const c = cell(x, y);
  if (c === "#") return false;
  if (c === "G" && !hasKey && !gateOpen) return false;
  if (c === "E" && !gateOpen) return false;
  return true;
}
function bfsPath(from, to, forShot) {
  const prev = new Map([[key2(from.x,from.y), null]]), q = [{...from}];
  while (q.length) {
    const cur = q.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = cur.x+dx, ny = cur.y+dy, k = key2(nx,ny);
      if (prev.has(k)) continue;
      const ok = forShot ? cell(nx,ny) !== "#" && cell(nx,ny) !== "E" : passable(nx,ny);
      if (!ok) continue;
      prev.set(k, cur); q.push({x:nx, y:ny});
    }
  }
  if (!prev.has(key2(to.x,to.y))) return [];
  const path = []; let cur = {...to};
  while (cur) { path.unshift(cur); cur = prev.get(key2(cur.x,cur.y)); }
  return path.slice(1);
}
function chartRegion(targetPct) {  // deterministic explored region for screenshots
  const dist = new Map([[key2(start.x,start.y), 0]]), q = [{...start}];
  while (q.length) { const cur = q.shift();
    for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx=cur.x+dx, ny=cur.y+dy, k=key2(nx,ny);
      if (!dist.has(k) && cell(nx,ny) !== "#" && cell(nx,ny) !== "E") {
        dist.set(k, dist.get(key2(cur.x,cur.y)) + 1); q.push({x:nx,y:ny}); } } }
  let floor = 0; for (const row of grid) for (const c of row) if (c !== "#") floor++;
  const want = floor * targetPct / 100;
  const sorted = [...dist.entries()].sort((a,b) => a[1]-b[1]);
  visited = new Set(sorted.slice(0, Math.round(want)).map(e => e[0]));
  chart(hero.x, hero.y);
}

function arrive() {
  chart(hero.x, hero.y);
  trail.push({x: hero.x, y: hero.y});
  if (trail.length > 26) trail.shift();
  const c = cell(hero.x, hero.y), k = key2(hero.x, hero.y);
  if (c === "o" && pearlsLeft.has(k)) {
    pearlsLeft.delete(k); pearls++; blip(1180, .16, "sine", .09);
    say("Pearl collected!  " + pearls + " / " + pearlsTotal);
  }
  if (c === "K" && !hasKey) { hasKey = true; blip(760, .2, "triangle", .1);
    setTimeout(() => blip(1140, .22, "triangle", .1), 110);
    say("Shell key found! Swim to the clam gate."); }
  if (c === "G" && hasKey && !gateOpen) { gateOpen = true; blip(520, .3, "triangle", .11);
    say("The clam gate swings open — EXIT is yours!"); }
  if ((c === "A" || c === "B") && !portalLock) {
    portalLock = true;
    for (let y=0;y<rows;y++) for (let x=0;x<cols;x++)
      if (cell(x,y) === (c === "A" ? "B" : "A")) { hero.x = x; hero.y = y; }
    chart(hero.x, hero.y); trail.push({x:hero.x, y:hero.y});
    blip(340, .3, "sine", .1); say("Whirlpool! Spun across the reef.");
  }
  if (c !== "A" && c !== "B") portalLock = false;
  if (c === "E" && gateOpen && !won) winLevel();
  stingCheck();
}
function stingCheck() {
  if (won) return;
  for (const j of jellies) if (j.x === hero.x && j.y === hero.y) {
    elapsed += 5; hero.x = start.x; hero.y = start.y; swimQueue = [];
    chart(hero.x, hero.y); blip(180, .35, "sawtooth", .07);
    say("Jellyfish sting! +5s — back to the start.");
  }
}
function step(dx, dy) {
  if (won) return false;
  const nx = hero.x + dx, ny = hero.y + dy;
  if (dx) hero.dir = dx;
  if (!passable(nx, ny)) {
    if (cell(nx,ny) === "G") say("Locked clam! You need the golden shell key first.");
    blip(220, .07, "square", .04); return false;
  }
  hero.x = nx; hero.y = ny; moves++; timerOn = true;
  blip(620 + hash(nx,ny,7)*160, .05, "sine", .03);
  arrive();
  // currents shove you along, tile after tile
  let guard = 0;
  while (guard++ < 5 && !won) {
    const c = cell(hero.x, hero.y);
    const push = {">":[1,0], "<":[-1,0], "^":[0,-1], "v":[0,1]}[c];
    if (!push || !passable(hero.x+push[0], hero.y+push[1])) break;
    hero.x += push[0]; hero.y += push[1]; hero.dir = push[0] || hero.dir;
    blip(880, .08, "sine", .05); arrive();
    if (cell(hero.x,hero.y) === "A" || cell(hero.x,hero.y) === "B") break;
  }
  return true;
}
function winLevel() {
  won = true; timerOn = false;
  const par = LEVELS[levelIdx].par;
  stars = elapsed <= par ? 3 : elapsed <= par * 1.7 ? 2 : 1;
  allDone = levelIdx === LEVELS.length - 1;
  const b = best(), k = "lv" + levelIdx;
  if (!b[k] || elapsed < b[k]) { b[k] = Math.round(elapsed);
    try { localStorage.setItem("pearlReefBest", JSON.stringify(b)); } catch(e) {} }
  [660, 880, 1100, 1320].forEach((f,i) => setTimeout(() => blip(f, .25, "triangle", .1), i*130));
  say(allDone ? "You escaped the whole reef!" : "Escaped! Press N for the next reef.");
}
function moveJellies() {
  for (const j of jellies) {
    if (cell(j.x + j.dx, j.y) === "#" || cell(j.x + j.dx, j.y) === "G" ||
        cell(j.x + j.dx, j.y) === "E") j.dx *= -1;
    if (cell(j.x + j.dx, j.y) !== "#") j.x += j.dx;
  }
  stingCheck();
}
// The tide: while you swim it floods one more row from the bottom every
// TIDE_EVERY seconds. Caught in a flooded row when it rises, you are washed
// to the nearest dry tile and lose 3 seconds — forgiving, never fatal.
const tideTopRow = () => rows - Math.floor(tideRows);
function tickTide(dt) {
  if (!timerOn || won) return;
  tideClock += dt;
  const want = Math.min(rows - 2, Math.floor(tideClock / TIDE_EVERY));
  if (want <= Math.floor(tideRows)) { tideRows = Math.max(tideRows, tideClock / TIDE_EVERY); return; }
  tideRows = want;
  blip(240, .4, "sine", .1); setTimeout(() => blip(180, .45, "sine", .09), 140);
  if (hero.y >= tideTopRow()) {
    elapsed += 3; swimQueue = [];
    const dry = nearestDry();
    if (dry) { hero.x = dry.x; hero.y = dry.y; chart(hero.x, hero.y); }
    say("🌊 The tide caught you! +3s — washed up to dry sand.");
  } else say("🌊 The tide is coming in — " + tideRows + " rows flooded!");
}
function nearestDry() {   // BFS to the closest passable tile above the flood
  const prev = new Set([key2(hero.x, hero.y)]), q = [{x: hero.x, y: hero.y}];
  while (q.length) { const cur = q.shift();
    if (cur.y < tideTopRow() && cell(cur.x, cur.y) !== "E" && cell(cur.x, cur.y) !== "G") return cur;
    for (const [dx,dy] of [[0,-1],[1,0],[-1,0],[0,1]]) {
      const nx = cur.x+dx, ny = cur.y+dy, k = key2(nx, ny);
      if (!prev.has(k) && cell(nx, ny) !== "#" && cell(nx, ny) !== "E") {
        prev.add(k); q.push({x: nx, y: ny}); } } }
  return null;
}
const tidePct = () => Math.round(100 * Math.min(1, tideRows / Math.max(1, rows - 2)));

// ---------- drawing helpers ----------
function rr(x,y,w,h,r) { ctx.beginPath(); ctx.roundRect(x,y,w,h,r); }
function circ(x,y,r,fill) { ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.fillStyle = fill; ctx.fill(); }
function text(str,x,y,size,color,align,weight) {
  ctx.font = (weight||800) + " " + size + "px 'Trebuchet MS', Verdana, sans-serif";
  ctx.textAlign = align || "left"; ctx.textBaseline = "middle"; ctx.fillStyle = color;
  ctx.fillText(str,x,y);
}
const cx = x => BX + (x + .5) * cw, cy = y => BY + (y + .5) * ch;

function drawSand() {
  // flat pale sand — corridors must read instantly, even at thumbnail size.
  // No dots, stars, shells or bubbles on floor tiles; just a whisper of checker.
  const g = ctx.createLinearGradient(0,BY,0,BY+BH);
  g.addColorStop(0,"#fff6dc"); g.addColorStop(1,"#ffe9bb");
  ctx.fillStyle = g; rr(BX-6,BY-6,BW+12,BH+12,18); ctx.fill();
  for (let y=0;y<rows;y++) for (let x=0;x<cols;x++) {
    if (cell(x,y) === "#" || (x+y)%2===0) continue;
    ctx.fillStyle = "rgba(214,164,72,.07)";
    ctx.fillRect(BX+x*cw,BY+y*ch,cw,ch);
  }
}
function drawTide() {
  if (tideRows <= 0.02) return;
  const top = BY + BH - tideRows * ch;
  const g = ctx.createLinearGradient(0,top,0,BY+BH);
  g.addColorStop(0,"rgba(23,116,214,.52)"); g.addColorStop(1,"rgba(6,62,150,.78)");
  ctx.save(); rr(BX,BY,BW,BH,14); ctx.clip();
  ctx.fillStyle = g; ctx.fillRect(BX,top,BW,BY+BH-top);
  // foam edge riding the waterline
  ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath();
  for (let x=BX; x<=BX+BW; x+=14) {
    const y = top + Math.sin(x/46 + animT*2.2) * 3.2;
    x===BX ? ctx.moveTo(x,y) : ctx.lineTo(x,y);
  }
  ctx.stroke();
  ctx.strokeStyle = "rgba(190,235,255,.55)"; ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let x=BX; x<=BX+BW; x+=14) {
    const y = top + 13 + Math.sin(x/52 - animT*1.8) * 3;
    x===BX ? ctx.moveTo(x,y) : ctx.lineTo(x,y);
  }
  ctx.stroke();
  ctx.restore();
}
function drawShell(x,y,r,h) {
  ctx.save(); ctx.translate(x,y); ctx.rotate(h*2-1);
  ctx.fillStyle = h > .5 ? "#ffb3d9" : "#fff3f8";
  ctx.beginPath(); ctx.moveTo(0,r);
  for (let i=0;i<=5;i++){ const a=Math.PI*(i/5); ctx.lineTo(Math.cos(a)*r*1.25,-Math.sin(a)*r); }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle="rgba(200,90,140,.6)"; ctx.lineWidth=1.2;
  for (let i=1;i<5;i++){ const a=Math.PI*(i/5); ctx.beginPath(); ctx.moveTo(0,r*.8);
    ctx.lineTo(Math.cos(a)*r*1.15,-Math.sin(a)*r*.9); ctx.stroke(); }
  ctx.restore();
}
function drawStar(x,y,r,color) {
  ctx.save(); ctx.translate(x,y); ctx.rotate(.4); ctx.fillStyle=color; ctx.beginPath();
  for (let i=0;i<10;i++){ const a=i*Math.PI/5-Math.PI/2, rad=i%2?r*.48:r;
    ctx[i?"lineTo":"moveTo"](Math.cos(a)*rad,Math.sin(a)*rad); }
  ctx.closePath(); ctx.fill(); circ(0,0,r*.18,"rgba(255,255,255,.7)"); ctx.restore();
}
const CORALS = ["#ff5d8f","#ff7b54","#ff4d6d","#f4845f","#ff8fab"];
function drawCoral(x,y) {
  // solid deep-indigo block, clean rounded corners, ONE small coral accent
  // on some walls only — dark-on-cream so the maze reads at a glance.
  const px=BX+x*cw, py=BY+y*ch, h=hash(x,y,11);
  ctx.fillStyle = h>.5 ? "#2e2a72" : "#35307e";
  rr(px+1.5,py+1.5,cw-3,ch-3,10); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.14)";
  rr(px+5,py+4,cw-10,ch*.26,7); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,.22)";
  rr(px+5,py+ch*.74,cw-10,ch*.2,7); ctx.fill();
  if (h*2 > .8) {   // a single coral cluster perched on top, never covering the tile
    const bx=px+cw*(.3+hash(x,y,21)*.4), by=py+ch*.3;
    const c1=CORALS[Math.floor(hash(x,y,22)*CORALS.length)];
    circ(bx,by,cw*.17,c1);
    circ(bx+cw*.16,by+ch*.09,cw*.12,CORALS[Math.floor(hash(x,y,23)*CORALS.length)]);
    circ(bx-cw*.15,by+ch*.1,cw*.1,c1);
    circ(bx-cw*.05,by-ch*.07,cw*.05,"rgba(255,255,255,.65)");
  }
}
function drawCurrent(x,y,c) {
  const px=BX+x*cw, py=BY+y*ch;
  ctx.fillStyle="#19b5c9"; rr(px+2,py+2,cw-4,ch-4,8); ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.25)"; rr(px+2,py+2,cw-4,ch*.4,8); ctx.fill();
  const ang={">":0,"v":Math.PI/2,"<":Math.PI,"^":-Math.PI/2}[c];
  ctx.save(); ctx.translate(cx(x),cy(y)); ctx.rotate(ang);
  ctx.strokeStyle="#ffffff"; ctx.lineWidth=4; ctx.lineCap="round"; ctx.lineJoin="round";
  for (const off of [-cw*.18, cw*.1]) { ctx.beginPath();
    ctx.moveTo(off-cw*.1,-ch*.18); ctx.lineTo(off+cw*.12,0); ctx.lineTo(off-cw*.1,ch*.18); ctx.stroke(); }
  ctx.restore();
}
function drawWhirlpool(x,y) {
  const px=cx(x), py=cy(y);
  circ(px,py,cw*.46,"#0e7fb8"); circ(px,py,cw*.38,"#19b5c9");
  ctx.strokeStyle="#e8fbff"; ctx.lineWidth=3.4; ctx.lineCap="round";
  for (let i=0;i<3;i++){ ctx.beginPath();
    ctx.arc(px,py,cw*(.13+i*.11),animT*2.4+i*2.1,animT*2.4+i*2.1+3.6); ctx.stroke(); }
  circ(px,py,4,"#ffffff");
}
function drawPearl(x,y) {
  const px=cx(x), py=cy(y)+Math.sin(animT*3+x*2+y)*2;
  circ(px,py,cw*.4,"rgba(255,190,40,.28)");
  drawShell(px,py+cw*.2,cw*.36,.7);
  const g=ctx.createRadialGradient(px-4,py-6,2,px,py,cw*.3);
  g.addColorStop(0,"#ffffff"); g.addColorStop(.55,"#ffd6ec"); g.addColorStop(1,"#ef8fc0");
  circ(px,py-3,cw*.29,g);
  ctx.strokeStyle="#d98e00"; ctx.lineWidth=3;
  ctx.beginPath(); ctx.arc(px,py-3,cw*.29,0,7); ctx.stroke();
  circ(px-cw*.08,py-cw*.14,3.4,"#ffffff");
}
function drawKey(x,y) {
  const px=cx(x), py=cy(y)+Math.sin(animT*3.4)*2.5;
  circ(px,py,cw*.52,"rgba(255,200,40,.3)");
  ctx.save(); ctx.translate(px,py); ctx.rotate(-.5); ctx.scale(1.35,1.35);
  ctx.strokeStyle="#d98e00"; ctx.lineWidth=6.5; ctx.lineCap="round";
  ctx.beginPath(); ctx.moveTo(-cw*.05,0); ctx.lineTo(cw*.36,0); ctx.stroke();
  ctx.strokeStyle="#ffd23f"; ctx.lineWidth=3.4;
  ctx.beginPath(); ctx.moveTo(-cw*.05,-1.6); ctx.lineTo(cw*.36,-1.6); ctx.stroke();
  ctx.strokeStyle="#d98e00"; ctx.lineWidth=6;
  ctx.beginPath(); ctx.moveTo(cw*.23,0); ctx.lineTo(cw*.23,cw*.19);
  ctx.moveTo(cw*.36,0); ctx.lineTo(cw*.36,cw*.22); ctx.stroke();
  circ(-cw*.21,0,cw*.24,"#ffd23f"); circ(-cw*.21,0,cw*.13,"#fff6dc");
  ctx.strokeStyle="#b96f00"; ctx.lineWidth=3.4;
  ctx.beginPath(); ctx.arc(-cw*.21,0,cw*.24,0,7); ctx.stroke();
  ctx.restore();
  pill(px, py+ch*.44, "KEY", "#e8a100", 13);
}
function pill(x,y,label,bg,size) {
  ctx.font="900 "+size+"px 'Trebuchet MS',Verdana,sans-serif";
  const w=ctx.measureText(label).width+18;
  ctx.fillStyle=bg; rr(x-w/2,y-size*.78,w,size*1.56,size*.78); ctx.fill();
  ctx.strokeStyle="rgba(255,255,255,.85)"; ctx.lineWidth=2; ctx.stroke();
  text(label,x,y+1,size,"#ffffff","center",900);
}
function drawGate(x,y) {
  const px=cx(x), py=cy(y);
  circ(px,py,cw*.5,gateOpen?"rgba(60,220,140,.3)":"rgba(255,120,170,.26)");
  // giant clam: two ridged shells, pearl heart, bars while locked
  ctx.save(); ctx.translate(px,py);
  const open = gateOpen ? .55 : .1;
  for (const s of [-1,1]) {
    ctx.save(); ctx.rotate(s*open); ctx.scale(1,s);
    ctx.fillStyle = s<0 ? "#ff5d8f" : "#e83e6b";
    ctx.beginPath(); ctx.moveTo(-cw*.5,0);
    ctx.quadraticCurveTo(0,-ch*.58,cw*.5,0); ctx.quadraticCurveTo(0,ch*.16,-cw*.5,0);
    ctx.fill();
    ctx.strokeStyle="rgba(160,30,80,.55)"; ctx.lineWidth=2;
    for (let i=-2;i<=2;i++){ ctx.beginPath(); ctx.moveTo(i*cw*.16,0);
      ctx.quadraticCurveTo(i*cw*.2,-ch*.3,i*cw*.17,-ch*.4+Math.abs(i)*3); ctx.stroke(); }
    ctx.restore();
  }
  circ(0,0,cw*.17,"#ffffff"); circ(-4,-4,4,"#ffe9f4");
  ctx.restore();
  if (!gateOpen) { ctx.strokeStyle="#5b3a29"; ctx.lineWidth=4; ctx.lineCap="round";
    for (const off of [-.26,0,.26]){ ctx.beginPath();
      ctx.moveTo(px+off*cw,py-ch*.42); ctx.lineTo(px+off*cw,py+ch*.42); ctx.stroke(); } }
  pill(px-cw*.34, py-ch*.58, gateOpen ? "OPEN" : "GATE", gateOpen ? "#12a150" : "#c2255c", 13);
}
function drawExit() {
  const px=cx(exit.x), py=cy(exit.y);
  circ(px,py,cw*.62,"rgba(46,230,140,.5)");
  circ(px,py,cw*.48,"rgba(190,255,220,.75)");
  // treasure chest
  ctx.fillStyle="#8a5524"; rr(px-cw*.34,py-ch*.05,cw*.68,ch*.36,5); ctx.fill();
  ctx.fillStyle="#a96a2e"; ctx.beginPath();
  ctx.arc(px,py-ch*.05,cw*.34,Math.PI,0); ctx.fill();
  ctx.fillStyle="#ffd23f"; ctx.fillRect(px-4,py-ch*.38,8,ch*.68);
  circ(px,py+ch*.08,6,"#fff3b0");
  for (const [ox,oy] of [[-.3,-.28],[.3,-.24],[0,-.4]]) circ(px+ox*cw,py+oy*ch,5,"#ffd23f");
  // huge EXIT banner, drawn last so nothing ever covers it
  const bw2=124, bh2=38, bx2=Math.min(px+14, BX+BW-bw2/2-4), by2=py-ch*1.14;
  ctx.fillStyle="rgba(0,0,0,.28)"; rr(bx2-bw2/2+3,by2-bh2/2+4,bw2,bh2,19); ctx.fill();
  const g=ctx.createLinearGradient(0,by2-bh2/2,0,by2+bh2/2);
  g.addColorStop(0,"#2ee66b"); g.addColorStop(1,"#0d9e4f");
  ctx.fillStyle=g; rr(bx2-bw2/2,by2-bh2/2,bw2,bh2,19); ctx.fill();
  ctx.strokeStyle="#ffffff"; ctx.lineWidth=3.4; ctx.stroke();
  text("EXIT ➜", bx2, by2+1, 27, "#ffffff", "center", 900);
}
function drawJelly(j) {
  const px=cx(j.x), py=cy(j.y)+Math.sin(animT*3+j.home.x)*3;
  circ(px,py,cw*.44,"rgba(255,110,199,.22)");
  ctx.strokeStyle="#ff6ec7"; ctx.lineWidth=3.4; ctx.lineCap="round";
  for (let i=-2;i<=2;i++){ ctx.beginPath(); ctx.moveTo(px+i*cw*.13,py+ch*.08);
    ctx.quadraticCurveTo(px+i*cw*.13+Math.sin(animT*5+i)*5,py+ch*.3,
      px+i*cw*.13-Math.sin(animT*5+i)*4,py+ch*.46); ctx.stroke(); }
  ctx.fillStyle="#ff8fd4"; ctx.beginPath();
  ctx.arc(px,py+ch*.08,cw*.34,Math.PI,0); ctx.quadraticCurveTo(px,py+ch*.2,px-cw*.34,py+ch*.08);
  ctx.fill();
  circ(px-cw*.14,py-ch*.1,cw*.09,"rgba(255,255,255,.75)");
  circ(px-cw*.11,py-ch*.02,3.4,"#4a1042"); circ(px+cw*.11,py-ch*.02,3.4,"#4a1042");
  ctx.strokeStyle="#c2255c"; ctx.lineWidth=2; ctx.beginPath();
  ctx.arc(px,py+ch*.05,5,0.2,Math.PI-0.2); ctx.stroke();
}
function drawFish() {
  // simple golden-dot trail behind the hero
  trail.forEach((t,i) => {
    const a = .15 + .55*(i+1)/Math.max(1,trail.length);
    circ(cx(t.x), cy(t.y)+ch*.22, 3.5+5*(i+1)/trail.length, "rgba(240,160,0,"+a+")");
  });
  const px=cx(hero.x), py=cy(hero.y)+Math.sin(animT*4)*2.4, d=hero.dir;
  circ(px,py,cw*.56,"rgba(255,170,40,.22)");
  ctx.save(); ctx.translate(px,py); ctx.scale(d*1.48,1.48);
  const wag=Math.sin(animT*9)*.22;
  ctx.fillStyle="#f76707";                       // tail
  ctx.save(); ctx.translate(-cw*.34,0); ctx.rotate(wag);
  ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(-cw*.34,-ch*.34);
  ctx.lineTo(-cw*.26,0); ctx.lineTo(-cw*.34,ch*.34); ctx.closePath(); ctx.fill(); ctx.restore();
  const g=ctx.createLinearGradient(0,-ch*.4,0,ch*.4);   // big round body, ~1 cell
  g.addColorStop(0,"#ffa94d"); g.addColorStop(.55,"#ff922b"); g.addColorStop(1,"#f76707");
  ctx.fillStyle=g; ctx.beginPath(); ctx.ellipse(0,0,cw*.47,ch*.4,0,0,7); ctx.fill();
  ctx.fillStyle="#fff4e0"; ctx.beginPath();      // belly
  ctx.ellipse(cw*.06,ch*.18,cw*.34,ch*.2,0,0,Math.PI); ctx.fill();
  ctx.fillStyle="#e8590c";                        // stripes
  for (const ox of [-.14,.08]) { ctx.beginPath();
    ctx.ellipse(ox*cw,0,cw*.07,ch*.36,0,0,7); ctx.fill(); }
  ctx.fillStyle="#ffd8a8"; ctx.beginPath();       // side fin
  ctx.ellipse(-cw*.02,ch*.16,cw*.17,ch*.1,-.6+wag,0,7); ctx.fill();
  ctx.fillStyle="#f76707"; ctx.beginPath();       // top fin
  ctx.moveTo(-cw*.16,-ch*.34); ctx.quadraticCurveTo(cw*.05,-ch*.58,cw*.24,-ch*.32);
  ctx.quadraticCurveTo(cw*.02,-ch*.26,-cw*.16,-ch*.34); ctx.fill();
  circ(cw*.27,-ch*.1,cw*.13,"#ffffff");           // eye
  circ(cw*.31,-ch*.1,cw*.07,"#212529"); circ(cw*.34,-ch*.15,2.6,"#ffffff");
  ctx.strokeStyle="#a61e00"; ctx.lineWidth=2.6; ctx.lineCap="round";
  ctx.beginPath(); ctx.arc(cw*.4,ch*.06,5,.3,2.2); ctx.stroke();  // smile
  circ(cw*.2,ch*.1,5,"rgba(255,120,120,.65)");    // cheek
  ctx.restore();
}
function drawBoard() {
  // calm deep-water frame; the board itself stays clean and high-contrast
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,"#0d6ea8"); g.addColorStop(1,"#074e7d");
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  drawSand();
  drawTide();   // flood under walls/icons, so nothing important is ever hidden
  for (let y=0;y<rows;y++) for (let x=0;x<cols;x++) {
    const c=cell(x,y);
    if (c==="#") drawCoral(x,y);
    else if ("><^v".includes(c)) drawCurrent(x,y,c);
    else if (c==="A"||c==="B") drawWhirlpool(x,y);
  }
  pill(cx(start.x), cy(start.y)-ch*.34, "START", "#1971c2", 12);
  for (const k of pearlsLeft) { const [x,y]=k.split(",").map(Number); drawPearl(x,y); }
  if (keyPos && !hasKey) drawKey(keyPos.x, keyPos.y);
  if (gatePos) drawGate(gatePos.x, gatePos.y);
  for (const j of jellies) drawJelly(j);
  drawFish();
  if (tideRows >= 0.8) pill(BX+66, BY+BH-tideRows*ch+24, "🌊 TIDE ▲", "#0b5fc0", 14);
  drawExit();
  // objective ribbon over the top wall border
  ctx.fillStyle="rgba(4,47,74,.92)"; rr(BX+10,BY+8,528,34,17); ctx.fill();
  ctx.strokeStyle="rgba(255,255,255,.5)"; ctx.lineWidth=1.6; ctx.stroke();
  text("🗝 Shell key  →  clam gate  →  EXIT before the tide 🌊", BX+28, BY+26, 17, "#e8fbff");
}
function card(x,y,w,h,label,value,sub,color) {
  ctx.fillStyle="rgba(255,255,255,.10)"; rr(x,y,w,h,12); ctx.fill();
  ctx.strokeStyle="rgba(255,255,255,.22)"; ctx.lineWidth=1.4; ctx.stroke();
  text(label,x+w/2,y+16,12.5,"#a5e8ff","center",800);
  text(value,x+w/2,y+40,27,color||"#ffffff","center",900);
  if (sub) text(sub,x+w/2,y+h-13,12,"#cfefff","center",700);
}
function drawPanel() {
  buttons = [];
  const g=ctx.createLinearGradient(PX,0,PX, H);
  g.addColorStop(0,"#0a4d73"); g.addColorStop(1,"#06324f");
  ctx.fillStyle=g; rr(PX,16,PW,H-32,18); ctx.fill();
  ctx.strokeStyle="rgba(255,255,255,.35)"; ctx.lineWidth=2; ctx.stroke();
  const ix=PX+18, iw=PW-36;
  text("PEARL REEF", ix, 50, 36, "#ffffff", "left", 900);
  text("outswim the tide 🌊", ix+2, 76, 17, "#ffd23f", "left", 800);
  drawStar(PX+PW-44, 48, 22, "#ff8c42"); drawPearlMini(PX+PW-92, 50);
  // level pill + clickable level dots
  ctx.fillStyle="#ffd23f"; rr(ix,92,iw,32,16); ctx.fill();
  text("LEVEL " + (levelIdx+1) + "/6 · " + LEVELS[levelIdx].name.split("· ")[1],
       ix+14, 109, 16.5, "#5c3d00", "left", 900);
  LEVELS.forEach((_,i)=>{ const dx=PX+PW-24-(LEVELS.length-1-i)*17;
    circ(dx,109,6.5,i===levelIdx?"#c2255c":"rgba(92,61,0,.35)");
    buttons.push({x:dx-8,y:100,w:16,h:18,act:()=>loadLevel(i)}); });
  const cwCard=(iw-16)/3;
  card(ix,134,cwCard,72,"⏱ TIME",fmt(elapsed),"par "+fmt(LEVELS[levelIdx].par),"#ffffff");
  card(ix+cwCard+8,134,cwCard,72,"🐾 MOVES",String(moves),"swims counted","#ffffff");
  card(ix+2*(cwCard+8),134,cwCard,72,"● PEARLS",pearls+"/"+pearlsTotal,"collect them all","#ffd9ec");
  // key / gate status
  ctx.fillStyle=gateOpen?"#12a150":hasKey?"#e8a100":"rgba(255,255,255,.12)";
  rr(ix,214,iw,34,17); ctx.fill();
  text(gateOpen ? "✓ CLAM GATE OPEN — GO TO EXIT!" :
       hasKey ? "🗝 SHELL KEY HELD — OPEN THE CLAM!" :
       "🗝 SHELL KEY: still hidden in the reef",
       PX+PW/2, 232, 15.5, "#ffffff", "center", 900);
  // tide gauge: how much of the reef is already under water
  const flooded = Math.floor(tideRows), dryLeft = Math.max(0, rows - 2 - flooded);
  text("🌊 TIDE", ix, 266, 15, "#7fe3ff", "left", 900);
  text(won ? "stopped — you made it!" :
       flooded + (flooded===1 ? " row flooded · " : " rows flooded · ") + dryLeft + " dry rows left",
       ix+iw, 266, 14.5, "#e8fbff", "right", 800);
  ctx.fillStyle="rgba(255,255,255,.14)"; rr(ix,278,iw,20,10); ctx.fill();
  if (tidePct()>1){ const tg=ctx.createLinearGradient(ix,0,ix+iw,0);
    tg.addColorStop(0,"#19b5c9"); tg.addColorStop(1,"#0b5fc0");
    ctx.fillStyle=tg; rr(ix,278,iw*tidePct()/100,20,10); ctx.fill(); }
  text(tidePct()+"%", PX+PW/2, 289, 13.5, "#ffffff", "center", 900);
  // minimap chart that fills as you go
  text("🗺 REEF CHART — fills as you swim", ix, 314, 15, "#a5e8ff", "left", 900);
  const mx=ix, my=326, mw=iw, mh=128, mcw=mw/cols, mch=mh/rows;
  ctx.fillStyle="#04263d"; rr(mx-4,my-4,mw+8,mh+8,12); ctx.fill();
  ctx.strokeStyle="rgba(255,255,255,.3)"; ctx.lineWidth=1.6; ctx.stroke();
  for (let y=0;y<rows;y++) for (let x=0;x<cols;x++) {
    const seen=visited.has(key2(x,y));
    const nearWall=cell(x,y)==="#" && [[1,0],[-1,0],[0,1],[0,-1]]
      .some(([dx,dy])=>visited.has(key2(x+dx,y+dy)));
    ctx.fillStyle=seen?"#ffd98a":nearWall?"#6a63c8":"rgba(255,255,255,.07)";
    rr(mx+x*mcw+.7,my+y*mch+.7,mcw-1.4,mch-1.4,2.4); ctx.fill();
  }
  if (tideRows>0.02){ ctx.fillStyle="rgba(23,116,214,.55)";
    ctx.fillRect(mx,my+mh-tideRows*mch,mw,tideRows*mch); }
  circ(mx+(exit.x+.5)*mcw,my+(exit.y+.5)*mch,6,"#2ee66b");
  text("E",mx+(exit.x+.5)*mcw,my+(exit.y+.5)*mch+1,10,"#06324f","center",900);
  if (keyPos && !hasKey && visited.has(key2(keyPos.x,keyPos.y)))
    circ(mx+(keyPos.x+.5)*mcw,my+(keyPos.y+.5)*mch,5,"#ffd23f");
  circ(mx+(hero.x+.5)*mcw,my+(hero.y+.5)*mch,6.5,"#ff922b");
  ctx.strokeStyle="#ffffff"; ctx.lineWidth=2;
  ctx.beginPath(); ctx.arc(mx+(hero.x+.5)*mcw,my+(hero.y+.5)*mch,6.5,0,7); ctx.stroke();
  const pct=chartedPct();
  ctx.fillStyle="rgba(255,255,255,.14)"; rr(ix,468,iw,22,11); ctx.fill();
  const bg=ctx.createLinearGradient(ix,0,ix+iw,0);
  bg.addColorStop(0,"#19b5c9"); bg.addColorStop(1,"#2ee66b");
  ctx.fillStyle=bg; if (pct>2){ rr(ix,468,iw*pct/100,22,11); ctx.fill(); }
  text(pct+"% charted",PX+PW/2,480,14.5,"#ffffff","center",900);
  // legend, two filled columns
  const legend=[["🗝","shell key","#ffd23f"],["🐚","clam gate","#ff8fab"],
    ["●","pearl","#ffe9f4"],["🪼","jelly +5s","#ff8fd4"],
    ["≫","current","#19b5c9"],["🌀","whirlpool","#7fe3ff"],
    ["🌊","tide rises ▲","#7fe3ff"],["➜","EXIT","#2ee66b"]];
  legend.forEach((it,i)=>{ const lx=ix+(i%2)*(iw/2), ly=508+Math.floor(i/2)*24;
    circ(lx+13,ly,11,"rgba(255,255,255,.13)");
    text(it[0],lx+13,ly+1,14,it[2],"center",900);
    text(it[1],lx+30,ly,15,"#e8fbff","left",800); });
  const b=best()["lv"+levelIdx];
  text("Best: "+(b?fmt(b):"—")+"    WASD / arrows or click a tile to swim",
       ix, 602, 14.5, "#a5e8ff", "left", 800);
  text("R restart · N next reef · M sound", ix, 624, 14.5, "#a5e8ff", "left", 800);
  // buttons
  const btn=(x,label,act,bgc)=>{ ctx.fillStyle=bgc; rr(x,640,(iw-10)/2,40,20); ctx.fill();
    ctx.strokeStyle="rgba(255,255,255,.6)"; ctx.lineWidth=1.8; ctx.stroke();
    text(label,x+(iw-10)/4,661,16,"#ffffff","center",900);
    buttons.push({x,y:640,w:(iw-10)/2,h:40,act}); };
  btn(ix,"↻ RESTART",()=>loadLevel(levelIdx),"#1971c2");
  btn(ix+(iw-10)/2+10, soundOn?"🔊 SOUND ON":"🔇 SOUND OFF",
      ()=>{soundOn=!soundOn;},"#7048b6");
}
function drawPearlMini(x,y) {
  circ(x,y,15,"rgba(255,210,80,.35)");
  const g=ctx.createRadialGradient(x-4,y-5,2,x,y,12);
  g.addColorStop(0,"#fff"); g.addColorStop(1,"#f2b8d0"); circ(x,y,11,g);
}
function drawWin() {
  ctx.fillStyle="rgba(3,34,54,.55)"; ctx.fillRect(BX,BY,BW,BH);
  const x=70,y=170,w=560,h=380;
  ctx.fillStyle="rgba(255,251,235,.97)"; rr(x,y,w,h,26); ctx.fill();
  ctx.strokeStyle="#ffd23f"; ctx.lineWidth=5; ctx.stroke();
  text(allDone?"YOU ESCAPED THE REEF!":"YOU ESCAPED!",x+w/2,y+58,42,"#0d9e4f","center",900);
  text(LEVELS[levelIdx].name+"  ·  the treasure is yours",x+w/2,y+98,18,"#7a5570","center",800);
  for (let i=0;i<3;i++) drawStar(x+w/2+(i-1)*76,y+158,34,i<stars?"#ffb703":"#dee2e6");
  const stats=[["⏱ TIME",fmt(elapsed)],["🐾 MOVES",String(moves)],
    ["● PEARLS",pearls+"/"+pearlsTotal],["🗺 CHARTED",chartedPct()+"%"]];
  stats.forEach((s,i)=>{ const sx=x+36+(i%2)*252, sy=y+205+Math.floor(i/2)*62;
    ctx.fillStyle="#e8fbff"; rr(sx,sy,236,52,14); ctx.fill();
    text(s[0],sx+18,sy+27,15,"#1971c2","left",900);
    text(s[1],sx+218,sy+27,24,"#06324f","right",900); });
  const label=allDone?"↻ PLAY AGAIN (R)":"NEXT REEF ➜  (N)";
  ctx.fillStyle="#12a150"; rr(x+w/2-150,y+h-62,300,46,23); ctx.fill();
  text(label,x+w/2,y+h-38,20,"#ffffff","center",900);
  buttons.push({x:x+w/2-150,y:y+h-62,w:300,h:46,
    act:()=>loadLevel(allDone?0:levelIdx+1)});
}
function draw() {
  drawBoard(); drawPanel();
  if (message && (shot || performance.now()<msgUntil)) {
    ctx.font="800 17px 'Trebuchet MS',Verdana,sans-serif";
    const w=Math.min(BW-40,ctx.measureText(message).width+40);
    ctx.fillStyle="rgba(4,47,74,.9)"; rr(BX+(BW-w)/2,BY+BH-52,w,38,19); ctx.fill();
    ctx.strokeStyle="#ffd23f"; ctx.lineWidth=2; ctx.stroke();
    text(message,BX+BW/2,BY+BH-32,17,"#ffffff","center",800);
  }
  if (won) { drawWin(); drawExit(); }   // EXIT banner stays bright over the dim
}

// ---------- deterministic screenshot scenes ----------
function setupShot(name) {
  animT = 1.7;
  if (name === "cover") {
    loadLevel(0); hero={x:9,y:5,dir:1};
    trail=bfsPath(start,hero,true); chartRegion(35);
    elapsed=23; moves=18; pearls=2; tideRows=1.7; tideClock=tideRows*TIDE_EVERY;
    pearlsLeft.delete("12,1"); pearlsLeft.delete("1,4");
    say("🌊 The tide is coming in — grab the shell key, fast!");
  } else if (name === "play") {
    loadLevel(3); hero={x:6,y:7,dir:1};
    trail=bfsPath(start,hero,true); chartRegion(55);
    elapsed=67; moves=42; pearls=2; tideRows=3.4; tideClock=tideRows*TIDE_EVERY;
    pearlsLeft.delete("13,1"); pearlsLeft.delete("1,4");
    jellies.forEach(j=>{ j.x-=3; });
    say("🌊 3 rows flooded — swim up, mind the jellyfish!");
  } else if (name === "portal") {
    loadLevel(4); hero={x:7,y:11,dir:1}; hasKey=true; gateOpen=true;
    trail=bfsPath(start,hero,true); chartRegion(62);
    elapsed=84; moves=57; pearls=2; tideRows=1.8; tideClock=tideRows*TIDE_EVERY;
    pearlsLeft.delete("16,1"); pearlsLeft.delete("7,11");
    jellies.forEach(j=>{ j.x-=2; });
    say("Whirlpool spun you here — clam gate OPEN, EXIT ahead!");
  } else if (name === "win") {
    loadLevel(1); hero={x:13,y:11,dir:1}; hasKey=true; gateOpen=true;
    trail=bfsPath(start,hero,true); chartRegion(70);
    elapsed=48; moves=39; pearls=3; tideRows=0.9; tideClock=tideRows*TIDE_EVERY;
    pearlsLeft.delete("12,1"); pearlsLeft.delete("7,9"); pearlsLeft.delete("4,11");
    won=true; stars=3; message="";
  } else loadLevel(0);
  timerOn=false;
}

// ---------- input: keyboard + mouse ----------
addEventListener("keydown", e => {
  const k=e.key.toLowerCase();
  const dirs={arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1],
              arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0]};
  if (dirs[k]) { e.preventDefault(); swimQueue=[]; step(...dirs[k]); }
  else if (k==="r") loadLevel(levelIdx);
  else if (k==="m") soundOn=!soundOn;
  else if (k==="n" && won) loadLevel(allDone?0:levelIdx+1);
});
cv.addEventListener("click", e => {
  const r=cv.getBoundingClientRect();
  const mx=(e.clientX-r.left)*W/r.width, my=(e.clientY-r.top)*H/r.height;
  for (const b of buttons) if (mx>=b.x&&mx<=b.x+b.w&&my>=b.y&&my<=b.y+b.h){ b.act(); return; }
  if (mx>=BX&&mx<BX+BW&&my>=BY&&my<BY+BH&&!won) {
    const tx=Math.floor((mx-BX)/cw), ty=Math.floor((my-BY)/ch);
    if (passable(tx,ty)) { swimQueue=bfsPath(hero,{x:tx,y:ty}); swimAt=0; }
    else if (cell(tx,ty)==="G") say("Locked clam! You need the golden shell key first.");
  }
});

if (shot) { setupShot(shot); draw(); }
else {
  loadLevel(0);
  const frame = now => {
    const dt=Math.min(.05,(now-lastTick)/1000||0); lastTick=now; animT+=dt;
    if (timerOn && !won) elapsed+=dt;
    tickTide(dt);
    if (swimQueue.length && now>=swimAt) {
      const nxt=swimQueue.shift();
      if (!step(nxt.x-hero.x, nxt.y-hero.y)) swimQueue=[];
      swimAt=now+135;
    }
    if (now>=jellyAt) { moveJellies(); jellyAt=now+680; }
    draw(); requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
