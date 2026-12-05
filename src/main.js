import "./style.css";
import { supabase, isSupabaseConfigured } from "./supabase.js";

const app = document.querySelector("#app");
const gameId = new URLSearchParams(location.search).get("game");

let capacity = 8, filledCount = 0, drawCompleted = false;
let houses = [], error = "", loading = false;
let selectedHouse = null, registering = false, formError = "";
let letter = null, letterLoading = false, letterError = "";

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
      <section class="preview"><small>A PLACE FOR EVERYONE</small><div class="houses preview-houses">${[0,1,2,3,4].map(n => houseMarkup(n+1,false,null)).join("")}</div><div class="shelf"></div></section>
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

function houseMarkup(number, occupied, symbol) {
  const colors = ["#b75f4e","#d3a94f","#628c6a","#63859a","#b47c9a","#b77c50","#8b719f"];
  const color = colors[(number-1)%colors.length];
  return `<button class="house-slot ${occupied?"occupied":"free"}" style="--house-color:${color}" data-house="${number}" aria-label="House ${number}, ${occupied?"occupied":"available"}">
    <span class="roof"></span><span class="house-body"><span class="house-window"></span><span class="house-door">${occupied?`<span class="door-symbol">${escapeHtml(symbol||"✦")}</span>`:""}</span></span>
    <span class="house-number">${occupied?"Occupied":`House ${number}`}</span></button>`;
}

function renderVillage() {
  const rows = [];
  for (let i=0; i<houses.length; i+=7) rows.push(houses.slice(i,i+7));
  app.innerHTML = `
    <main class="wrap village-page">
      <header><a class="brand" href="./"><b>✦</b> Christmas Village</a><span>A little village. A little Christmas magic.</span></header>
      <section class="village-heading">
        <div class="eyebrow">YOUR SECRET SANTA VILLAGE</div>
        <h1>Welcome to<br><em>the village.</em></h1>
        <p>Choose your little house and get ready for a bit of Christmas magic.</p>
        <div class="draw-status">
          <button id="draw-button" class="draw-button" ${filledCount!==capacity || drawCompleted || loading ? "disabled" : ""}>
            ${loading ? "Please wait…" : drawCompleted ? "Draw completed" : "Start Secret Santa"}
          </button>
          <span>${filledCount} of ${capacity} houses occupied</span>
        </div>
        <div class="progress"><span style="width:${capacity?filledCount/capacity*100:0}%"></span></div>
        ${!drawCompleted && filledCount!==capacity ? '<p class="draw-hint">Fill every house to start the draw.</p>' : ""}
      </section>
      <section class="village-scene" aria-label="Christmas village">
        <div class="village-decor"><span>✦</span><span>❄</span><span>✧</span><span>❄</span><span>✦</span></div>
        <div class="shelf-stack">${rows.map(row=>`<div class="shelf-row"><div class="houses">${row.map(h=>houseMarkup(h.house_no,h.occupied,h.door_symbol)).join("")}</div><div class="shelf"></div></div>`).join("")}</div>
      </section>
      <p class="village-footnote">${drawCompleted ? "The draw is complete! Open your house with your PIN to see your letter." : filledCount===capacity ? "All houses are occupied. Start the Secret Santa draw!" : "Select a free house to register. One person per house."}</p>
      ${selectedHouse!==null && !drawCompleted ? registrationPanel() : ""}
      ${selectedHouse!==null && drawCompleted && !letter ? pinPanel() : ""}
      ${letterLoading ? '<section class="registration-card"><p>Opening your letter…</p></section>' : ""}
      ${letter ? letterPanel() : ""}
      ${error ? `<div class="notice error">${escapeHtml(error)}</div>` : ""}
      <footer>Made for warm wishes and thoughtful surprises ✦</footer>
    </main>`;

  document.querySelector("#draw-button")?.addEventListener("click", startDraw);
  document.querySelectorAll(".house-slot").forEach(btn => btn.addEventListener("click", () => {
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
}

function renderVillageError() {
  app.innerHTML=`<main class="wrap"><header><a class="brand" href="./"><b>✦</b> Christmas Village</a></header><section class="error-page"><div>❄</div><h1>Oh, no!</h1><p>${escapeHtml(error)}</p><a href="./">Back to home</a></section></main>`;
}

loadVillage();
