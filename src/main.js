import "./style.css";
import { supabase, isSupabaseConfigured } from "./supabase.js";
const app=document.querySelector("#app");
let capacity=8, loading=false, error="", gameId=null;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function render(){
app.innerHTML=`<main class="wrap"><header><a class="brand" href="./"><b>✦</b> Christmas Village</a><span>A little village. A little Christmas magic.</span></header>
<section class="hero"><small>✦ &nbsp; SECRET SANTA, REIMAGINED</small><h1>Make room for<br><em>Christmas magic.</em></h1><p>Create your own little Christmas village and invite friends to become part of the Secret Santa game.</p></section>
<section class="panel"><div class="eyebrow">ORGANIZER</div><h2>Create a village</h2><label for="capacity">Number of participants</label><div class="range"><input id="capacity" type="range" min="3" max="50" value="${capacity}"><output>${capacity}</output></div><p class="hint">Choose between 3 and 50 participants. Each person gets one house.</p>
<button id="create" ${!isSupabaseConfigured||loading?"disabled":""}>${loading?"Creating…":"Create Christmas Village"} <span>↗</span></button>
${!isSupabaseConfigured?'<div class="notice warn"><b>Supabase is not connected yet.</b><br>Add your project URL and public key to the .env file. See SETUP.md.</div>':""}
${error?`<div class="notice error">${esc(error)}</div>`:""}
${gameId?`<div class="notice success"><b>Your village is ready.</b><br>Share this link with participants:<div class="share"><input id="sharelink" readonly value="${esc(location.origin+location.pathname+"?game="+gameId)}"><button id="copy">Copy</button></div><small>Anyone with this link can join while registration is open.</small></div>`:""}</section>
<section class="preview"><small>A PLACE FOR EVERYONE</small><div class="houses">${["#b75f4e","#d3a94f","#628c6a","#63859a","#b47c9a"].map((c,i)=>`<div class="house" style="--house:${c};height:${65+(i%3)*7}px"><i></i><b></b></div>`).join("")}</div><div class="shelf"></div></section><footer>Made for warm wishes and thoughtful surprises ✦</footer></main>`;
document.querySelector("#capacity").addEventListener("input",e=>{capacity=Number(e.target.value);document.querySelector("output").value=capacity;document.querySelector("output").textContent=capacity;});
document.querySelector("#create").addEventListener("click",createGame);
document.querySelector("#copy")?.addEventListener("click",async()=>{const f=document.querySelector("#sharelink");try{await navigator.clipboard.writeText(f.value)}catch{f.select();document.execCommand("copy")}document.querySelector("#copy").textContent="Copied!";});
}
async function createGame(){if(!supabase||loading)return;loading=true;error="";gameId=null;render();const {data,error:err}=await supabase.rpc("cv_create_game",{p_capacity:capacity});loading=false;if(err)error=err.message||"Could not create the village.";else{const row=Array.isArray(data)?data[0]:data;gameId=row?.game_id??row?.id??null;if(!gameId)error="No game ID returned. Check that setup.sql was executed.";}render();}
render();
