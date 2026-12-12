/* =====================================================================
   CLASS MODE (multiplayer). Loaded after the main script in index.html.
   The teacher's device is the "host": it runs the story (reusing enter(),
   the story graph N, scoring, etc.) and broadcasts a view of the current
   scene. Students join with a 4-letter code, build a character, and vote.
   Live messaging + room snapshots use Supabase (Realtime Broadcast + a
   small `rooms` table). Everything is injectable (window.MP_NET) for tests.
   ===================================================================== */
(function(){
"use strict";
const MP_URL="https://cexqqryylpawntvcjymk.supabase.co";
const MP_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNleHFxcnl5bHBhd250dmNqeW1rIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcwNjYzOTgsImV4cCI6MjExMjY0MjM5OH0.xVY_8Akjw3-s1ow8WUFQUQBUC2815O7BXSfljcB05Ws";

/* ---------- transport (Supabase by default) ---------- */
const netDefault={
  _c:null,
  async lib(){
    if(window.supabase&&window.supabase.createClient)return;
    await new Promise((res,rej)=>{const s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";s.onload=res;s.onerror=()=>rej(new Error("Could not load the live-class library. (Class mode only works on the live website, not inside a preview.)"));document.head.appendChild(s)});
  },
  async client(){await this.lib();if(!this._c)this._c=window.supabase.createClient(MP_URL,MP_KEY,{realtime:{params:{eventsPerSecond:20}}});return this._c},
  async loadRoom(code){const c=await this.client();const r=await c.from("rooms").select("state,updated_at").eq("code",code).maybeSingle();if(r.error)throw r.error;return r.data&&r.data.state&&r.data.state.code?r.data.state:null},
  async saveRoom(code,state){const c=await this.client();const r=await c.from("rooms").upsert({code,state,updated_at:new Date().toISOString()});if(r.error)throw r.error},
  async open(code,id,onMsg,onPres){
    const c=await this.client();
    const ch=c.channel("pg-"+code,{config:{broadcast:{self:false},presence:{key:id}}});
    ch.on("broadcast",{event:"m"},m=>onMsg(m.payload));
    ch.on("presence",{event:"sync"},()=>onPres(Object.keys(ch.presenceState())));
    await new Promise((res,rej)=>{ch.subscribe(st=>{if(st==="SUBSCRIBED")res();else if(st==="CHANNEL_ERROR"||st==="TIMED_OUT"||st==="CLOSED")rej(new Error("Could not connect to the class room. Check your internet and try again."))})});
    await ch.track({id});
    return {send:p=>ch.send({type:"broadcast",event:"m",payload:p}),close:()=>{try{c.removeChannel(ch)}catch(e){}}};
  }
};
const NET=()=>window.MP_NET||netDefault;

/* ---------- content: roles, looks, perks ---------- */
const SKINS=["#f8d2b0","#f1b98a","#e0a06f","#b97a4b","#8a5a3a","#5e3b26"];
const COATS=["#2f6fd0","#b3261e","#2d7a45","#8a3aa8","#c8902e","#2a2a3d"];
const ROLES={
  pirate:[
    {id:"nav",e:"🧭",n:"Navigator",d:"Reads maps. Sometimes upside down.",x:{scope:1}},
    {id:"cook",e:"🍳",n:"Cook",d:"Feeds the crew. Mostly with confidence.",x:{apron:1}},
    {id:"fight",e:"⚔️",n:"Swashbuckler",d:"Brave, loud, and slightly dramatic.",x:{patch:1}},
    {id:"bard",e:"🎻",n:"Ship's Bard",d:"Turns every disaster into a song.",x:{book:1}}],
  space:[
    {id:"pilot",e:"🛸",n:"Pilot",d:"Flies the ship. Brakes are a suggestion.",x:{headset:1}},
    {id:"eng",e:"🔧",n:"Engineer",d:"Fixes everything with one wrench and hope.",x:{wrench:1}},
    {id:"sci",e:"🔬",n:"Scientist",d:"Asks 'what does this button do?' scientifically.",x:{goggles:1}},
    {id:"snack",e:"🍪",n:"Snack Officer",d:"Guards the crew's snacks. Fiercely.",x:{apron:1}}]
};
const HATS={pirate:[["tri","Pirate hat"],["bandana","Bandana"],["wild","Wild hair"],["head","Plain hair"]],space:[["helmet","Helmet"],["antenna","Antenna"],["hair","Space hair"],["head","Plain hair"]]};
const ROLELINES={
 pirate:{
  nav:["{n} the Navigator unrolls the map, turns it around twice, and announces it is “probably that way.”","{n} licks a finger, holds it up, and declares the wind to be “wind-shaped.”","{n} points confidently at the horizon. The horizon does not confirm this.","{n} marks an X on the map. It is on the map's coffee stain. Nobody has the heart to say."],
  cook:["{n} the Cook sniffs the air and says, “I can fix this with soup.” Nobody asked about soup.","{n} produces a ladle from nowhere. It feels important.","{n} mutters a recipe that has far too many onions.","{n} offers everyone a snack. The snack looks back at them."],
  fight:["{n} the Swashbuckler strikes a heroic pose and accidentally knocks over a barrel.","{n} draws a sword, admires it, and puts it back for later.","{n} yells “FOR ADVENTURE!” at a seagull. The seagull is unmoved.","{n} flexes. The nearest sleeve gives up first."],
  bard:["{n} the Bard strums a chord and begins a song about this exact moment. It rhymes “doom” with “spoon”.","{n} hums a dramatic tune that nobody asked for and everybody needed.","{n} writes down a line for the ballad: “And lo, they dithered.”","{n} clears their throat. The ship braces for poetry."]},
 space:{
  pilot:["{n} the Pilot cracks their knuckles and presses a button labelled “probably not this one.”","{n} steers with one hand and eats a biscuit with the other. Both go well. Mostly.","{n} says, “Don't worry, I've flown through worse,” and then names nothing.","{n} taps the dashboard twice for luck. The dashboard taps back."],
  eng:["{n} the Engineer hits the console with a wrench. It works. Nobody knows why.","{n} opens a panel, closes it, and says, “Yep. That's a panel.”","{n} hums at a pipe until it stops rattling.","{n} says, “It's not broken, it's... experimental,” and puts tape on it."],
  sci:["{n} the Scientist scans the room and announces, “Fascinating. Also, concerning.”","{n} writes a hypothesis on their sleeve and immediately disproves it.","{n} says, “I have a theory,” and the whole crew leans away.","{n} pokes the strange goo 'for science.' The goo pokes back."],
  snack:["{n} the Snack Officer checks the biscuit count. It is wrong. Someone will answer for this.","{n} produces a snack at exactly the right moment. Morale: restored.","{n} guards the snack drawer with a stare that has ended arguments.","{n} whispers, “We have exactly one emergency cookie. Choose wisely.”"]}
};
/* Role perks: at hub scenes, a player's role unlocks a special action (one time each). [button, result, bonus coins] */
const PERKS={
 pirate:{
  deck:{nav:["🧭 Navigator: check the map before we sail","The Navigator finds a shortcut marked “Definitely Not A Trap.” It is, in fact, a trap, but a small and profitable one.",2],
        cook:["🍳 Cook: make a emergency pot of soup","The soup is awful and weirdly beloved. The crew pays three coins for seconds out of pure fear.",2],
        fight:["⚔️ Swashbuckler: lead a heroic sword drill","The drill goes well until the mop gets involved. A passing merchant tips the crew for the show.",2],
        bard:["🎻 Bard: compose a rousing sea shanty","The shanty has seventeen verses and a key change. Morale soars. So does the tip jar.",2]},
  island:{nav:["🧭 Navigator: find the tide pools","The Navigator follows a crab to a pool full of shiny things. The crab wants ten percent.",1],
        cook:["🍳 Cook: forage for lunch","The Cook finds seven mushrooms, six of which are fine. Nobody asks about the seventh.",1],
        fight:["⚔️ Swashbuckler: duel a coconut","The coconut loses. Inside is a coin, which seems suspicious but welcome.",1],
        bard:["🎻 Bard: perform for the seagulls","The seagulls throw coins. Probably accidentally. Possibly they were trying to leave.",1]}},
 space:{
  s_bridge:{pilot:["🛸 Pilot: run a flight check","The Pilot finds a loose credit chip between the seat cushions. Peak flight safety.",2],
        eng:["🔧 Engineer: tighten every loose bolt","The Engineer tightens a bolt and the ship hums happier. A bolt falls out later, but that is future-crew's problem.",2],
        sci:["🔬 Scientist: scan the ship for anomalies","The scanner reports three anomalies. Two are the Scientist's lunch. The third is a stash of credits.",2],
        snack:["🍪 Snack Officer: inventory the snack locker","The inventory turns up a forgotten tin of credits, hidden beneath the emergency biscuits.",2]},
  s_planet:{pilot:["🛸 Pilot: do a showy flyby","The flyby is very showy. A passing trader throws a credit at the window in approval.",1],
        eng:["🔧 Engineer: salvage a few parts","The Engineer holds up a shiny part and says “I'll sell this later.” Credits appear.",1],
        sci:["🔬 Scientist: sample the strange soil","The soil is mostly glitter. The glitter is mostly credits. Science is a wonderful thing.",1],
        snack:["🍪 Snack Officer: trade snacks with a local","The local hands over credits for exactly one biscuit. Everybody calls this a fair deal.",1]}}
};

/* ---------- helpers ---------- */
const $q=id=>document.getElementById(id);
const rid=()=>Math.random().toString(36).slice(2,10);
const CODEA="ABCDEFGHJKMNPQRSTUVWXYZ";
const newCode=()=>Array.from({length:4},()=>CODEA[Math.floor(Math.random()*CODEA.length)]).join("");
const clip=(s,n)=>String(s==null?"":s).replace(/[\u0000-\u001f]/g," ").trim().slice(0,n);
function clean(html){
  const t=document.createElement("template");t.innerHTML=String(html||"");
  t.content.querySelectorAll("script,iframe,object,embed,link,style,meta,form,input,textarea,button,svg,img,video,audio").forEach(e=>e.remove());
  t.content.querySelectorAll("*").forEach(e=>{[...e.attributes].forEach(a=>{if(/^on/i.test(a.name)||/^(href|src|style)$/i.test(a.name))e.removeAttribute(a.name)})});
  return t.innerHTML;
}
const roleOf=(w,id)=>(ROLES[w]||ROLES.pirate).find(r=>r.id===id)||(ROLES[w]||ROLES.pirate)[0];
const petIds=w=>Object.keys(PETS).filter(k=>k==="shihtzu"||(PETS[k].world||"pirate")===w).sort((a,b)=>(a==="shihtzu")-(b==="shihtzu"));
const defaultPet=w=>petIds(w).find(k=>k!=="shihtzu");
function sanitizeProfile(p,w){
  p=p||{};const roles=ROLES[w]||ROLES.pirate;
  return {
    name:clip(p.name,16)||"Crew",
    role:roles.some(r=>r.id===p.role)?p.role:roles[0].id,
    skin:SKINS.includes(p.skin)?p.skin:SKINS[1],
    coat:COATS.includes(p.coat)?p.coat:COATS[0],
    hat:(HATS[w]||HATS.pirate).some(h=>h[0]===p.hat)?p.hat:(HATS[w]||HATS.pirate)[0][0],
    pet:petIds(w).includes(p.pet)?p.pet:defaultPet(w),
    say:clip(p.say,40)
  };
}
function lookOpts(p,w){const r=roleOf(w,p.role);return Object.assign({skin:p.skin,coat:p.coat,hat:p.hat,pants:w==="space"?"#c9d0e0":"#3a2a2a"},r.x)}
function avatar(p,w,px){return `<svg viewBox="-48 -170 96 178" width="${px||56}" height="${Math.round((px||56)*1.85)}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${person(0,0,1,lookOpts(p,w))}</svg>`}

/* ---------- CSS ---------- */
const css=document.createElement("style");css.textContent=`
#vMP .mpbig{font:700 54px/1 Orbitron,"Pirata One",monospace;letter-spacing:.18em;text-align:center;color:var(--red);margin:6px 0}
#vMP .mpparty{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin:6px 0 8px}
#vMP .mpp{display:flex;flex-direction:column;align-items:center;font-size:12px;line-height:1.1;width:64px;opacity:.95;border-radius:10px;padding:2px 0}
#vMP .mpp.off{opacity:.4}
#vMP .mpp.spot{background:var(--paper2);box-shadow:0 0 0 2px var(--gold) inset}
#vMP .mpp b{max-width:64px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#vMP .mpspot{text-align:center;font-weight:700;margin:4px 0 8px}
#vMP .opt{display:inline-flex;align-items:center;gap:4px;border:2px solid var(--line);background:var(--paper2);color:var(--ink);border-radius:10px;padding:6px 10px;font:inherit;font-size:15px;cursor:pointer;margin:2px}
#vMP .opt[aria-pressed="true"]{border-color:var(--gold);box-shadow:0 0 0 2px var(--gold) inset;font-weight:700}
#vMP .sw{width:30px;height:30px;border-radius:50%;border:3px solid var(--line);cursor:pointer;padding:0}
#vMP .sw[aria-pressed="true"]{border-color:var(--ink)}
#vMP .badge{float:right;font-size:13px;background:var(--gold);color:#fff;border-radius:999px;padding:0 9px;font-weight:700}
#vMP .ch.mine{border-color:var(--gold);box-shadow:0 0 0 2px var(--gold) inset}
#vMP .ch.lead{border-color:var(--ok)}
#vMP .tpanel{border-top:2px dashed var(--line);margin-top:14px;padding-top:10px}
#vMP .tpanel table{width:100%;border-collapse:collapse;font-size:14px}
#vMP .tpanel td,#vMP .tpanel th{padding:3px 4px;border-bottom:1px solid var(--line);text-align:left}
#vMP .dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#aaa;margin-right:4px}
#vMP .dot.on{background:var(--ok)}
#vMP .ready{animation:mpp 1s infinite alternate}
@keyframes mpp{from{box-shadow:0 0 0 0 var(--ok)}to{box-shadow:0 0 0 6px transparent}}
#vMP .warn{background:#fde3a7;color:#3a2a18;border-radius:8px;padding:6px 10px;margin:6px 0;font-size:14px}
#vMP .cl{background:var(--paper2);border-left:4px solid var(--gold);padding:6px 10px;margin:6px 0;border-radius:6px;font-size:15px}
`;document.head.appendChild(css);

/* ---------- the view container ---------- */
const root=document.createElement("div");root.id="vMP";root.className="card fade";root.hidden=true;
root.innerHTML=`<div id="mpBody"></div>`;
document.querySelector(".wrap").insertBefore(root,$q("vGame"));
const body=$q("mpBody");
const MAINV=["vTitle","vGame","vLog","vBoard","vJ"];
const TOOLB=["bRewind","bSaveJ","bBoard","bJ","bLog"];
const origShow=window.show;
function mpShow(on){
  MAINV.forEach(id=>{$q(id).hidden=on});
  root.hidden=!on;
  TOOLB.forEach(id=>{$q(id).style.display=on?"none":""});
  if(on){window.scrollTo({top:0})}
}
window.show=function(v){if(typeof view!=="undefined"){try{view=v}catch(e){}}root.hidden=true;TOOLB.forEach(id=>{$q(id).style.display=""});return origShow(v)};

/* ---------- state ---------- */
const M={mode:null,net:null,conn:null,S:null,me:null,v:null,myVote:null,step:-1,logs:{},vq:null,vsent:false,hostOnline:true,lastView:0,err:"",tp:false,online:[],hb:null,saveT:null,autoT:null,pubT:null,showLog:false};
window.MP_STATE=M;

function inject(){
  if($q("bClass"))return;
  const row=$q("bStart").parentNode;
  const b=document.createElement("button");b.className="btn alt";b.id="bClass";b.textContent="👥 Class mode (multiplayer)";
  b.onclick=openMenu;row.appendChild(b);
}

/* ---------- menu ---------- */
function stored(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}}
function put(k,v){try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function leave(keep){
  if(M.hb){clearInterval(M.hb);M.hb=null}
  if(M.conn){try{M.conn.close()}catch(e){}M.conn=null}
  M.mode=null;M.S=null;M.v=null;M.me=null;M.myVote=null;M.step=-1;M.vq=null;M.vsent=false;
  if(!keep){}
}
function openMenu(){
  if(M.mode){/* already in a room: just show it */mpShow(true);paint();return}
  mpShow(true);
  const sh=stored("pg-mp-host"),sp=stored("pg-mp-player");
  body.innerHTML=`<h2 class="title">👥 Class mode</h2>
  <p style="text-align:center"><i>One story, the whole class. Each student builds a character, the class votes on every choice, and the teacher steers the ship.</i></p>
  <div class="msg" id="mpErr" style="color:#c33">${esc(M.err||"")}</div>
  <h3>🧑‍🏫 Teacher</h3>
  <p style="margin:0 0 6px;font-size:15px">Start a room, show the code on the projector, and students join on their own devices.</p>
  <div class="row" style="margin-top:0"><button class="btn" data-a="host-pirate">🏴‍☠️ Host Pirate Seas</button><button class="btn" data-a="host-space">🚀 Host Deep Space</button></div>
  ${sh?`<div class="row"><button class="btn alt" data-a="resume-host">↩ Resume my room ${esc(sh.code)}</button></div>`:""}
  <h3>🎒 Student</h3>
  <label for="mpCode"><b>Room code</b></label>
  <div class="row" style="margin-top:4px"><input type="text" id="mpCode" maxlength="4" placeholder="ABCD" style="flex:0 0 130px;width:130px;text-transform:uppercase;letter-spacing:.2em;font-size:22px;text-align:center"><button class="btn" data-a="join">Join ⚓</button></div>
  ${sp?`<div class="row"><button class="btn alt" data-a="rejoin">↩ Rejoin ${esc(sp.code)} as ${esc(sp.p.name)}</button></div>`:""}
  <div class="row"><button class="btn alt" data-a="back">← Back to the title screen</button></div>`;
  M.err="";
}
body.addEventListener("click",async e=>{
  const b=e.target.closest("[data-a]");if(!b)return;const a=b.dataset.a;
  try{
    if(a==="back"){renderTitle();origShow("title");root.hidden=true;TOOLB.forEach(id=>{$q(id).style.display=""});return}
    if(a.startsWith("host-"))return await hostCreate(a.slice(5));
    if(a==="resume-host")return await hostResume(stored("pg-mp-host").code);
    if(a==="join")return await joinStep1(($q("mpCode").value||"").trim().toUpperCase());
    if(a==="rejoin"){const sp=stored("pg-mp-player");return await studentConnect(sp.code,sp.id,sp.p)}
    if(a==="send-join")return await joinFinish();
    if(a==="leave"){leaveRoom();return}
    if(a==="start")return hostStart();
    if(a==="lock")return hostLock();
    if(a==="rewind")return hostRewind();
    if(a==="skip")return hostSkip();
    if(a==="again")return hostAgain();
    if(a==="end-room")return hostEnd();
    if(a==="kick")return hostKick(b.dataset.id);
    if(a==="spot")return hostSpot(b.dataset.id);
    if(a==="nocatch")return hostNoCatch(b.dataset.id);
    if(a==="vcont")return hostVocabContinue();
    if(a==="tlog"){M.showLog=!M.showLog;return paint()}
    if(a==="copylog")return copyLog(b);
    if(a==="auto"){M.S.auto=!M.S.auto;queueSave();return paint()}
    if(a==="pick")return hostPick(b.dataset.i);
    if(a==="vote")return studentVote(b.dataset.i);
    if(a==="savelog")return studentLog();
    if(a==="profile"){return profileEvent(b)}
    if(a==="vans")return studentVocAns(+b.dataset.i);
    if(a==="vnext")return studentVocNext();
  }catch(err){M.err=err&&err.message||String(err);if($q("mpErr"))$q("mpErr").textContent=M.err;else alert(M.err)}
});

function leaveRoom(){
  if(M.mode==="student")put("pg-mp-player",null);
  if(M.mode==="host")put("pg-mp-host",null);
  leave();M.err="";openMenu();
}

/* =======================================================================
   HOST
   ======================================================================= */
function pub(p){return {id:p.id,name:p.name,role:p.role,skin:p.skin,coat:p.coat,hat:p.hat,pet:p.pet,say:p.say}}
function snapState(){
  const S=M.S;
  return {code:S.code,world:S.world,phase:S.phase,order:S.order,players:S.players,logs:S.logs,spotIdx:S.spotIdx,step:S.step,seq:S.seq,kicked:S.kicked,vocab:S.vocab,auto:S.auto,
    G:Object.assign({},G,{hist:G.hist.slice(-30),vq:null}),notes:notes};
}
function queueSave(){
  if(M.mode!=="host")return;clearTimeout(M.saveT);
  M.saveT=setTimeout(()=>{NET().saveRoom(M.S.code,snapState()).catch(()=>{})},700);
}
async function hostCreate(world){
  M.err="";
  let code="",tries=0;
  for(;tries<6;tries++){
    code=newCode();const ex=await NET().loadRoom(code);
    if(!ex)break;
  }
  const S={code,world,phase:"lobby",order:[],players:{},logs:{},spotIdx:0,step:0,seq:0,kicked:[],vocab:{},auto:false};
  M.S=S;setWorld(world);
  G=newGame("Class "+code,defaultPet(world),world);notes=[];
  await hostOpen();
  put("pg-mp-host",{code});
  await NET().saveRoom(code,snapState());
  paint();
}
async function hostResume(code){
  const st=await NET().loadRoom(code);
  if(!st){put("pg-mp-host",null);throw new Error("That room has expired. Start a new one.")}
  M.S={code:st.code,world:st.world,phase:st.phase,order:st.order||[],players:st.players||{},logs:st.logs||{},spotIdx:st.spotIdx||0,step:st.step||0,seq:(st.seq||0)+5,kicked:st.kicked||[],vocab:st.vocab||{},auto:!!st.auto};
  setWorld(st.world);G=st.G;G.hist=G.hist||[];G.vq=null;notes=st.notes||[];
  await hostOpen();paint();
}
async function hostOpen(){
  M.mode="host";M.online=[];
  M.conn=await NET().open(M.S.code,"host",hostMsg,ids=>{M.online=ids;publish();});
  clearInterval(M.hb);M.hb=setInterval(()=>{publish()},12000);
}
function onlineIds(){return M.S.order.filter(id=>M.online.includes(id))}
function hostMsg(m){
  const S=M.S;if(!m||!S||M.mode!=="host")return;
  const id=m.id;
  if(m.t==="join"){
    if(S.kicked.includes(id))return;
    const p=sanitizeProfile(m.p,S.world);p.id=id;
    if(!S.players[id]){S.order.push(id)}
    S.players[id]=Object.assign({vote:null},S.players[id]||{},p);
    publish(true);queueSave();return;
  }
  const pl=S.players[id];if(!pl)return;
  if(m.t==="vote"&&S.phase==="play"){
    const ok=curChoices().some(c=>String(c.i)===String(m.i)&&!c.dis);
    if(ok){pl.vote=String(m.i);publish();maybeAuto()}
  }else if(m.t==="log"&&(S.phase==="play"||S.phase==="end")){
    const n=N[G.node];if(!m.text)return;
    const key=G.node;const e=S.logs[key]||(S.logs[key]={title:n.t,prompt:clip(n.log||m.prompt||"",300).replace(/<[^>]*>/g,""),entries:{}});
    e.entries[id]={name:pl.name,text:clip(m.text,1500)};
    publish();queueSave();
  }else if(m.t==="voc"&&S.phase==="vocab"){
    S.vocab[id]={right:Math.max(0,Math.min(5,+m.right||0)),words:(m.words||[]).slice(0,5).map(w=>clip(w,30))};
    publish();queueSave();
    if(onlineIds().every(x=>S.vocab[x])&&onlineIds().length)setTimeout(()=>{if(M.S&&M.S.phase==="vocab"&&onlineIds().every(x=>M.S.vocab[x]))hostVocabContinue()},2500);
  }else if(m.t==="bye"){
    pl.gone=1;publish();
  }
}
function curChoices(){
  const n=N[G.node],S=M.S,out=[];
  if(!n||n.end||n.vocab)return out;
  (n.c||[]).forEach((c,i)=>{
    if(c.ifFlag&&!G.flags[c.ifFlag])return;
    if(c.unlessFlag&&G.flags[c.unlessFlag])return;
    const done=c.doneFlag&&G.flags[c.doneFlag];const why=done?"":lockMsg(c);
    out.push({i,t:c.t.replace(/\{name\}/g,G.name),dis:!!(why||done),why,done:!!done});
  });
  const pk=((PERKS[S.world]||{})[G.node])||{};
  Object.keys(pk).forEach(r=>{
    const here=onlineIds().some(id=>S.players[id].role===r);
    const fl="pk_"+G.node+"_"+r;
    if(here&&!G.flags[fl])out.push({i:"p:"+r,t:pk[r][0],dis:false,perk:true,role:r});
  });
  return out;
}
function setSpot(){const S=M.S;if(!S.order.length)return;const on=onlineIds();for(let k=0;k<S.order.length;k++){S.spotIdx=(S.spotIdx+1)%S.order.length;const id=S.order[S.spotIdx];if(!on.length||on.includes(id)){if(!S.players[id].gone)break}}}
function spotP(){const S=M.S;return S.players[S.order[S.spotIdx%Math.max(1,S.order.length)]]||null}
function tally(){
  const S=M.S,t={},voters=[];
  onlineIds().forEach(id=>{const v=S.players[id].vote;if(v!=null){t[v]=(t[v]||0)+1;voters.push(id)}});
  return {t,voters};
}
function buildView(){
  const S=M.S;
  const v={t:"view",seq:++S.seq,code:S.code,world:S.world,phase:S.phase,step:S.step,
    players:S.order.filter(id=>!S.players[id].gone).map(id=>Object.assign(pub(S.players[id]),{on:M.online.includes(id)})),
    host:true};
  if(S.phase==="lobby")return v;
  const sp=spotP();
  const n=N[G.node];
  G.name=sp?sp.name:"the crew";G.pet=sp?sp.pet:defaultPet(S.world);
  v.node=G.node;v.title=n.t;v.flags=G.flags;v.items=G.items.map(k=>[ITEMS[k][0],ITEMS[k][1]]);v.gold=G.gold;v.allies=allyCount();v.allyTotal=W().allies.length;
  v.ci=W().ci;v.curs=W().curs;v.spot=sp?sp.id:null;v.spotPet=G.pet;
  v.paras=n.x.map(p=>fill(p));
  if(n.pets&&n.pets[PETS[G.pet].kind])v.paras.push(fill(n.pets[PETS[G.pet].kind]));
  (n.cond||[]).forEach(c=>{if(G.flags[c.flag])v.paras.push(fill(c.text))});
  v.notes=notes.slice();
  if(sp&&S.phase==="play"){
    const lines=(ROLELINES[S.world]||{})[sp.role]||[];
    if(lines.length)v.roleLine=lines[(G.path.length+sp.name.length)%lines.length].replace(/\{n\}/g,esc(sp.name));
    if(sp.say&&G.path.length%3===0)v.catchLine=`${esc(sp.name)} shouts, “${esc(sp.say)}”`;
  }
  if(S.phase==="play"){
    v.choices=curChoices();const tl=tally();v.votes=tl.t;v.voters=tl.voters;v.online=onlineIds().length;
    v.log=n.log?clip(n.log,400).replace(/<[^>]*>/g,""):null;
  }
  if(S.phase==="vocab"){v.vdone=Object.keys(S.vocab).filter(id=>M.online.includes(id)).length;v.vtotal=onlineIds().length;v.log=null}
  if(S.phase==="end"){
    const sc=calcScore();v.score=sc;v.endNo=W().endings.indexOf(G.node)+1;v.endTotal=W().endings.length;v.log=null;
  }
  return v;
}
function publish(now){
  if(M.mode!=="host"||!M.S)return;
  clearTimeout(M.pubT);
  const go=()=>{const v=buildView();M.v=v;if(M.conn)M.conn.send(v);paint();queueSave()};
  if(now)go();else M.pubT=setTimeout(go,120);
}
function stepReset(){M.S.step++;Object.values(M.S.players).forEach(p=>{p.vote=null})}
function hostStart(){
  const S=M.S;if(!S.order.length){M.err="Wait for at least one student to join.";return paint()}
  S.phase="play";S.spotIdx=0;G=newGame("Class "+S.code,defaultPet(S.world),S.world);notes=[];
  const id=G.node;G.visited={};G.name="Class "+S.code;enter(id);S.vocab={};stepReset();
  const n=N[id];S.phase=n.end?"end":n.vocab?"vocab":"play";publish(true);
}
function hostGo(id){
  const S=M.S;if(!N[id])return;
  G.hist.push(snap());if(G.hist.length>40)G.hist.shift();
  G.node=id;G.path.push(id);G.name="Class "+S.code;enter(id);
  stepReset();setSpot();
  const n=N[id];S.phase=n.end?"end":n.vocab?"vocab":"play";if(n.vocab)S.vocab={};
  publish(true);
}
function hostPick(i){
  const S=M.S;if(S.phase!=="play")return;
  const c=curChoices().find(x=>String(x.i)===String(i));if(!c||c.dis)return;
  if(c.perk){
    const r=c.role,pk=PERKS[S.world][G.node][r],fl="pk_"+G.node+"_"+r;
    G.flags[fl]=1;G.gold+=pk[2];notes=[pk[1],`${W().ci} +${pk[2]} ${pk[2]>1?W().curs:W().cur} for the crew.`].map(x=>x);
    stepReset();setSpot();publish(true);return;
  }
  const ch=N[G.node].c[c.i];
  hostGo(ch.chance!=null?(Math.random()<ch.chance?ch.win:ch.lose):ch.to);
}
function hostLock(){
  const S=M.S;if(S.phase!=="play")return;
  const tl=tally();const opts=curChoices().filter(c=>!c.dis);
  if(!opts.length)return;
  let best=0;opts.forEach(c=>{best=Math.max(best,tl.t[c.i]||0)});
  const top=opts.filter(c=>(tl.t[c.i]||0)===best);
  hostPick(top[Math.floor(Math.random()*top.length)].i);
}
function maybeAuto(){
  const S=M.S;if(!S.auto||S.phase!=="play")return;
  const tl=tally();const on=onlineIds();
  if(on.length&&tl.voters.length>=on.length){clearTimeout(M.autoT);const st=S.step;M.autoT=setTimeout(()=>{if(M.S&&M.S.step===st&&M.S.phase==="play")hostLock()},2500)}
}
function hostRewind(){
  const S=M.S;if(!G.hist.length||S.phase==="end"&&false)return;
  const s=JSON.parse(G.hist.pop());G.node=s.node;G.items=s.items;G.gold=s.gold;G.flags=s.flags;G.visited=s.visited;G.path=s.path||G.path;notes=[];
  stepReset();const n=N[G.node];S.phase=n.end?"end":n.vocab?"vocab":"play";if(n.vocab)S.vocab={};publish(true);
}
function hostSkip(){setSpot();M.S.step++;publish(true)}
function hostSpot(id){const S=M.S;const k=S.order.indexOf(id);if(k>=0){S.spotIdx=k;publish(true)}}
function hostKick(id){const S=M.S;if(!S.players[id])return;S.kicked.push(id);S.order=S.order.filter(x=>x!==id);delete S.players[id];if(S.spotIdx>=S.order.length)S.spotIdx=0;publish(true)}
function hostNoCatch(id){const p=M.S.players[id];if(p){p.say="";publish(true)}}
function hostVocabContinue(){
  const S=M.S;if(S.phase!=="vocab")return;
  const res=Object.values(S.vocab);
  const avg=res.length?Math.round(res.reduce((a,r)=>a+r.right,0)/res.length):0;
  const words=[];res.forEach(r=>r.words.forEach(w=>{if(!words.includes(w))words.push(w)}));
  G.vr={right:avg,words:words.slice(0,5),paid:false};G.flags.v_vocab=1;
  hostGo(W().vdone);
}
function hostAgain(){
  const S=M.S;S.phase="lobby";S.step++;publish(true);
  hostStart();
}
async function hostEnd(){
  if(!confirm("End this room for everyone? Make sure you've copied the Class Log first."))return;
  clearInterval(M.hb);
  try{if(M.conn)M.conn.send({t:"view",seq:M.S.seq+1000,phase:"closed",code:M.S.code,players:[],host:true})}catch(e){}
  try{await NET().saveRoom(M.S.code,{})}catch(e){}
  put("pg-mp-host",null);leave();openMenu();
}

/* =======================================================================
   STUDENT
   ======================================================================= */
let prof=null;
async function joinStep1(code){
  M.err="";
  if(!/^[A-Z]{4}$/.test(code))throw new Error("Room codes are 4 letters, like KMRT.");
  const st=await NET().loadRoom(code);
  if(!st||!st.world)throw new Error("Couldn't find room "+code+". Check the code with your teacher.");
  M.joinCode=code;M.joinWorld=st.world;
  const old=stored("pg-mp-player");
  prof=sanitizeProfile(old&&old.p&&old.code!==code?old.p:{name:"",role:null},st.world);
  if(!(old&&old.p&&old.code!==code))prof.name="";
  profileUI();
}
function profileUI(){
  const w=M.joinWorld;mpShow(true);setWorld(w);
  const roles=ROLES[w],hats=HATS[w];
  body.innerHTML=`<h2 class="title">Make your character</h2>
  <div class="msg" id="mpErr" style="color:#c33"></div>
  <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start">
   <div id="mpPrev" style="flex:0 0 110px;text-align:center"></div>
   <div style="flex:1 1 260px">
    <label for="pfName"><b>Character name</b> <small style="color:var(--mute)">(make one up, not your real name!)</small></label>
    <input type="text" id="pfName" maxlength="16" value="${esc(prof.name)}" placeholder="${w==="space"?"e.g. Commander Pickle":"e.g. Captain Wobblebeard"}" style="margin:4px 0 8px">
    <div><b>Job</b></div><div id="pfRole"></div>
    <div><b>Skin</b></div><div id="pfSkin"></div>
    <div><b>Outfit</b></div><div id="pfCoat"></div>
    <div><b>Hat / hair</b></div><div id="pfHat"></div>
    <div><b>Sidekick</b></div><div id="pfPet"></div>
    <label for="pfSay"><b>Catchphrase</b> <small style="color:var(--mute)">(shouted now and then, keep it kind and funny)</small></label>
    <input type="text" id="pfSay" maxlength="40" value="${esc(prof.say)}" placeholder="e.g. Stay calm, it's probably fine!" style="margin:4px 0 8px">
   </div></div>
  <div class="row"><button class="btn" data-a="send-join">Join the adventure ⚓</button><button class="btn alt" data-a="back">Cancel</button></div>`;
  profileDraw();
  $q("pfName").oninput=e=>{prof.name=e.target.value};
  $q("pfSay").oninput=e=>{prof.say=e.target.value};
}
function profileDraw(){
  const w=M.joinWorld;
  $q("mpPrev").innerHTML=avatar(prof,w,100);
  $q("pfRole").innerHTML=ROLES[w].map(r=>`<button class="opt" data-a="profile" data-k="role" data-v="${r.id}" aria-pressed="${prof.role===r.id}" title="${esc(r.d)}">${r.e} ${r.n}</button>`).join("");
  $q("pfSkin").innerHTML=SKINS.map(c=>`<button class="sw" data-a="profile" data-k="skin" data-v="${c}" style="background:${c}" aria-pressed="${prof.skin===c}" aria-label="skin ${c}"></button>`).join("");
  $q("pfCoat").innerHTML=COATS.map(c=>`<button class="sw" data-a="profile" data-k="coat" data-v="${c}" style="background:${c}" aria-pressed="${prof.coat===c}" aria-label="outfit ${c}"></button>`).join("");
  $q("pfHat").innerHTML=HATS[w].map(h=>`<button class="opt" data-a="profile" data-k="hat" data-v="${h[0]}" aria-pressed="${prof.hat===h[0]}">${h[1]}</button>`).join("");
  $q("pfPet").innerHTML=petIds(w).map(k=>`<button class="opt" data-a="profile" data-k="pet" data-v="${k}" aria-pressed="${prof.pet===k}">${PETS[k].emoji} ${PETS[k].name}</button>`).join("");
  const r=ROLES[w].find(x=>x.id===prof.role);
}
function profileEvent(b){prof[b.dataset.k]=b.dataset.v;profileDraw()}
async function joinFinish(){
  prof.name=clip($q("pfName").value,16);prof.say=clip($q("pfSay").value,40);
  if(!prof.name)throw new Error("Give your character a name first.");
  const p=sanitizeProfile(prof,M.joinWorld);
  const id=(stored("pg-mp-player")||{}).id||rid();
  await studentConnect(M.joinCode,id,p);
}
async function studentConnect(code,id,p){
  M.err="";
  const st=await NET().loadRoom(code);
  if(!st||!st.world){put("pg-mp-player",null);throw new Error("That room isn't open any more.")}
  M.mode="student";M.me={id,code,p};M.world=st.world;M.logs=M.logs||{};
  setWorld(st.world);mpShow(true);
  put("pg-mp-player",{code,id,p});
  M.v=null;M.lastView=Date.now();M.hostOnline=true;
  M.conn=await NET().open(code,id,studentMsg,ids=>{M.hostOnline=ids.includes("host");paint()});
  M.conn.send({t:"join",id,p});
  clearInterval(M.hb);M.hb=setInterval(()=>{
    if(!M.v||Date.now()-M.lastView>25000){try{M.conn.send({t:"join",id,p})}catch(e){}}
    paint(true);
  },8000);
  paint();
}
function studentMsg(m){
  if(!m||m.t!=="view"||M.mode!=="student")return;
  if(m.phase==="closed"){put("pg-mp-player",null);M.err="Your teacher closed the room.";leave();openMenu();return}
  if(M.v&&m.seq<M.v.seq&&m.seq>M.v.seq-500)return;
  const prev=M.v;M.lastView=Date.now();M.v=m;
  const mine=m.players.find(p=>p.id===M.me.id);
  if(m.step!==M.step){
    M.myVote=null;
    if(m.phase==="vocab"&&m.node){M.vq=null;M.vsent=false}
    if(m.node&&(!prev||prev.node!==m.node||m.step!==M.step)){try{play(NODESFX[m.node]||"page")}catch(e){}}
    M.step=m.step;
  }
  if(!mine&&m.phase!=="lobby"||(!mine&&m.players.length&&M.v.seq>2)){/* host doesn't know us (reload or kicked): re-announce */}
  paint();
}
function studentVote(i){
  const v=M.v;if(!v||v.phase!=="play")return;
  M.myVote=String(i);M.conn.send({t:"vote",id:M.me.id,i:String(i)});paint();
}
function studentLog(){
  const t=$q("mpLogIn").value.trim();if(!t){$q("mpLogMsg").textContent="Write something first!";return}
  M.logs[M.v.node]={prompt:M.v.log,text:t};
  M.conn.send({t:"log",id:M.me.id,text:t,prompt:M.v.log});
  $q("mpLogMsg").textContent="✓ Sent to your teacher's Class Log";
}
/* student vocab test (own copy of the Word Test, results go to the class) */
function studentVocAns(i){
  const q=M.vq;if(!q||q.picked>=0)return;
  q.picked=i;const cur=q.qs[q.i];if(i===cur.ans){q.right++;q.right_words.push(cur.entry)}
  try{play(i===cur.ans?"ding":"buzz")}catch(e){}paint();
}
function studentVocNext(){
  const q=M.vq;if(!q)return;
  if(q.i<q.qs.length-1){q.i++;q.picked=-1;paint();return}
  M.vsent=true;
  M.conn.send({t:"voc",id:M.me.id,right:q.right,words:q.right_words.map(x=>x.w)});
  q.right_words.forEach(x=>{if(!P.words.some(p=>p.w===x.w))P.words.push({w:x.w,pos:x.pos,d:x.d})});
  paint();
}

/* =======================================================================
   PAINT (shared by host & students)
   ======================================================================= */
function partyHtml(v){
  const ps=v.players,show=ps.slice(0,12);
  return `<div class="mpparty">`+show.map(p=>`<div class="mpp ${p.on?"":"off"} ${v.spot===p.id?"spot":""}" title="${esc(p.name)} · ${esc(roleOf(v.world,p.role).n)}">${avatar(p,v.world,44)}<b>${esc(p.name)}</b><span>${roleOf(v.world,p.role).e}${PETS[p.pet]?PETS[p.pet].emoji:""}</span></div>`).join("")+(ps.length>12?`<div class="mpp"><b>+${ps.length-12} more</b></div>`:"")+`</div>`;
}
function paint(soft){
  if(root.hidden||!M.mode)return;
  const v=M.v;
  if(M.mode==="host"&&!v){M.v=buildView();return paint()}
  if(!v){body.innerHTML=`<h2 class="title">Joining room ${esc(M.me.code)}…</h2><p style="text-align:center"><i>Waiting for the teacher's screen.</i></p><div class="row"><button class="btn alt" data-a="leave">Leave</button></div>`;return}
  if(soft&&M.mode==="student"&&document.activeElement&&/^(mpLogIn)$/.test(document.activeElement.id))return;
  const keepLog=$q("mpLogIn")?$q("mpLogIn").value:null,hadFocus=document.activeElement&&document.activeElement.id==="mpLogIn";
  setWorld(v.world);
  const host=M.mode==="host";
  let h="";
  const wait=(!host&&(!M.hostOnline||Date.now()-M.lastView>30000))?`<div class="warn">⚠️ Can't see the teacher's screen right now. Hang on, it will reconnect by itself.</div>`:"";
  if(v.phase==="lobby"){
    h=`<h2 class="title">Room code</h2><div class="mpbig">${esc(v.code)}</div>
    <p style="text-align:center">${host?`Students: open this page, tap <b>Class mode</b>, and type the code.<br><small style="color:var(--mute)">${esc(location.host||"")}${esc(location.pathname||"")}</small>`:`You're in! Waiting for your teacher to start the adventure…`}</p>
    ${wait}${partyHtml(v)}<p style="text-align:center"><b>${v.players.length}</b> in the crew</p>`;
    if(M.err)h+=`<div class="warn">${esc(M.err)}</div>`;
    h+=`<div class="row">${host?`<button class="btn" data-a="start">⚓ Start the adventure</button>`:""}<button class="btn alt" data-a="${host?"end-room":"leave"}">${host?"Close room":"Leave"}</button></div>`;
    if(host)h+=teacherRoster(v);
    body.innerHTML=h;return;
  }
  const sp=v.players.find(p=>p.id===v.spot);
  /* shared stub G so sceneSVG & friends can draw this scene on any device */
  if(!host){G={world:v.world,name:sp?sp.name:"the crew",pet:v.spotPet||"parrot",node:v.node,items:[],gold:v.gold,flags:v.flags||{},visited:{},hist:[],path:[],scored:false}}
  const key=[v.phase,v.step,v.node,v.spot,v.gold,v.allies,(v.notes||[]).length,v.players.map(p=>p.id+(p.on?1:0)+p.name+p.say).join(","),wait?1:0].join("|");
  if(M.topKey!==key||!$q("mpTop")){
    M.topKey=key;
    MPLOOK=sp?lookOpts(sp,v.world):null;
    const scene=N[v.node]?sceneSVG(v.node,v.title):"";
    let t=wait;
    t+=`<div class="hud"><span class="pill">🏠 Room ${esc(v.code)}</span><span class="pill">${v.ci} ${v.gold}</span><span class="pill">🤝 ${v.allies}/${v.allyTotal} allies</span>${(v.items||[]).map(i=>`<span class="pill">${i[0]} ${esc(i[1])}</span>`).join("")}</div>`;
    t+=partyHtml(v);
    t+=`<div class="art">${scene}</div>`;
    if(sp&&v.phase!=="end")t+=`<div class="mpspot">🎤 Spotlight: <b>${esc(sp.name)}</b> the ${esc(roleOf(v.world,sp.role).n)} ${roleOf(v.world,sp.role).e}</div>`;
    t+=`<h2 class="title">${esc(v.title)}</h2>`;
    t+=v.paras.map(p=>`<p>${clean(p)}</p>`).join("");
    if(v.roleLine)t+=`<p><i>${clean(v.roleLine)}</i></p>`;
    if(v.catchLine)t+=`<p><i>${clean(v.catchLine)}</i></p>`;
    t+=(v.notes||[]).map(x=>`<div class="notes"><div class="n">${clean(x)}</div></div>`).join("");
    body.innerHTML=`<div id="mpTop">${t}</div><div id="mpDyn"></div>`;
  }
  h="";
  if(v.phase==="play"){
    if(v.log){h+=`<div class="log"><label for="mpLogIn">✍️ Captain's Log: ${esc(v.log)}</label>`+(host?`<p style="font-size:14px"><i>Students are writing this on their devices. Their answers will appear in your Class Log.</i></p>`:`<textarea id="mpLogIn" placeholder="Write here, then send it to your teacher's Class Log..."></textarea><div class="row"><button class="btn alt" data-a="savelog">Send to the Class Log</button><span id="mpLogMsg" class="msg">${M.logs[v.node]?"✓ Sent. You can send again to replace it.":""}</span></div>`)+`</div>`}
    const tl=v.votes||{};const mx=Math.max(0,...Object.values(tl));
    h+=`<div class="choices">`+(v.choices||[]).map(c=>{
      const n=tl[c.i]||0;
      const mine=!host&&M.myVote===String(c.i);
      const lead=mx>0&&n===mx;
      const lbl=(c.perk?"⭐ ":"")+esc(c.t);
      return `<button class="ch ${mine?"mine":""} ${lead&&host?"lead":""}" data-a="${host?"pick":"vote"}" data-i="${esc(String(c.i))}" ${c.dis?"disabled":""}><span class="badge" ${n?"":'style="visibility:hidden"'}>${n}</span>${mine?"✓ ":""}${lbl}${c.dis?`<small>${esc(c.why||"Done")}</small>`:""}</button>`}).join("")+`</div>`;
    h+=`<p style="font-size:14px;color:var(--mute);text-align:center">🗳️ ${(v.voters||[]).length} of ${v.online||0} have voted${host?" · tap a choice to pick it for the class, or lock in the vote":!M.myVote?" · tap a choice to cast your vote":" · you can change your vote until the teacher locks it in"}</p>`;
  }
  if(v.phase==="vocab"){
    if(host){h+=`<div class="cl">📜 Word Test in progress: <b>${v.vdone}</b> of <b>${v.vtotal}</b> finished. The crew earns ${v.curs} for the class average.</div>`}
    else h+=vocabStudent(v);
  }
  if(v.phase==="end"){
    h+=`<div class="endtag">THE END · Ending ${v.endNo} of ${v.endTotal}</div><div class="score"><div><span>${v.ci} ${esc(v.curs)} (${v.gold} × 10)</span><span>${v.score.gold}</span></div><div><span>🤝 Allies (${v.allies} × 25)</span><span>${v.score.allies}</span></div><div><span>🏁 Ending bonus</span><span>${v.score.bonus}</span></div><div class="tot"><span>Class score</span><span>${v.score.total}</span></div></div>`;
    const mine=Object.keys(M.logs||{}).length;
    if(!host&&mine)h+=`<p><b>Your log entries</b></p>`+Object.values(M.logs).map(l=>`<div class="cl"><small>${esc(l.prompt||"")}</small><br>${esc(l.text).replace(/\n/g,"<br>")}</div>`).join("");
    if(!host)h+=`<p style="text-align:center"><i>Great teamwork, crew! Wait for your teacher to start another adventure.</i></p>`;
  }
  if(host)h+=teacherPanel(v);
  else h+=`<div class="row"><button class="btn alt" data-a="leave">Leave the room</button></div>`;
  $q("mpDyn").innerHTML=h;
  if(keepLog!=null&&$q("mpLogIn")){$q("mpLogIn").value=keepLog;if(hadFocus)$q("mpLogIn").focus()}
}
let MPLOOK=null;
function vocabStudent(v){
  if(M.vsent)return `<div class="cl">✅ You finished the Word Test! Waiting for the rest of the class (${v.vdone} of ${v.vtotal} done)…</div>`;
  if(!M.vq){setWorld(v.world);M.vq=makeVQ()}
  const q=M.vq,cur=q.qs[q.i],e=cur.entry;
  const prompt=cur.mode==="blank"?`<b>Fill in the blank.</b> Which word best completes the sentence?<br><i>“${esc(e.s).replace("____","<u>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</u>")}”</i>`:`<b>Meaning in context.</b> In this sentence, what does <b>${esc(e.w)}</b> most nearly mean?<br><i>“${esc(e.s).replace("____","<b>"+esc(e.w)+"</b>")}”</i>`;
  let h=`<div class="pill" style="display:inline-block">📜 Word ${q.i+1} of ${q.qs.length} · ✓ ${q.right} correct</div><div style="font-size:17px;margin:6px 0">${prompt}</div><div class="choices">`;
  cur.opts.forEach((o,i)=>{
    const st=q.picked>=0?(i===cur.ans?"border-color:var(--ok);opacity:1":i===q.picked?"border-color:#d33":""):"";
    h+=`<button class="ch" style="${st}" data-a="vans" data-i="${i}" ${q.picked>=0?"disabled":""}>${esc(o)}</button>`;
  });
  h+=`</div>`;
  if(q.picked>=0){const ok=q.picked===cur.ans;h+=`<div class="score"><b>${ok?"✓ Correct!":"✗ Not quite."}</b> <b>${esc(e.w)}</b> <i>(${esc(e.pos)})</i>: ${esc(e.d)}.</div><div class="choices"><button class="ch" data-a="vnext">${q.i===q.qs.length-1?"Finish the test 📜":"Next word →"}</button></div>`}
  return h;
}
function teacherRoster(v){
  const S=M.S;
  const rows=v.players.map(p=>{const pl=S.players[p.id]||{};return `<tr><td><span class="dot ${p.on?"on":""}"></span>${esc(p.name)}</td><td>${roleOf(v.world,p.role).e} ${esc(roleOf(v.world,p.role).n)}</td><td>${PETS[p.pet]?PETS[p.pet].emoji:""}</td><td>${p.say?`“${esc(p.say)}” <button class="btn alt sm" data-a="nocatch" data-id="${p.id}" title="Remove catchphrase">🧼</button>`:""}</td><td>${(v.voters||[]).includes(p.id)?"✓":""}</td><td style="white-space:nowrap"><button class="btn alt sm" data-a="spot" data-id="${p.id}" title="Put in the spotlight">🎤</button> <button class="btn alt sm" data-a="kick" data-id="${p.id}" title="Remove from room">✖</button></td></tr>`}).join("");
  return `<div class="tpanel"><h3>🧑‍🏫 Crew</h3><table><thead><tr><th>Name</th><th>Job</th><th></th><th>Catchphrase</th><th>Vote</th><th></th></tr></thead><tbody>${rows||`<tr><td colspan="6"><i>Nobody yet.</i></td></tr>`}</tbody></table></div>`;
}
function classLogHtml(){
  const S=M.S,keys=Object.keys(S.logs);
  if(!keys.length)return `<p><i>No log entries yet. They appear when students answer the ✍️ prompts.</i></p>`;
  return keys.map(k=>{const e=S.logs[k];return `<h3 style="font-size:19px">${esc(e.title)}</h3><p style="margin:0 0 4px"><small>${esc(e.prompt)}</small></p>`+Object.values(e.entries).map(x=>`<div class="cl"><b>${esc(x.name)}:</b> ${esc(x.text).replace(/\n/g,"<br>")}</div>`).join("")}).join("");
}
async function copyLog(b){
  const S=M.S;const t=Object.values(S.logs).map(e=>`${e.title}\n(${e.prompt})\n`+Object.values(e.entries).map(x=>`- ${x.name}: ${x.text}`).join("\n")).join("\n\n");
  try{await navigator.clipboard.writeText(t||"(empty)");b.textContent="✓ Copied"}catch(err){b.textContent="Couldn't copy"}
}
function teacherPanel(v){
  const S=M.S;
  const allIn=v.phase==="play"&&v.online>0&&(v.voters||[]).length>=v.online;
  let h=`<div class="tpanel"><h3>🧑‍🏫 Teacher controls</h3><div class="row" style="margin-top:0">`;
  if(v.phase==="play")h+=`<button class="btn ${allIn?"ready":""}" data-a="lock">🗳️ Lock in the class vote${allIn?" (everyone's voted!)":""}</button>`;
  if(v.phase==="vocab")h+=`<button class="btn" data-a="vcont">Continue (${v.vdone}/${v.vtotal} done)</button>`;
  if(v.phase==="end")h+=`<button class="btn" data-a="again">🔁 New adventure, same crew</button>`;
  h+=`<button class="btn alt" data-a="rewind" ${G.hist.length?"":"disabled"}>↩ Rewind</button>`;
  if(v.phase==="play")h+=`<button class="btn alt" data-a="skip">🎤 Next spotlight</button>`;
  h+=`<button class="btn alt" data-a="auto">${S.auto?"☑":"☐"} Auto-advance when all voted</button><button class="btn alt" data-a="tlog">📖 Class Log</button></div>`;
  if(M.showLog)h+=`<div style="margin-top:8px">${classLogHtml()}<div class="row"><button class="btn alt" data-a="copylog">Copy the Class Log</button></div></div>`;
  h+=`<p style="font-size:13px;color:var(--mute)">Room <b>${esc(S.code)}</b> · students see names and catchphrases, so remind them to use made-up names. Close the room when you're done.</p>`;
  h+=`<div class="row"><button class="btn alt" data-a="end-room">Close room</button></div></div>`;
  return h+teacherRoster(v);
}

/* the scene's "you" character shows the spotlight player's look */
const _you=CAST.you;
CAST.you=(x,y,s,k)=>MPLOOK&&typeof G!=="undefined"&&G&&M.mode?person(x,y,s,MPLOOK):_you(x,y,s,k);

inject();
/* tiny test/debug hook */
window.MP={M,hostCreate,hostResume,buildView,ROLES,PERKS};
})();
