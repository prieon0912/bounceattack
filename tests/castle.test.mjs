import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {Runtime} from '../public/src/runtime.js';import {registerOriginal} from '../public/src/original-program.js';import {CASTLE,PIECES,promotedPiece} from '../public/src/castle.js';import {stateHash} from '../public/src/frame-sync.js';import {RoomHub} from '../server/rooms.js';import {MemoryStore} from '../server/store.js';
const project=JSON.parse(fs.readFileSync(new URL('../public/data/project.json',import.meta.url)));
function game(side=1,defensive=false,mirror=false){const r=new Runtime(structuredClone(project),{headless:true});registerOriginal(r);r.start({p1:side===1||mirror?35:2,p2:side===2||mirror?35:2,seed:22,skills:side===1?[defensive?'secondary':'primary','primary']:['primary',defensive?'secondary':'primary']});for(let i=0;i<240;i++)r.step();r.globals.set('dqcb',1);r.globals.set('a5tc',1);for(const s of [1,2])if(r.castle.active(s)){const mana=s===1?'qn98':'thom';assert.equal(r.globals.get(mana),100);r.globals.set(mana,20);}r.run=(n,keys=[])=>{r.keys=new Set(keys);for(let i=0;i<n;i++)r.step();};return r;}
const id=(s,a,b)=>s===1?a:b,body=(r,s)=>r.originals.get(id(s,'00h9','n8fg'));
function freeze(r){for(const t of [...r.threads,...r.pending])if(['00h9','n8fg'].includes(t.e.objectId))t.cancelled=true;Object.assign(body(r,1),{x:-15,y:0});Object.assign(body(r,2),{x:15,y:0});r.collisionProvider=()=>false;}
for(const side of [1,2]){
 test(`Castle ${side}: starts as pawn with MP100, respects the native regen pause and blocks unrelated mana grants`,()=>{const r=game(side);assert.equal(r.castle.state(side).form,'pawn');const mana=id(side,'qn98','thom');assert.equal(r.globals.get(mana),20);r.run(600);assert.equal(r.globals.get(mana),20);r.add(body(r,side),mana,15);assert.equal(r.globals.get(mana),20);r.add(body(r,side),id(side,'akf6','7ir2'),-5);r.run(5);assert.equal(r.globals.get(mana),20);assert.deepEqual(r.faults,[]);});
 test(`Castle ${side}: pawn hit earns 20 once, miss earns none, knight hit earns 10`,()=>{const r=game(side);freeze(r);body(r,3-side).x=body(r,side).x+(side===1?1:-1)*15;r.globals.set(id(side,'etjn','846x'),side===1?1:0);r.globals.set(id(side,'qn98','thom'),0);r.run(1,[id(side,69,13)]);r.run(12);assert.equal(r.globals.get(id(side,'qn98','thom')),20);r.castle.state(side).form='knight';r.castle.state(side).until=r.tick+CASTLE.transformTicks;r.castle.state(side).attackAt=0;r.run(1,[id(side,69,13)]);r.run(12);assert.equal(r.globals.get(id(side,'qn98','thom')),30);assert.deepEqual(r.faults,[]);});
 test(`Castle ${side}: check costs 40 and pawn hit returns 30 only once`,()=>{const r=game(side);freeze(r);r.globals.set(id(side,'etjn','846x'),side===1?1:0);r.globals.set(id(side,'qn98','thom'),100);r.run(1,[id(side,82,80)]);r.run(15);assert.equal(r.globals.get(id(side,'qn98','thom')),90);const mana=r.globals.get(id(side,'qn98','thom'));r.run(1,[id(side,82,80)]);assert.equal(r.globals.get(id(side,'qn98','thom')),mana);assert.deepEqual(r.faults,[]);});
 test(`Castle ${side}: castling costs 20, never deals damage or earns mana`,()=>{const r=game(side,true);freeze(r);r.globals.set(id(side,'qn98','thom'),100);const hp=r.globals.get(id(side,'7ir2','akf6'));r.run(1,[id(side,82,80)]);r.run(5);assert.equal(r.globals.get(id(side,'qn98','thom')),80);assert.equal(r.globals.get(id(side,'7ir2','akf6')),hp);assert.equal(r.globals.get(id(side,'cfmd','g4sc')),3);assert.deepEqual(r.faults,[]);});
 test(`Castle ${side}: promotion costs 60, is disabled while transformed, preserves resources and cooldowns on 10-second rollback`,()=>{const r=game(side);freeze(r);r.globals.set(id(side,'qn98','thom'),100);const hp=r.globals.get(id(side,'akf6','7ir2')),state=r.castle.state(side);state.skillAt=r.tick+300;r.random=()=>.99;r.run(1,[id(side,83,40)]);assert.equal(r.globals.get(id(side,'qn98','thom')),40);assert.equal(state.form,'pawn');r.run(18);assert.equal(state.form,'king');assert.equal(state.until-r.tick,600);const until=state.until,skillAt=state.skillAt;r.run(1);r.run(1,[id(side,83,40)]);assert.equal(r.globals.get(id(side,'qn98','thom')),40);assert.equal(state.until,until);r.run(until-r.tick-1);assert.equal(state.form,'king');r.run(1);assert.equal(state.form,'pawn');assert.equal(r.globals.get(id(side,'akf6','7ir2')),hp);assert.equal(r.globals.get(id(side,'qn98','thom')),40);assert.equal(state.skillAt,skillAt);assert.deepEqual(r.faults,[]);});
}
test('promotion probabilities have exact 30/30/20/15/5 boundaries',()=>{const tally={};for(let n=0;n<10000;n++){const piece=promotedPiece(()=>(n+.5)/10000);tally[piece]=(tally[piece]||0)+1;}assert.deepEqual(tally,{knight:3000,bishop:3000,rook:2000,queen:1500,king:500});});
test('Bishop fires diagonally, two hits reward mana once per attack',()=>{const r=game();freeze(r);const state=r.castle.state(1);state.form='bishop';state.until=r.tick+CASTLE.transformTicks;r.globals.set('qn98',0);r.globals.set('etjn',1);body(r,2).x=180;r.run(1,[69]);const shots=r.entities.filter(e=>e.castleEffect==='projectile');assert.equal(shots.length,2);body(r,2).x=body(r,1).x+7;r.run(10);assert.equal(r.globals.get('qn98'),10);assert.deepEqual(r.faults,[]);});
test('all pieces and both skill loadouts execute on both sides without faults',()=>{for(const side of [1,2])for(const form of Object.keys(PIECES))for(const defensive of [false,true]){const r=game(side,defensive);freeze(r);const state=r.castle.state(side);state.form=form;state.until=r.tick+CASTLE.transformTicks;r.globals.set(id(side,'qn98','thom'),100);r.run(1,[id(side,82,80)]);r.run(60);r.run(1,[id(side,69,13)]);r.run(90);assert.deepEqual(r.faults,[],`${side} ${form} ${defensive}`);}});
test('Castle same-character matches have deterministic independent promotion rolls and inputs',()=>{const a=game(1,false,true),b=game(1,false,true);for(let t=0;t<1500;t++){for(const r of [a,b]){r.keys.clear();if(t===0){r.globals.set('qn98',100);r.globals.set('thom',100);r.keys.add(83);r.keys.add(40);}if(t%60<20){r.keys.add(69);r.keys.add(13);}if(t%180===0){r.keys.add(82);r.keys.add(80);}r.step();}if(t%60===0)assert.equal(stateHash(a),stateHash(b));}assert.deepEqual(a.faults,[]);assert.deepEqual(b.faults,[]);});
test('Castle is reachable in original selector with Check/Castling choices and fresh 2P default',()=>{const r=new Runtime(structuredClone(project),{headless:true});registerOriginal(r);r.originalUI=true;r.startProject();r.loadScene('1ckl');for(let i=0;i<15;i++)r.step();const tile=r.entities.find(e=>e.objectId==='ncwe'&&e.clone&&r.num(r.get(e,'eti2'))===35);assert.ok(tile);assert.equal(tile.picture.id,'castle-select');r.globals.set('jx38',1);r.globals.set('16fh',35);r.globals.set('yraj',1);r.secondarySkills.syncSelection();assert.equal(r.secondarySkills.selectionInfo(1).name,'체크');assert.equal(r.secondarySkills.selectKey(82),true);assert.equal(r.secondarySkills.selectionInfo(1).name,'캐슬링');r.globals.set('y75t',35);r.secondarySkills.onSelectionCommand('set_variable',['jx38',2]);r.globals.set('jx38',2);r.secondarySkills.syncSelection();assert.equal(r.secondarySkills.selectionInfo(2).name,'체크');assert.equal(r.secondarySkills.choice(1),'secondary');assert.deepEqual(r.faults,[]);});
test('online matchmaking accepts Castle on either side and preserves Check/Castling in mirror matches',async()=>{const hub=new RoomHub(new MemoryStore()),a={},b={};await hub.matchmake(a,{build:'c'.repeat(64),character:35,skill:'primary'});const room=await hub.matchmake(b,{build:'c'.repeat(64),character:35,skill:'secondary'});assert.equal(room.phase,'playing');assert.equal(room.match.p1,35);assert.equal(room.match.p2,35);assert.deepEqual(room.match.skills,['primary','secondary']);});
test('shield hits earn mana, stealth misses and defensive skills never do',()=>{const r=game();freeze(r);body(r,2).x=0;r.globals.set('etjn',1);r.globals.set('g4sc',30);r.globals.set('qn98',0);r.run(1,[69]);r.run(10);assert.equal(r.globals.get('qn98'),20);r.globals.set('rav6',1);r.castle.state(1).attackAt=0;r.run(1,[69]);r.run(10);assert.equal(r.globals.get('qn98'),20);assert.deepEqual(r.faults,[]);});
test('offline selector locks the dimmed Castle tile while online matchmaking can still mirror',()=>{const r=new Runtime(structuredClone(project),{headless:true});registerOriginal(r);r.originalUI=true;r.startProject();r.loadScene('1ckl');for(let i=0;i<15;i++)r.step();r.globals.set('iqtj',1);for(let i=0;i<2;i++)r.step();const tile=r.entities.find(e=>e.objectId==='ncwe'&&e.clone&&r.num(r.get(e,'eti2'))===35);r.click(tile.x,tile.y);for(let i=0;i<3;i++)r.step();assert.equal(r.globals.get('y75t'),35);assert.equal(r.num(r.globals.get('jx38')),2);r.mouse.x=230;r.mouse.y=120;for(let i=0;i<35;i++)r.step();r.click(tile.x,tile.y);for(let i=0;i<3;i++)r.step();assert.equal(r.num(r.globals.get('jx38')),2);assert.notEqual(r.globals.get('s5vb'),35);assert.equal(r.globals.get('jc9i'),35);assert.deepEqual(r.faults,[]);});
test('all six Castle forms use the same body dimensions and visible size as the original fighter, on both sides',()=>{for(const side of [1,2]){const r=game(side),e=r.originals.get(id(side,'n230','ocqj')),reference=r.originals.get(id(side,'ocqj','n230'));for(const form of Object.keys(PIECES)){r.castle.state(side).form=form;r.castle.state(side).until=r.tick+CASTLE.transformTicks;r.run(1);assert.equal(e.width,reference.width);assert.equal(e.height,reference.height);assert.ok(Math.abs(r.size(e)-r.size(reference))<1e-9,`${side} ${form}`);assert.ok(Math.abs(Math.abs(e.scaleX)-Math.abs(reference.scaleX))<1e-9);}}});

test('Castle carries a separate flat piece, follows facing and form, and hides it while invisible',()=>{for(const side of [1,2]){const r=game(side);for(const form of Object.keys(PIECES)){r.castle.state(side).form=form;r.castle.state(side).until=r.tick+600;for(const direction of [-1,1]){r.globals.set(id(side,'etjn','846x'),direction===1?1:0);r.run(1);const held=r.entities.filter(e=>!e.dead&&e.castleEffect==='held'&&e.combatSide===side);assert.equal(held.length,1);assert.equal(held[0].picture.id,'castle-held-'+form);assert.equal(held[0].x,body(r,side).x+direction*7);assert.ok(Math.abs(r.size(held[0])-CASTLE.heldSize)<1e-9);assert.equal(Math.sign(held[0].scaleX),direction);}}r.globals.set(id(side,'ob2m','rav6'),1);r.run(1);assert.equal(r.entities.find(e=>!e.dead&&e.castleEffect==='held'&&e.combatSide===side).visible,false);assert.deepEqual(r.faults,[]);}});

test('Castle hit mana follows native mode ratios, once per attack and with the same cap',()=>{for(const side of [1,2]){const r=game(side);for(const [mode,scale]of [[1,.625],[2,1],[3,1.875]])for(const form of ['pawn','knight'])for(const kind of ['basic','skill']){r.globals.set('75q1',mode);r.globals.set(id(side,'qn98','thom'),0);const attack={kind,form,rewarded:false};r.castle.reward(side,attack);const expected=(kind==='basic'?(form==='pawn'?20:10):(form==='pawn'?30:20))*scale;assert.equal(r.globals.get(id(side,'qn98','thom')),expected);r.castle.reward(side,attack);assert.equal(r.globals.get(id(side,'qn98','thom')),expected);}r.globals.set(id(side,'qn98','thom'),99);r.castle.reward(side,{kind:'basic',form:'pawn'});assert.equal(r.globals.get(id(side,'qn98','thom')),100);}});
test('pawn basic keeps its buff and Check damages once throughout the 80-unit dash',()=>{for(const side of [1,2]){const r=game(side);freeze(r);const direction=side===1?1:-1;r.globals.set(id(side,'etjn','846x'),direction===1?1:0);body(r,3-side).x=body(r,side).x+direction*60;const hp=r.globals.get(id(side,'7ir2','akf6'));r.castle.basic(side);r.run(6);assert.equal(r.globals.get(id(side,'7ir2','akf6')),hp-4);const x=body(r,side).x;r.globals.set(id(side,'qn98','thom'),100);r.castle.skill(side);r.run(8);assert.ok(Math.abs(body(r,side).x-x-direction*80)<1e-8);assert.equal(r.globals.get(id(side,'7ir2','akf6')),hp-8);assert.equal(PIECES.pawn.range,62.5);}});
test('knight fork second strike hits nearby opponents after the longer dash, grants mana once and locks its full animation',()=>{for(const side of [1,2]){const r=game(side);freeze(r);const direction=side===1?1:-1;r.globals.set(id(side,'etjn','846x'),direction===1?1:0);body(r,3-side).x=body(r,side).x+direction*50;r.castle.state(side).form='knight';r.castle.state(side).until=r.tick+600;r.globals.set(id(side,'qn98','thom'),100);const hp=r.globals.get(id(side,'7ir2','akf6')),tick=r.tick;r.castle.skill(side);assert.equal(r.castle.state(side).actionUntil,tick+12);r.run(8);assert.equal(r.globals.get(id(side,'7ir2','akf6')),hp-8);r.run(4);assert.equal(r.globals.get(id(side,'7ir2','akf6')),hp-12);assert.equal(r.globals.get(id(side,'qn98','thom')),80);assert.deepEqual(r.faults,[]);}});
test('rook knockback uses original recoil variables and the original decay instead of scripted displacement',()=>{for(const side of [1,2]){const r=game(side),idRecoil=id(side,'c9o4','lgp6');r.globals.set(idRecoil,0);r.castle.status(side,{push:15});assert.equal(r.globals.get(idRecoil),9.375);assert.ok(!r.pending.some(t=>t.event==='castle_knockback'));r.run(1);assert.ok(Math.abs(r.globals.get(idRecoil)-9)<1e-9);r.run(9);assert.ok(Math.abs(r.globals.get(idRecoil)-9.375*.96**10)<1e-8);assert.deepEqual(r.faults,[]);}});
test('rook and queen basic projectile ranges receive a further twenty percent increase',()=>{for(const form of ['rook','queen']){const r=game();freeze(r);body(r,2).x=230;r.castle.state(1).form=form;r.castle.state(1).until=r.tick+600;r.globals.set('etjn',1);r.castle.basic(1);r.run(1);const shot=r.entities.find(e=>e.castleEffect==='projectile'),x=body(r,1).x,y=body(r,1).y+2;assert.ok(shot);r.run(60);assert.ok(Math.abs(Math.hypot(shot.x-x,shot.y-y)-PIECES[form].range)<1e-6);assert.deepEqual(r.faults,[]);}});
test('all shield forms reuse original Glams protection art and animation, without extra canvas effects or healing',()=>{for(const side of [1,2])for(const form of ['pawn','rook']){const r=game(side,true);freeze(r);r.castle.state(side).form=form;r.castle.state(side).until=r.tick+600;r.globals.set(id(side,'qn98','thom'),100);const hp=r.globals.get(id(side,'akf6','7ir2'));r.castle.skill(side);const shield=r.entities.find(e=>e.castleEffect==='native-shield'&&e.combatSide===side);assert.ok(shield);assert.equal(shield.picture.fileurl,r.defs.get('5eu9').sprite.pictures[0].fileurl);assert.equal(shield.effects.transparency,45);r.run(3);assert.ok(Math.abs(r.size(shield)-(24-23*.9**3))<1e-9);assert.equal(shield.x,body(r,side).x);r.castle.draw(new Proxy({},{get(){throw Error('custom canvas shield still active');}}));r.run(400);assert.ok(shield.dead);assert.equal(r.globals.get(id(side,'akf6','7ir2')),hp);assert.equal(r.globals.get(id(side,'cfmd','g4sc')),0);assert.deepEqual(r.faults,[]);}});

test('melee swings reuse the original sword-wave asset',()=>{const r=game();freeze(r);r.castle.basic(1);r.run(1);const swing=r.entities.find(e=>e.castleEffect==='melee');assert.ok(swing);assert.equal(swing.picture.fileurl,r.defs.get('hpfj').sprite.pictures[0].fileurl);});
// Execute the real UI update function, including its time accounting, with a simulated clock gap.
const appSource=fs.readFileSync(new URL('../public/src/entry-app.js',import.meta.url),'utf8');
function uiClock(runtime,synced=false){const update=appSource.slice(appSource.indexOf('function update(now) {'),appSource.indexOf('function frame(now) {'));return new Function('runtime','synced',`let last=1000,elapsed=0,searching=false,onlineMode=false,forfeitWin=false,lastProgress=1000,lastRequest=0;const netOverlay={hidden:true};const connection={gameplay(){}};const sync=synced?{advance(r){r.step();return true;},checkpoint(){return 0;}}:null;${update};return update;`)(runtime,synced);}
test('promotion expires after ten real seconds even if drawing or the worker is suspended; both UI paths retain the gap',()=>{for(const synced of [false,true]){const r=game();freeze(r);r.castle.state(1).form='king';r.castle.state(1).until=r.tick+600;const update=uiClock(r,synced),tick=r.tick;for(let i=0;i<24;i++)update(10999);assert.equal(r.castle.state(1).form,'king');update(11000);assert.equal(r.tick-tick,600);assert.equal(r.castle.state(1).form,'pawn');assert.deepEqual(r.faults,[]);}});
test('online input waiting retains elapsed time and catches up across frames when input resumes',()=>{const r=game();freeze(r);r.castle.state(1).form='queen';r.castle.state(1).until=r.tick+600;const updateSource=appSource.slice(appSource.indexOf('function update(now) {'),appSource.indexOf('function frame(now) {'));let ready=false;const sync={advance(rt){if(!ready)return false;rt.step();return true;},checkpoint(){return 0;}};const update=new Function('runtime','sync',`let last=1000,elapsed=0,searching=false,onlineMode=false,forfeitWin=false,lastProgress=1000,lastRequest=0,claimSent=false;const FORFEIT_AFTER=15000,netOverlay={hidden:true},connection={gameplay(){},command(){}};function showNet(){}function hideNet(){}${updateSource};return update;`)(r,sync);update(11000);assert.equal(r.castle.state(1).form,'queen');ready=true;for(let i=0;i<24;i++)update(11000);assert.equal(r.castle.state(1).form,'pawn');assert.deepEqual(r.faults,[]);});


test('Knight can cast Castling in midair with exactly 20 MP',()=>{
 for(const side of [1,2]){
  const r=game(side,true);freeze(r);
  const e=body(r,side),x=e.x,mp=id(side,'qn98','thom');
  e.y=40;
  r.globals.set(id(side,'etjn','846x'),1);
  r.globals.set(mp,20);
  const state=r.castle.state(side);
  state.form='knight';state.until=r.tick+600;
  r.run(10,[id(side,82,80)]);
  assert.ok(Math.abs(e.x-(x-45))<1e-8);
  assert.ok(Math.abs(e.y-40)<1e-8);
  assert.equal(r.globals.get(mp),0);
 }
});


test('thrown pieces regrow smoothly without replacing the intact crown or cross',()=>{
 for(const side of [1,2])for(const form of ['pawn','queen','king']){
  const r=game(side);freeze(r);const st=r.castle.state(side);st.form=form;st.until=r.tick+600;
  r.castle.basic(side);r.run(1);r.run(st.detachUntil-r.tick);
  const held=()=>r.entities.find(e=>!e.dead&&e.castleEffect==='held'&&e.combatSide===side);
  if(form==='pawn')assert.ok(r.size(held())<=1);
  else {assert.match(held().picture.id,/held-empty/);assert.ok(r.entities.some(e=>!e.dead&&e.castleEffect==='regrowing'));}
  r.run(5);
  const part=form==='pawn'?held():r.entities.find(e=>!e.dead&&e.castleEffect==='regrowing');
  if(form==='queen'){assert.ok(Math.abs(r.size(part)-CASTLE.heldSize)<1e-9);assert.ok(part.effects.transparency>0&&part.effects.transparency<100);}else assert.ok(r.size(part)>0&&r.size(part)<CASTLE.heldSize);
  r.run(5);assert.equal(held().picture.id,'castle-held-'+form);assert.ok(Math.abs(r.size(held())-CASTLE.heldSize)<1e-9);
  assert.ok(!r.entities.some(e=>!e.dead&&e.castleEffect==='regrowing'));assert.deepEqual(r.faults,[]);
 }
});
test('slow effects keep gameplay values without spawning duplicate body overlays',()=>{
 const r=game();freeze(r);r.castle.status(2,{slow:4,ticks:60});
 assert.equal(r.castle.state(1).slow.value,4);
 r.castle.state(1).form='king';r.castle.state(1).until=r.tick+600;r.castle.crown(1);r.run(1);
 assert.ok(!r.entities.some(e=>!e.dead&&(e.secondaryEffect==='secondary-slow'||e.castleEffect==='crown-slow')));
 assert.ok(r.entities.some(e=>!e.dead&&e.castleEffect==='crown'));assert.deepEqual(r.faults,[]);
});


test('thrown pieces finish regrowing before the next basic attack is ready',()=>{
 for(const side of [1,2])for(const form of ['pawn','queen','king']){
  const r=game(side);freeze(r);const st=r.castle.state(side);st.form=form;st.until=r.tick+600;
  r.castle.basic(side);assert.ok(st.detachUntil+10<st.attackAt);
  r.run(st.detachUntil+10-r.tick);
  const held=r.entities.find(e=>!e.dead&&e.castleEffect==='held'&&e.combatSide===side);
  assert.equal(held.picture.id,'castle-held-'+form);assert.ok(held.visible);
  assert.ok(r.tick<st.attackAt);assert.ok(!r.entities.some(e=>!e.dead&&e.castleEffect==='regrowing'));
 }
});
test('queen never selects a crown point that has not finished regrowing',()=>{
 const r=game();freeze(r);const st=r.castle.state(1);st.form='queen';st.until=r.tick+600;r.random=()=>0;
 r.castle.basic(1);assert.equal(st.queenPoint,0);
 r.castle.basic(1);assert.notEqual(st.queenPoint,0);
});


test('rook basic and Check launch from the held piece height on either side',()=>{
 for(const side of [1,2])for(const skill of [false,true]){
  const r=game(side);freeze(r);const st=r.castle.state(side);st.form='rook';st.until=r.tick+600;
  r.globals.set(id(side,'qn98','thom'),100);
  for(const direction of [-1,1]){
   r.globals.set(id(side,'etjn','846x'),direction===1?1:0);
   const old=new Set(r.entities);
   if(skill)r.castle.skill(side);else r.castle.basic(side);
   const shot=r.entities.find(e=>!old.has(e)&&e.castleEffect==='projectile');
   assert.equal(shot.x,body(r,side).x+direction*7);assert.equal(shot.y,body(r,side).y-2);
  }
 }
});
test('Castle roots wrap the body with white bindings instead of a floating ring',()=>{
 for(const side of [1,2]){
  const r=game(side);freeze(r);r.castle.status(3-side,{root:30});r.run(1);
  const marker=r.entities.find(e=>!e.dead&&e.secondaryEffect==='secondary-root');
  assert.equal(marker.picture.id,'reaper-march-bind');assert.equal(marker.effects.whiteSilhouette,true);
  assert.equal(marker.x,body(r,3-side).x);assert.equal(marker.y,body(r,3-side).y);
  assert.equal(r.num(r.get(body(r,3-side),id(3-side,'05ze','1vu0')))>0,true);
 }
});
test('Knight artwork faces right before the common facing transform is applied',()=>{
 const svg=fs.readFileSync(new URL('../public/assets/castle/knight-held.svg',import.meta.url),'utf8');
 assert.match(svg,/transform="translate\(100 0\) scale\(-1 1\)"/);
});

test('every held piece mirrors with facing on either player side',()=>{
 for(const side of [1,2])for(const form of Object.keys(PIECES)){
  const r=game(side);freeze(r);const st=r.castle.state(side);st.form=form;st.until=r.tick+600;
  for(const direction of [-1,1]){
   r.globals.set(id(side,'etjn','846x'),direction===1?1:0);r.run(1);
   const held=r.entities.find(e=>!e.dead&&e.castleEffect==='held'&&e.combatSide===side);
   assert.equal(Math.sign(held.scaleX),direction);assert.equal(held.x,body(r,side).x+direction*7);
  }
 }
});


test('queen fragments leave the selected crown point at the held scale and restore without sliding',()=>{
 const points=[{x:26,y:52},{x:40,y:47},{x:57,y:47},{x:68,y:52}];
 for(const side of [1,2])for(const direction of [-1,1])for(let point=0;point<4;point++){
  const r=game(side);freeze(r);const st=r.castle.state(side);st.form='queen';st.until=r.tick+600;
  r.globals.set(id(side,'etjn','846x'),direction===1?1:0);r.run(1);r.random=()=>point/4+.01;
  const held=r.entities.find(e=>!e.dead&&e.castleEffect==='held'&&e.combatSide===side);
  r.castle.basic(side);const shot=r.entities.find(e=>!e.dead&&e.castleEffect==='projectile');
  assert.equal(st.queenPoint,point);assert.equal(shot.regX,points[point].x);assert.equal(shot.regY,points[point].y);
  assert.ok(Math.abs(shot.x-(held.x+direction*(points[point].x-50)*.15))<1e-9);
  assert.ok(Math.abs(shot.y-(held.y-(points[point].y-50)*.15))<1e-9);
  assert.ok(Math.abs(r.size(shot)-CASTLE.heldSize)<1e-9);assert.ok(Math.abs(shot.rotation)<1e-9);
  r.run(st.detachUntil+5-r.tick);
  const restored=r.entities.find(e=>!e.dead&&e.castleEffect==='regrowing');
  assert.equal(restored.x,held.x);assert.equal(restored.y,held.y);assert.equal(restored.scaleX,held.scaleX);
  assert.ok(restored.effects.transparency>0&&restored.effects.transparency<100);assert.deepEqual(r.faults,[]);
 }
});
