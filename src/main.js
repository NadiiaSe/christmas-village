import "./style.css";
import { supabase, isSupabaseConfigured } from "./supabase.js";

const app = document.querySelector("#app");
const gameId = new URLSearchParams(location.search).get("game");
const debugLayout = new URLSearchParams(location.search).get("debug") === "1";
if (debugLayout) document.body.classList.add("debug-layout");

let capacity = 8, filledCount = 0, drawCompleted = false;
let houses = [], error = "", loading = false;
let selectedHouse = null, registering = false, formError = "";
let letter = null, letterLoading = false, letterError = "";
let layoutPreviewMode = false;
let appConfig = { shelfGroundRatio: 0.22, shelfAsset: "assets/shelf.png", background: { wide: "assets/bg/bg-wide.webp", tall: "assets/bg/bg-tall.webp" }, trees: ["assets/trees/cluster1-trim.webp","assets/trees/cluster2-trim.webp","assets/trees/cluster3-trim.webp"], glow: { freeBrightness: 0.65, freeSaturate: 0.75, occupiedShadow: "0 0 18px rgba(255,170,70,0.55)", transitionSeconds: 0.8, flickerMin: 3, flickerMax: 5 } };
let shelfParts = null;

const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[c]));

const symbols = ["🎄","⭐","❄️","🎁","🔔","🕯️","🦌","☃️","🌟","🍪","🧦","🛷","🎅","🤶","🧤","🧣","🍬","🍭","🧸","🦊","🐻","🐧","🐰","🐱","🐶","🦉","🦋","🌲","🌙","❤️","💚","💙","💜","🧡","💛","💎","🔑","👑","🎀","🌹","🍒","🍓","🍊","🍎","🥨","🧁","☕","✨","🪄","🏠"];

function renderOrganizer() {
  app.innerHTML = `
    <main class="wrap">
      <header><a class="brand" href="./"><b>✦</b> Christmas Village</a><span>A little village. A little Christmas magic.</span></header>
      <section class="hero"><small>✦ &nbsp; SECRET SANTA, REIMAGINED</small><h1>Make room for<br><em>Christmas magic.</em></h1><p>Create your own little Christmas village and invite friends to become part of the Secret Santa game.</p></section>
      <section class="panel"><div class="eyebrow">ORGANIZER</div><h2>Create a village</h2>
        <label for="capacity">Number of participants</label>
        <div class="range"><input id="capacity" type="range" min="3" max="50" value="8"><output>8</output></div>
        <p class="hint">Choose between 3 and 50 participants. Each person gets one house.</p>
        <button id="create" ${!isSupabaseConfigured || loading ? "disabled" : ""}>${loading ? "Creating…" : "Create Christmas Village"} <span>↗</span></button>
        ${!isSupabaseConfigured ? '<div class="notice warn"><b>Supabase is not connected yet.</b><br>Add your project URL and public key to the .env file.</div>' : ""}
        ${error ? `<div class="notice error">${escapeHtml(error)}</div>` : ""}
      </section>
      <section class="preview"><small>A PLACE FOR EVERYONE</small><div class="houses preview-houses">${[0,1,2,3,4].map(n => houseMarkup(n+1,false,null)).join("")}</div></section>
      <footer>Made for warm wishes and thoughtful surprises ✦</footer>
    </main>`;
  const slider = document.querySelector("#capacity"), output = document.querySelector("output");
  slider.addEventListener("input", () => { output.value = slider.value; output.textContent = slider.value; });
  document.querySelector("#create").addEventListener("click", createGame);
}

async function createGame() {
  if (!supabase || loading) return;
  const amount = Number(document.querySelector("#capacity")?.value || 8);
  loading = true; error = ""; renderOrganizer();
  const { data, error: rpcError } = await supabase.rpc("cv_create_game", { p_capacity: amount });
  loading = false;
  if (rpcError) { error = rpcError.message; renderOrganizer(); return; }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.game_id) { error = "Supabase did not return a game ID."; renderOrganizer(); return; }
  location.href = `${location.pathname}?game=${encodeURIComponent(row.game_id)}`;
}

function doorPosition(artwork) {
  const positions = appConfig.doorPositions || {};
  return positions[`house-${String(artwork).padStart(2,"0")}`] || { doorX: 50, doorY: 76 };
}

function houseMarkup(number, occupied, symbol) {
  const artwork = ((number - 1) % 12) + 1;
  const flicker = seededRandom(`${gameId || "preview"}-house-${number}`);
  const glow = appConfig.glow || {};
  const duration = (Number(glow.flickerMin ?? 3) + flicker() * (Number(glow.flickerMax ?? 5) - Number(glow.flickerMin ?? 3))).toFixed(2);
  const delay = (flicker() * 3.5).toFixed(2);
  const door = doorPosition(artwork);
  const debug = new URLSearchParams(location.search).get("debug") === "1";
  return `
    <button class="house-slot ${occupied ? "occupied" : "free"}"
      style="--flicker-duration:${duration}s;--flicker-delay:-${delay}s"
      data-house="${number}" data-artwork="${artwork}" aria-label="House ${number}, ${occupied ? "occupied" : "available"}">
      <span class="house-contact-shadow" aria-hidden="true"></span>
      <span class="house-glow" aria-hidden="true"></span>
      <span class="house-art-wrap">
        <img class="house-art" src="/assets/houses-cropped/house-${String(artwork).padStart(2,"0")}.webp" alt="" loading="lazy">
        ${occupied ? `<span class="door-medallion" style="--door-x:${door.doorX}%;--door-y:${door.doorY}%">${escapeHtml(symbol || "✦")}</span>` : ""}
        ${debug ? `<span class="door-debug-point" data-artwork="${artwork}" style="--door-x:${door.doorX}%;--door-y:${door.doorY}%" title="Drag to set door position"></span>` : ""}
      </span>
    </button>`;
}

// A tiny seeded PRNG keeps the decorative trees in the same places after refresh.
function seededRandom(seedText) {
  let seed = 2166136261;
  for (const char of String(seedText || "christmas-village")) {
    seed ^= char.charCodeAt(0);
    seed = Math.imul(seed, 16777619);
  }
  return () => {
    seed += 0x6D2B79F5;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeShelfTrees(rowIndex, rowWidth, capWidth, sceneScale, mobile, zoneLeft, zoneWidth, houseCount) {
  // Trees never cover houses: they all sit BEHIND the houses, on the free ends of the shelf
  // and (small ones) in the gaps between houses.
  const random = seededRandom(`${gameId || "preview"}-shelf-${rowIndex}`);
  const paths = appConfig.trees || ["assets/trees/cluster1-trim.webp","assets/trees/cluster2-trim.webp","assets/trees/cluster3-trim.webp"];
  const base = (mobile ? 72 : 104) * sceneScale;
  const colW = zoneWidth / houseCount;
  const houseW = Math.min(colW, (mobile ? 108 : 150) * sceneScale) * 0.92;
  const gapW = colW - houseW;
  const pickSrc = () => paths[Math.floor(random() * paths.length)];
  const back = [];
  const add = (centerX, visualW, depth) => back.push({
    left: (centerX / rowWidth) * 100, width: base, scale: visualW / base,
    src: pickSrc(), flip: random() > .5, layer: "back", depth
  });

  // free ends of the shelf (beside the outer houses)
  const endSpace = Math.max(0, zoneLeft + (colW - houseW) / 2 - 8 * sceneScale);
  const endSides = [random() < .8, random() < .8];
  if (!endSides[0] && !endSides[1]) endSides[random() < .5 ? 0 : 1] = true;
  endSides.forEach((on, side) => {
    if (!on || endSpace < 26 * sceneScale) return;
    const visualW = Math.min(base * (0.8 + random() * 0.35), endSpace * 0.96);
    const margin = 4 * sceneScale + random() * 6 * sceneScale;
    const cx = side === 0 ? Math.max(visualW / 2 + 2, zoneLeft - visualW / 2 - margin + 6 * sceneScale)
                          : Math.min(rowWidth - visualW / 2 - 2, zoneLeft + zoneWidth + visualW / 2 + margin - 6 * sceneScale);
    add(cx, visualW, random() * 6 * sceneScale);
  });

  // small trees in the gaps between neighbouring houses
  if (gapW >= 14 * sceneScale) {
    let placed = 0;
    for (let i = 0; i < houseCount - 1 && placed < 3; i++) {
      if (random() > 0.32) continue;
      const visualW = Math.max(gapW * 0.95, base * 0.45) * (0.9 + random() * 0.2);
      const cx = zoneLeft + colW * (i + 1) + (random() - .5) * 4 * sceneScale;
      add(cx, Math.min(visualW, base * 0.62), (6 + random() * 6) * sceneScale);
      placed++;
    }
  }
  return { back, front: [] };
}

function treeMarkup(tree) {
  return `<span class="tree-contact-wrap tree-${tree.layer}" aria-hidden="true"
    style="--tree-left:${tree.left.toFixed(2)}%;--tree-width:${tree.width.toFixed(1)}px;--tree-depth:${(tree.depth||0).toFixed(1)}px;--tree-scale:${tree.scale.toFixed(2)};--tree-flip:${tree.flip?-1:1}">
      <span class="tree-contact-shadow"></span>
      <img class="village-tree" src="/${tree.src}" alt="">
    </span>`;
}

async function prepareVillageAssets() {
  if (shelfParts) return;
  try {
    const response = await fetch("/config.json");
    if (response.ok) appConfig = { ...appConfig, ...(await response.json()) };
  } catch (_) {}
  const bg = appConfig.background || {};
  document.documentElement.style.setProperty("--bg-wide", `url("/${bg.wide || "assets/bg/bg-wide.webp"}")`);
  document.documentElement.style.setProperty("--bg-tall", `url("/${bg.tall || "assets/bg/bg-tall.webp"}")`);
  const glow = appConfig.glow || {};
  document.documentElement.style.setProperty("--free-brightness", Number(glow.freeBrightness ?? .65));
  document.documentElement.style.setProperty("--free-saturate", Number(glow.freeSaturate ?? .75));
  document.documentElement.style.setProperty("--occupied-glow", glow.occupiedShadow || "0 0 18px rgba(255,170,70,.55)");
  document.documentElement.style.setProperty("--glow-transition", `${Number(glow.transitionSeconds ?? .8)}s`);

  const image = new Image();
  image.src = `/${appConfig.shelfAsset || "assets/shelf.png"}`;
  await new Promise((resolve, reject) => { image.onload=resolve; image.onerror=reject; });
  const w=image.naturalWidth, h=image.naturalHeight;
  const scan=document.createElement("canvas"); scan.width=w; scan.height=h;
  const scanCtx=scan.getContext("2d",{willReadFrequently:true});
  scanCtx.drawImage(image,0,0);
  const pixels=scanCtx.getImageData(0,0,w,h).data;
  const firstRows=[]; let lastOpaque=-1;
  for(let x=0;x<w;x++){
    let first=-1;
    for(let y=0;y<h;y++){
      if(pixels[(y*w+x)*4+3]>128){ if(first<0) first=y; lastOpaque=Math.max(lastOpaque,y); }
    }
    if(first>=0) firstRows.push(first);
  }
  let snowTop=0, groundY;
  if(firstRows.length && lastOpaque>0){
    firstRows.sort((a,b)=>a-b);
    snowTop=firstRows[Math.floor(firstRows.length/2)];
    const visibleHeight=Math.max(1,lastOpaque-snowTop);
    const ratio=Math.max(0,Math.min(1,Number(appConfig.shelfGroundRatio ?? .22)));
    groundY=snowTop+visibleHeight*ratio;
  } else {
    groundY=Math.max(0,Number(appConfig.groundOffsetPx ?? 50));
  }

  const cap=Math.min(180,Math.floor(w*.12));
  const slice=(sx,sw)=>{const canvas=document.createElement("canvas");canvas.width=sw;canvas.height=h;canvas.getContext("2d").drawImage(image,sx,0,sw,h,0,0,sw,h);return canvas.toDataURL("image/png");};
  const middleWidth=w-cap*2;
  const middleCanvas=document.createElement("canvas");
  middleCanvas.width=middleWidth*2; middleCanvas.height=h;
  const middleCtx=middleCanvas.getContext("2d");
  middleCtx.drawImage(image,cap,0,middleWidth,h,0,0,middleWidth,h);
  middleCtx.save(); middleCtx.translate(middleWidth*2,0); middleCtx.scale(-1,1);
  middleCtx.drawImage(image,cap,0,middleWidth,h,0,0,middleWidth,h); middleCtx.restore();
  shelfParts={
    left:slice(0,cap), middle:middleCanvas.toDataURL("image/png"), right:slice(w-cap,cap),
    width:w,height:h,capWidth:cap,capRatio:cap/w,aspect:w/h,snowTop,lastOpaque,groundY
  };
}

function shelfRowMarkup(row,rowIndex) {
  const mobile=window.matchMedia("(max-width:620px)").matches;
  const minHouses=mobile?2:4;
  const baseHouseWidth=mobile?108:150;
  const gap=mobile?10:26;
  const capFraction=shelfParts?.capRatio ?? .12;
  const desiredInner=Math.max(minHouses,row.length)*baseHouseWidth + (Math.max(minHouses,row.length)-1)*gap + 24;
  const targetWidth=desiredInner/Math.max(.5,1-2*capFraction);
  const availableWidth=Math.max(240,Math.min(window.innerWidth-24,1000));
  const rowWidth=Math.min(targetWidth,availableWidth);
  const sceneScale=rowWidth/targetWidth;
  const shelfHeight=rowWidth/(shelfParts?.aspect || (1648/144));
  const capWidth=rowWidth*capFraction;
  const groundOffsetY=(shelfParts?.groundY ?? Math.max(0,(shelfParts?.height||144)-50))* (rowWidth/(shelfParts?.width||1648));
  const groundTop=shelfHeight ? (224*sceneScale + shelfHeight + 12*sceneScale - shelfHeight + groundOffsetY) : 230*sceneScale;
  const houseHeight=224*sceneScale;
  const rowHeight=houseHeight+shelfHeight+12*sceneScale;
  // Houses live in a centred zone between the shelf caps; short rows are centred on the shelf.
  const slots=Math.max(minHouses,row.length);
  const innerWidth=rowWidth-2*capWidth;
  const zoneWidth=innerWidth*row.length/slots;
  const zoneLeft=capWidth+(innerWidth-zoneWidth)/2;
  const trees=makeShelfTrees(rowIndex,rowWidth,capWidth,sceneScale,mobile,zoneLeft,zoneWidth,row.length);
  const debug=new URLSearchParams(location.search).get("debug")==="1";
  return `<div class="shelf-row" style="--house-count:${row.length};--scene-scale:${sceneScale};--row-width:${rowWidth}px;--shelf-height:${shelfHeight}px;--cap-width:${capWidth}px;--house-height:${houseHeight}px;--row-height:${rowHeight}px;--ground-top:${groundTop}px;--houses-left:${zoneLeft}px;--houses-width:${zoneWidth}px;width:${rowWidth}px">
    <div class="shelf-image" aria-hidden="true"><span class="shelf-cap shelf-cap-left"></span><span class="shelf-middle"></span><span class="shelf-cap shelf-cap-right"></span></div>
    <div class="shelf-forest shelf-forest-back">${trees.back.map(treeMarkup).join("")}</div>
    <div class="houses">${row.map(h=>houseMarkup(h.house_no,h.occupied,h.door_symbol)).join("")}</div>
    <div class="shelf-forest shelf-forest-front">${trees.front.map(treeMarkup).join("")}</div>
    ${debug ? '<div class="shelf-debug-line" aria-hidden="true"></div>' : ""}
  </div>`;
}

function renderVillage() {
  const columns = window.matchMedia("(max-width: 620px)").matches ? 3 : 6;
  const rows = [];
  for (let i=0; i<houses.length; i+=columns) rows.push(houses.slice(i,i+columns));
  app.innerHTML = `
    <main class="wrap village-page">
      <header><a class="brand" href="./"><b>✦</b> Christmas Village</a><span>A little village. A little Christmas magic.</span></header>
      <section class="village-heading">
        <div class="eyebrow">YOUR SECRET SANTA VILLAGE</div>
        <h1>Welcome to<br><em>the village.</em></h1>
        <p>Choose your little house and get ready for a bit of Christmas magic.</p>
        <div class="draw-status">
          <button id="draw-button" class="draw-button" ${layoutPreviewMode || filledCount!==capacity || drawCompleted || loading ? "disabled" : ""}>
            ${layoutPreviewMode ? "Layout preview" : loading ? "Please wait…" : drawCompleted ? "Draw completed" : "Start Secret Santa"}
          </button>
          <span>${filledCount} of ${capacity} houses occupied</span>
        </div>
        <div class="progress"><span style="width:${capacity?filledCount/capacity*100:0}%"></span></div>
        ${!drawCompleted && filledCount!==capacity ? '<p class="draw-hint">Fill every house to start the draw.</p>' : ""}
      </section>
      <section class="village-scene" aria-label="Christmas village">
        <div class="village-decor"><span>✦</span><span>❄</span><span>✧</span><span>❄</span><span>✦</span></div>
        <div class="shelf-stack">${rows.map((row,index)=>shelfRowMarkup(row,index)).join("")}</div>
      </section>
      <p class="village-footnote">${drawCompleted ? "The draw is complete! Open your house with your PIN to see your letter." : filledCount===capacity ? "All houses are occupied. Start the Secret Santa draw!" : "Select a free house to register. One person per house."}</p>
      ${selectedHouse!==null && !drawCompleted ? registrationPanel() : ""}
      ${selectedHouse!==null && drawCompleted && !letter ? pinPanel() : ""}
      ${letterLoading ? '<section class="registration-card"><p>Opening your letter…</p></section>' : ""}
      ${letter ? letterPanel() : ""}
      ${error ? `<div class="notice error">${escapeHtml(error)}</div>` : ""}
      <footer>Made for warm wishes and thoughtful surprises ✦</footer>
    </main>`;

  document.querySelectorAll(".house-art").forEach(img => {
    const fit = () => {
      if (!img.naturalWidth || !img.naturalHeight) return;
      const row = img.closest(".shelf-row");
      const sceneScale = Number(getComputedStyle(row).getPropertyValue("--scene-scale")) || 1;
      const maxW = (window.matchMedia("(max-width:620px)").matches ? 108 : 150) * sceneScale;
      const maxH = 214 * sceneScale;
      const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
      const width = Math.round(img.naturalWidth * scale);
      const height = Math.round(img.naturalHeight * scale);
      const wrap = img.closest(".house-art-wrap");
      wrap.style.width = `${width}px`;
      wrap.style.height = `${height}px`;
      wrap.style.flexBasis = `${height}px`;
    };
    if (img.complete) fit(); else img.addEventListener("load", fit, { once:true });
  });

  if (shelfParts) {
    document.querySelectorAll(".shelf-row").forEach(row => {
      row.querySelector(".shelf-cap-left").style.backgroundImage = `url("${shelfParts.left}")`;
      row.querySelector(".shelf-middle").style.backgroundImage = `url("${shelfParts.middle}")`;
      row.querySelector(".shelf-cap-right").style.backgroundImage = `url("${shelfParts.right}")`;
      row.style.setProperty("--cap-ratio", shelfParts.capRatio);
    });
  }

  if (!layoutPreviewMode) document.querySelector("#draw-button")?.addEventListener("click", startDraw);
  if (!layoutPreviewMode) document.querySelectorAll(".house-slot").forEach(btn => btn.addEventListener("click", () => {
    const no = Number(btn.dataset.house);
    const house = houses.find(h => h.house_no === no);
    if (!house) return;
    if (drawCompleted && house.occupied) {
      selectedHouse = no; letterError = ""; letter = null; renderVillage(); return;
    }
    if (!drawCompleted && !house.occupied) {
      selectedHouse = no; formError = ""; renderVillage();
      document.querySelector("#participant-name")?.focus();
    }
  }));
  document.querySelector("#registration-form")?.addEventListener("submit", submitRegistration);
  document.querySelector("#cancel-registration")?.addEventListener("click", () => { selectedHouse=null; formError=""; renderVillage(); });
  document.querySelectorAll(".symbol-option").forEach(btn => btn.addEventListener("click", () => {
    document.querySelectorAll(".symbol-option").forEach(b=>b.classList.remove("chosen"));
    btn.classList.add("chosen"); document.querySelector("#door-symbol").value=btn.dataset.symbol;
  }));
  if (new URLSearchParams(location.search).get("debug")==="1") {
    document.querySelectorAll(".door-debug-point").forEach(point => {
      let dragging=false;
      point.addEventListener("click", event => { event.preventDefault(); event.stopPropagation(); });
      point.addEventListener("pointerdown", event => { dragging=true; point.setPointerCapture(event.pointerId); event.preventDefault(); event.stopPropagation(); });
      point.addEventListener("pointermove", event => {
        if(!dragging) return;
        const wrap=point.closest(".house-art-wrap");
        const rect=wrap.getBoundingClientRect();
        const x=Math.max(0,Math.min(100,(event.clientX-rect.left)/rect.width*100));
        const y=Math.max(0,Math.min(100,(event.clientY-rect.top)/rect.height*100));
        point.style.setProperty("--door-x",`${x.toFixed(1)}%`);
        point.style.setProperty("--door-y",`${y.toFixed(1)}%`);
      });
      const finish = () => {
        if(!dragging) return; dragging=false;
        const artwork=Number(point.dataset.artwork);
        const wrap=point.closest(".house-art-wrap"),rect=wrap.getBoundingClientRect();
        const marker=point.getBoundingClientRect();
        const doorX=Number(((marker.left+marker.width/2-rect.left)/rect.width*100).toFixed(1));
        const doorY=Number(((marker.top+marker.height/2-rect.top)/rect.height*100).toFixed(1));
        console.log(`"house-${String(artwork).padStart(2,"0")}": {"doorX": ${doorX}, "doorY": ${doorY}},`);
      };
      point.addEventListener("pointerup",finish);
      point.addEventListener("pointercancel",finish);
    });
  }
  document.querySelector("#letter-form")?.addEventListener("submit", openLetter);
  document.querySelector("#close-letter")?.addEventListener("click", () => { selectedHouse=null; letterError=""; letter=null; renderVillage(); });
  document.querySelector("#close-opened-letter")?.addEventListener("click", () => { selectedHouse=null; letter=null; renderVillage(); });
}

function registrationPanel() {
  return `<section class="registration-card">
    <div class="eyebrow">HOUSE ${selectedHouse}</div><h2>Make this house yours</h2>
    <p class="registration-intro">Choose a unique symbol for your door and add your details.</p>
    <form id="registration-form">
      <label for="participant-name">Your name (Latin letters)</label>
      <input id="participant-name" name="name" maxlength="40" pattern="[A-Za-z][A-Za-z .'-]{0,39}" placeholder="e.g. Alex" required autocomplete="name">
      <label for="participant-pin">Create a PIN (4–6 digits)</label>
      <input id="participant-pin" name="pin" inputmode="numeric" pattern="[0-9]{4,6}" minlength="4" maxlength="6" placeholder="••••" required autocomplete="new-password">
      <label>Choose your door symbol</label>
      <div class="symbol-grid">${symbols.map((s,i)=>`<button type="button" class="symbol-option" data-symbol="${s}" aria-label="Symbol ${i+1}">${s}</button>`).join("")}</div>
      <input type="hidden" id="door-symbol" name="symbol" required>
      <label for="participant-wish">A wish to Santa <span class="optional">(optional, max 500 characters)</span></label>
      <textarea id="participant-wish" name="wish" maxlength="500" rows="3" placeholder="What would make you happy this Christmas?"></textarea>
      ${formError?`<div class="form-error">${escapeHtml(formError)}</div>`:""}
      <div class="form-actions"><button type="button" id="cancel-registration" class="cancel-button">Cancel</button><button type="submit" class="join-button" ${registering?"disabled":""}>${registering?"Saving…":"Join the village"}</button></div>
    </form>
  </section>`;
}

async function submitRegistration(event) {
  event.preventDefault(); if(registering) return;
  const data = new FormData(event.currentTarget);
  const symbol = String(data.get("symbol")||"");
  if(!symbol){formError="Please choose a symbol for your door.";renderVillage();return;}
  registering=true; formError=""; renderVillage();
  const {error:rpcError}=await supabase.rpc("cv_register_participant",{
    p_game_id:gameId,p_house_no:selectedHouse,p_name:String(data.get("name")||"").trim(),
    p_pin:String(data.get("pin")||""),p_symbol:symbol,p_wish:String(data.get("wish")||"").trim()||null
  });
  registering=false;
  if(rpcError){formError=rpcError.message||"Registration failed.";renderVillage();return;}
  selectedHouse=null; await loadVillage();

// Rebuild shelf rows only when crossing the desktop/mobile breakpoint.
window.matchMedia("(max-width: 620px)").addEventListener("change", () => {
  if (houses.length) renderVillage();
});
}

async function startDraw() {
  if(loading || drawCompleted || filledCount!==capacity) return;
  loading=true; error=""; renderVillage();
  const {data,error:rpcError}=await supabase.rpc("cv_start_draw",{p_game_id:gameId});
  loading=false;
  if(rpcError){error=rpcError.message;await loadVillage();return;}
  const row=Array.isArray(data)?data[0]:data;
  if(!row?.draw_completed){error="The draw could not be completed.";renderVillage();return;}
  await loadVillage();

// Rebuild shelf rows only when crossing the desktop/mobile breakpoint.
window.matchMedia("(max-width: 620px)").addEventListener("change", () => {
  if (houses.length) renderVillage();
});
}

function letterPanel() {
  return `<section class="registration-card letter-card">
    <div class="eyebrow">YOUR SECRET LETTER · HOUSE ${selectedHouse}</div>
    <h2>Your Secret Santa mission</h2>
    <p class="registration-intro">Hello, ${escapeHtml(letter.participant_name)}. You are giving a gift to:</p>
    <div class="recipient-name">${escapeHtml(letter.recipient_name)}</div>
    <div class="wish-box"><div class="eyebrow">THEIR WISH TO SANTA</div><p>${letter.recipient_wish ? escapeHtml(letter.recipient_wish) : "No wish was added."}</p></div>
    <button id="close-opened-letter" class="join-button">Close letter</button>
  </section>`;
}

function pinPanel() {
  return `<section class="registration-card">
    <div class="eyebrow">HOUSE ${selectedHouse}</div><h2>Open your letter</h2>
    <p class="registration-intro">Enter the PIN you created when registering this house.</p>
    ${letterError ? `<div class="form-error">${escapeHtml(letterError)}</div>` : ""}
    <form id="letter-form">
      <label for="letter-pin">Your PIN</label>
      <input id="letter-pin" name="pin" inputmode="numeric" pattern="[0-9]{4,6}" minlength="4" maxlength="6" required autocomplete="off" placeholder="••••">
      <div class="form-actions"><button type="button" id="close-letter" class="cancel-button">Cancel</button><button type="submit" class="join-button" ${letterLoading?"disabled":""}>Open letter</button></div>
    </form>
  </section>`;
}

async function openLetter(event) {
  event.preventDefault(); if(letterLoading) return;
  const pin=String(new FormData(event.currentTarget).get("pin")||"");
  letterLoading=true; letterError=""; renderVillage();
  const {data,error:rpcError}=await supabase.rpc("cv_open_letter",{p_game_id:gameId,p_house_no:selectedHouse,p_pin:pin});
  letterLoading=false;
  if(rpcError){letterError=rpcError.message;renderVillage();return;}
  const row=Array.isArray(data)?data[0]:data;
  if(!row?.success){letterError=row?.message==="House temporarily locked"?"This house is locked for 15 minutes after too many incorrect PIN attempts.":"Incorrect PIN. Please try again.";renderVillage();return;}
  letter={participant_name:row.participant_name,recipient_name:row.recipient_name,recipient_wish:row.recipient_wish};
  renderVillage();
}

async function loadVillage() {
  if (!shelfParts) {
    try { await prepareVillageAssets(); }
    catch (assetError) { console.error("Could not load shelf.png", assetError); }
  }
  const previewCount = Number(new URLSearchParams(location.search).get("layout"));
  if ([3,6,7,20,50].includes(previewCount)) {
    layoutPreviewMode = true;
    capacity = previewCount;
    filledCount = previewCount;
    drawCompleted = false;
    houses = Array.from({length: previewCount}, (_, index) => ({
      house_no: index + 1,
      occupied: true,
      door_symbol: ["🎄","⭐","🎁","🔔","❄️"][index % 5]
    }));
    renderVillage();
    return;
  }
  if(!isSupabaseConfigured){error="Supabase connection is not configured.";renderVillageError();return;}
  if(!gameId){renderOrganizer();return;}
  app.innerHTML='<main class="loading-screen">Loading your Christmas village… ❄</main>';
  const [statusResult,houseResult]=await Promise.all([
    supabase.rpc("cv_get_game_status",{p_game_id:gameId}),
    supabase.rpc("cv_get_houses",{p_game_id:gameId})
  ]);
  if(statusResult.error||houseResult.error){error=statusResult.error?.message||houseResult.error?.message||"Could not load this village.";renderVillageError();return;}
  const status=Array.isArray(statusResult.data)?statusResult.data[0]:statusResult.data;
  if(!status){error="This village link is invalid or the game does not exist.";renderVillageError();return;}
  capacity=status.capacity; filledCount=status.filled_count; drawCompleted=status.draw_completed; houses=houseResult.data||[];
  renderVillage();
  startVillageLiveUpdates();
}

let villagePollTimer = null;
let villageRealtimeChannel = null;
let villageRefreshBusy = false;
function startVillageLiveUpdates() {
  if (!gameId || layoutPreviewMode || !supabase) return;
  if (villagePollTimer) clearInterval(villagePollTimer);
  const refresh = async () => {
    if (villageRefreshBusy || document.visibilityState === "hidden") return;
    villageRefreshBusy = true;
    try {
      const [s,h] = await Promise.all([
        supabase.rpc("cv_get_game_status",{p_game_id:gameId}),
        supabase.rpc("cv_get_houses",{p_game_id:gameId})
      ]);
      if (!s.error && !h.error) {
        const status=Array.isArray(s.data)?s.data[0]:s.data;
        if(status) {
          const nextHouses=h.data||[];
          const changed=JSON.stringify(nextHouses)!==JSON.stringify(houses) ||
            filledCount!==status.filled_count || drawCompleted!==status.draw_completed;
          capacity=status.capacity; filledCount=status.filled_count; drawCompleted=status.draw_completed; houses=nextHouses;
          if(changed) renderVillage();
        }
      }
    } finally { villageRefreshBusy=false; }
  };
  // Polling is retained as a guaranteed fallback even when Realtime subscribes successfully.
  villagePollTimer=setInterval(refresh,5000);
  try {
    if (villageRealtimeChannel) supabase.removeChannel(villageRealtimeChannel);
    villageRealtimeChannel=supabase.channel(`cv-game-${gameId}`)
      .on("postgres_changes",{event:"*",schema:"public",table:"cv_participants",filter:`game_id=eq.${gameId}`},refresh)
      .subscribe();
  } catch (e) { console.warn("Realtime unavailable; 5-second refresh remains active.",e); }
}

function renderVillageError() {
  app.innerHTML=`<main class="wrap"><header><a class="brand" href="./"><b>✦</b> Christmas Village</a></header><section class="error-page"><div>❄</div><h1>Oh, no!</h1><p>${escapeHtml(error)}</p><a href="./">Back to home</a></section></main>`;
}

loadVillage();

// Rebuild shelf rows only when crossing the desktop/mobile breakpoint.
window.matchMedia("(max-width: 620px)").addEventListener("change", () => {
  if (houses.length) renderVillage();
});
