import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import http from 'node:http';
import { Game } from '../server/game.mjs';
import { conceptById, DAY } from '../server/content.mjs';
import { questionById, legacyQuestion, questions, groups, isCorrect } from '../server/question-bank.mjs';
import { createApp } from '../server.mjs';

const epoch = Date.parse('2026-10-30T03:00:00Z');
function setup(t) {
  let time = epoch;
  const game = new Game(':memory:', () => time, () => 0);
  t.after(() => game.close());
  const id = game.identify('a'.repeat(64)); game.setAvatar(id, 'female', 'harbor');
  return { game, id, advance: ms => { time += ms; } };
}
function resolveQuestion(current) {
  if (current.questionId.startsWith('legacy:')) {
    const [,concept,variant] = current.questionId.split(':');
    return legacyQuestion(concept, Number(variant));
  }
  return questionById.get(current.questionId);
}
function responseFor(current, right = true) {
  const q = resolveQuestion(current);
  return q.format === 'short_answer' ? right ? q.acceptedAnswers[0] : '틀린답' : right ? q.correct : (q.correct + 1) % q.choices.length;
}
function finish(game, id, session, right = true) {
  let s = session;
  while (s.status === 'active') {
    if (s.current.answer === null) s = game.answer(id, s.id, s.step, responseFor(s.current, right));
    s = game.acknowledge(id, s.id, s.step);
  }
  return s;
}
const target = (game, id, conceptId, difficulty, source) => game.start(id, conceptById.get(conceptId).regionId, false, { conceptId, difficulty, source });

test('54문항·18묶음: 세 난도와 형식 분리, 단답 채점·단위·표기', () => {
  assert.equal(questions.length,54); assert.equal(groups.length,18);
  for (const grade of ['bronze','silver','gold']) {
    const qs = questions.filter(q=>q.difficulty===grade); assert.equal(qs.length,18);
    for(const format of ['ox','single_choice','short_answer']) assert(qs.some(q=>q.format===format));
  }
  for(const q of questions) assert(isCorrect(q,q.format==='short_answer'?q.acceptedAnswers[0]:q.correct));
  assert(isCorrect(questionById.get('exchange:gold:1'),'３０，０００원'));
  assert(isCorrect(questionById.get('light-year:gold:1'),' b '));
  assert.equal(isCorrect(questionById.get('exchange:gold:1'),'3 0000'),false);
});
test('오답은 노트·기본 성장만, 최초 답/해설/중복 보상 유지', t => {
  const {game,id}=setup(t);
  let s=game.start(id,'harbor'), first=s;
  assert.equal('correct' in s.current,false); assert.equal('acceptedAnswers' in s.current,false);
  s=game.answer(id,s.id,0,responseFor(s.current,false));
  const locked=s.current.answer;
  s=game.answer(id,s.id,0,responseFor(s.current,true)); assert.equal(s.current.answer,locked);
  s=game.acknowledge(id,s.id,0); game.acknowledge(id,s.id,0);
  assert.equal(game.state(id).player.points,20);
  assert.equal(game.start(id,'science').id,first.id);
  finish(game,id,s,false);
  const state=game.state(id);
  assert.equal(state.cards.length,0); assert.equal(state.collection.filter(c=>c.learned).length,3);
  assert.equal(state.player.points,60); assert.equal(state.player.xp,30); assert.equal(state.player.level,2);
  assert.equal(state.pending.length,3);
  assert.throws(()=>game.start(id,'civic'),{code:'DAILY_LIMIT'});
});
test('정답 카드·기본 꾸미기 유지·구입/착용/확정 외형 유지·연습0', t => {
  const {game,id}=setup(t);
  assert.throws(()=>game.purchase(id,'ocean-cape'),{code:'INSUFFICIENT_POINTS'});
  assert.throws(()=>game.equip(id,'outfit','ocean-cape'),{code:'NOT_OWNED'});
  finish(game,id,game.start(id,'harbor'));
  assert.equal(game.state(id).cards.length,3); assert.equal(game.state(id).player.points,75);
  game.purchase(id,'ocean-cape'); game.purchase(id,'ocean-cape'); game.equip(id,'outfit','ocean-cape');
  game.purchase(id,'star-badge'); game.equip(id,'accessory','star-badge');
  assert.throws(()=>game.setAvatar(id,'male'),{code:'AVATAR_LOCKED'});
  game.setAvatar(id,'female');
  assert.equal(game.state(id).player.points,5); assert.equal(game.state(id).player.outfit,'ocean-cape');
  assert.equal(game.state(id).player.accessory,'star-badge');
  finish(game,id,game.start(id,'harbor',true));
  assert.equal(game.state(id).player.points,5); assert.equal(game.state(id).player.xp,30);
  game.equip(id,'outfit','base');game.equip(id,'accessory',null);
  assert.equal(game.state(id).catalog.every(c=>c.owned),true);
});
test('골드 OX 직접 획득·최고 등급 유지·하위 선행 없음', t => {
  const {game,id}=setup(t);
  let s=target(game,id,'exchange','gold');
  assert.equal(s.current.format,'ox');
  finish(game,id,s);
  const state=game.state(id); assert.equal(state.cards[0].grade,'gold');
  assert.equal(state.player.points,25);
  finish(game,id,game.start(id,'harbor',true));
  assert.equal(game.state(id).cards[0].grade,'gold');
  assert.throws(()=>target(game,id,'exchange','bronze'),{code:'NO_LESSONS'});
});
test('오늘의 발견은 날짜별 고정·관심 밖 우선·별도 무료·관련 섬 학습', t => {
  const {game,id,advance}=setup(t);
  const assigned=game.state(id).discovery;
  assert.notEqual(assigned.regionId,'harbor');
  game.setPreference(id,'science');
  assert.deepEqual(game.state(id).discovery,assigned);
  let s=game.startDiscovery(id); const original=s.id;
  finish(game,id,s);
  assert.equal(game.startDiscovery(id).id,original);
  assert.equal(game.state(id).daily.fresh,0);
  const missing=game.state(id).collection.find(c=>c.regionId===assigned.regionId&&!c.owned);
  finish(game,id,target(game,id,missing.id,missing.availableGrades[0],'related'));
  assert.equal(game.one("SELECT COUNT(*) AS n FROM activity WHERE player_id=? AND event='related_lesson_started'",id).n,1);
  assert.equal(game.state(id).regions.find(r=>r.id===assigned.regionId).discovered,2);
  finish(game,id,game.start(id,'harbor'));
  assert.equal(game.state(id).daily.fresh,3);
  assert.equal(game.state(id).collection.filter(c=>c.learned).length,4);
  advance(DAY);
  const next=game.state(id).discovery;
  assert.equal(next.completed,false); assert.notEqual(next.conceptId,assigned.conceptId);
  assert.equal(game.one('SELECT COUNT(*) AS n FROM daily_discoveries WHERE player_id=?',id).n,2);
});
test('재도전 예약→제출 차감·최초 답 보존·변형·중복 요청 안전', t => {
  const {game,id}=setup(t);
  const initial=finish(game,id,target(game,id,'exchange','bronze'),false);
  const initialQ=game.one('SELECT question_id FROM question_attempts WHERE session_id=?',initial.id).question_id;
  assert.equal(game.state(id).cards.length,0);
  let s=game.retry(id,'exchange','bronze');
  assert.notEqual(s.current.questionId,initialQ);
  assert.deepEqual(game.state(id).tokens,{granted:3,spent:0,reserved:1,available:2});
  const right=responseFor(s.current);
  s=game.answer(id,s.id,0,right);
  game.answer(id,s.id,0,right);
  assert.deepEqual(game.state(id).tokens,{granted:3,spent:1,reserved:0,available:2});
  s=game.acknowledge(id,s.id,0);game.acknowledge(id,s.id,0);
  assert.equal(game.state(id).cards[0].grade,'bronze');assert.equal(game.state(id).player.points,25);
  assert.equal(game.one('SELECT first_answer FROM learning WHERE player_id=? AND concept_id=?',id,'exchange').first_answer,0);
  assert.equal(game.state(id).cards[0].recalledAt,null);
});
test('토큰 소진·동일 목표 추가2회 제한·다음 날 무료 회복', t => {
  const {game,id,advance}=setup(t);
  finish(game,id,game.start(id,'harbor'),false);
  finish(game,id,game.retry(id,'exchange','bronze'),false);
  finish(game,id,game.retry(id,'exchange','bronze'),false);
  assert.throws(()=>game.retry(id,'exchange','bronze'),{code:'NO_VARIANT'});
  finish(game,id,game.retry(id,'purchasing-power','bronze'),false);
  assert.equal(game.state(id).tokens.available,0);
  assert.throws(()=>game.retry(id,'central-bank','silver'),{code:'RETRY_LIMIT'});
  advance(DAY);
  assert.equal(game.state(id).tokens.available,3);
  let s=game.retry(id,'exchange','bronze'); assert.equal(s.mode,'recovery');
  finish(game,id,s);
  assert.equal(game.state(id).tokens.spent,0); assert.equal(game.state(id).cards[0].grade,'bronze');
  assert.equal(game.state(id).cards[0].recalledAt,null);
});
test('미제출 재도전 취소는 예약 해제·다른 게스트 취소 불가', t => {
  const {game,id}=setup(t);
  finish(game,id,target(game,id,'exchange','bronze'),false);
  const s=game.retry(id,'exchange','bronze');
  const other=game.identify('b'.repeat(64));
  assert.throws(()=>game.cancelRetry(other,s.id),{code:'NOT_FOUND'});
  const state=game.cancelRetry(id,s.id);
  assert.equal(state.tokens.available,3);assert.equal(state.tokens.reserved,0);assert.equal(state.activeSession,null);
  assert.equal(game.cancelRetry(id,s.id).tokens.available,3);
});
test('무료 개인 도전으로 같은 날 재도전 토큰 우회 불가·유효성 검사', t => {
  const {game,id}=setup(t);
  finish(game,id,target(game,id,'exchange','bronze'),false);
  assert.throws(()=>target(game,id,'exchange','bronze'),{code:'NO_LESSONS'});
  assert.throws(()=>target(game,id,'exchange','diamond'),{code:'INVALID_DIFFICULTY'});
  assert.throws(()=>game.start(id,'civic',false,{conceptId:'exchange'}),{code:'INVALID_TARGET'});
  const s=game.retry(id,'exchange','bronze');
  assert.throws(()=>game.answer(id,s.id,0,-1),{code:'INVALID_CHOICE'});
  assert.equal(game.state(id).tokens.spent,0); assert.equal(game.state(id).tokens.reserved,1);
});
test('48h 기억 확인·실패24h 회복은 기억 미인정·성공 이력과7/14일 일정', t => {
  const {game,id,advance}=setup(t);
  finish(game,id,target(game,id,'exchange','bronze'));
  advance(2*DAY-1);assert.equal(game.state(id).daily.due,0);
  advance(1);
  let s=game.startReview(id);
  assert.throws(()=>game.card(id,'exchange',true),{code:'REVIEW_IN_PROGRESS'});
  finish(game,id,s);
  let l=game.one('SELECT * FROM learning WHERE player_id=? AND concept_id=?',id,'exchange');
  assert.equal(l.recall_successes,1);assert.equal(l.next_review_at,epoch+9*DAY);
  const success=l.recalled_at;
  advance(7*DAY);finish(game,id,game.startReview(id),false);
  l=game.one('SELECT * FROM learning WHERE player_id=? AND concept_id=?',id,'exchange');
  assert.equal(l.needs_review,1);assert.equal(l.recalled_at,success);assert.equal(l.next_review_at,epoch+10*DAY);
  advance(DAY);s=finish(game,id,game.startReview(id));
  assert.equal(s.rewards[0].recalled,false);
  assert.equal(game.state(id).cards[0].status,'needs-review');
  advance(2*DAY);finish(game,id,game.startReview(id));
  l=game.one('SELECT * FROM learning WHERE player_id=? AND concept_id=?',id,'exchange');
  assert.equal(l.recall_successes,2);assert.equal(l.needs_review,0);assert.equal(l.next_review_at,epoch+26*DAY);
});
test('도감/연습 노출과 해설 확인 시각으로 복습 대기 연장', t => {
  const {game,id,advance}=setup(t);
  finish(game,id,target(game,id,'exchange','bronze'));
  advance(2*DAY);assert.equal(game.state(id).daily.due,1);
  game.card(id,'exchange',true);assert.equal(game.state(id).daily.due,0);
  advance(DAY);
  let s=game.start(id,'harbor',true);
  s=game.answer(id,s.id,0,responseFor(s.current)); advance(DAY);
  finish(game,id,s);
  const next=game.state(id).cards[0].nextReviewAt;
  assert.equal(next,epoch+6*DAY);
});
test('SQLite 재시작: 일일 배정·해설·예약 토큰과 장착 보존, 소유자 격리', async () => {
  const dir=await mkdtemp(join(tmpdir(),'aneun-persist-'));let game;
  try {
    const file=join(dir,'test.sqlite');game=new Game(file,()=>epoch,()=>0);
    const id=game.identify('a'.repeat(64));game.setAvatar(id,'female');
    const discovery=game.state(id).discovery;
    finish(game,id,target(game,id,'exchange','bronze'),false);
    let s=game.retry(id,'exchange','bronze');const sid=s.id;
    const other=game.identify('b'.repeat(64));
    assert.throws(()=>game.session(other,sid),{code:'NOT_FOUND'});
    game.close();game=new Game(file,()=>epoch,()=>0);
    assert.deepEqual(game.state(id).discovery,discovery);
    assert.equal(game.state(id).tokens.reserved,1);
    s=game.session(id,sid);finish(game,id,game.present(s));
    assert.equal(game.state(id).tokens.spent,1);assert.equal(game.state(other).cards.length,0);
  } finally {game?.close();await rm(dir,{recursive:true,force:true});}
});
test('v1 이행: 기존 오답 카드·잔액/소유품·활성 답 보존, 이행 반복 안전', async () => {
  const dir=await mkdtemp(join(tmpdir(),'aneun-migrate-'));let game, fixture;
  try {
    const file=join(dir,'legacy.sqlite'),db=fixture=new DatabaseSync(file);
    db.exec("CREATE TABLE players(id TEXT PRIMARY KEY,token_hash TEXT UNIQUE,avatar TEXT,points INTEGER,xp INTEGER,outfit TEXT,accessory TEXT,created_at INTEGER); CREATE TABLE learning(player_id TEXT,concept_id TEXT,discovered_at INTEGER,first_answer INTEGER,next_review_at INTEGER,review_count INTEGER DEFAULT 0,recall_successes INTEGER DEFAULT 0,recalled_at INTEGER,needs_review INTEGER DEFAULT 0,last_reviewed_at INTEGER,PRIMARY KEY(player_id,concept_id)); CREATE TABLE sessions(id TEXT PRIMARY KEY,player_id TEXT,region_id TEXT,mode TEXT,day TEXT,items_json TEXT,step INTEGER,status TEXT,created_at INTEGER,completed_at INTEGER); CREATE TABLE ledger(player_id TEXT,event_key TEXT,kind TEXT,points INTEGER,xp INTEGER,day TEXT,created_at INTEGER,PRIMARY KEY(player_id,event_key)); CREATE TABLE inventory(player_id TEXT,item_id TEXT,acquired_at INTEGER,PRIMARY KEY(player_id,item_id)); PRAGMA user_version=1;");
    const hash=createHash('sha256').update('legacy-token').digest('hex');
    db.prepare('INSERT INTO players VALUES(?,?,?,?,?,?,?,?)').run('old',hash,'male',35,30,'ocean-cape',null,epoch);
    db.prepare('INSERT INTO learning(player_id,concept_id,discovered_at,first_answer,next_review_at) VALUES(?,?,?,?,?)').run('old','exchange',epoch,0,epoch+2*DAY);
    db.prepare('INSERT INTO inventory VALUES(?,?,?)').run('old','ocean-cape',epoch);
    const items=[{conceptId:'light-year',variant:0,type:'new',answer:1,acknowledged:false,reward:null}];
    db.prepare('INSERT INTO sessions VALUES(?,?,?,?,?,?,?,?,?,?)').run('old-session','old','science','daily','2026-10-30',JSON.stringify(items),0,'active',epoch,null);
    db.close();fixture=null;game=new Game(file,()=>epoch,()=>0);
    assert.equal(game.identify('legacy-token'),'old');
    let state=game.state('old');assert.equal(state.cards[0].grade,'legacy');assert.equal(state.player.points,35);assert.equal(state.player.outfit,'ocean-cape');
    assert.equal(state.activeSession.current.answer,1);
    assert.equal(game.answer('old','old-session',0,0).current.answer,1);
    game.acknowledge('old','old-session',0);
    assert.equal(game.state('old').cards.find(c=>c.id==='light-year').grade,'bronze');
    assert.equal(game.state('old').player.points,60);
    game.close();game=new Game(file,()=>epoch,()=>0);
    assert.equal(game.state('old').cards.length,2);assert.equal(game.state('old').player.points,60);
  } finally {fixture?.close();game?.close();await rm(dir,{recursive:true,force:true});}
});
test('HTTP: 새 경로·정답 비공개·격리·Origin/JSON/Host·비공개 파일', async t => {
  const {server,game}=await createApp({database:':memory:',now:()=>epoch});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
  const base='http://127.0.0.1:'+server.address().port;
  const first=await fetch(base+'/api/state'),cookie=first.headers.get('set-cookie').split(';')[0];
  assert.match(first.headers.get('set-cookie'),/HttpOnly; SameSite=Lax/);
  const post=(path,body,override={})=>fetch(base+path,{method:'POST',headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json',...override},body:JSON.stringify(body)});
  await post('/api/avatar',{variant:'male',regionId:'harbor'});
  assert.equal((await post('/api/discovery',{})).status,410);
  // A pre-update session is a trusted fixture; new public creation stays closed.
  const seeded=game.startDiscovery(game.identify(cookie.split('=')[1]));
  const response=await fetch(base+'/api/sessions/'+seeded.id,{headers:{Cookie:cookie}}),s=await response.json();
  assert.equal(response.status,200);assert.equal('correct' in s.current,false);assert.equal('acceptedAnswers' in s.current,false);assert.equal('expectedAnswer' in s.current,false);
  assert.equal((await fetch(base+'/api/sessions/'+s.id)).status,404);
  assert.equal((await post('/api/sessions/'+s.id+'/ack',{step:0})).status,409);
  assert.equal((await post('/api/preference',{regionId:'science'},{Origin:'http://evil.invalid'})).status,403);
  assert.equal((await post('/api/discovery',{}, {'Content-Type':'text/plain'})).status,415);
  for(const path of ['/server/question-bank.mjs','/.data/aneun-island.sqlite','/%2e%2e%2fpackage.json']) assert.equal((await fetch(base+path)).status,404);
  const bad=await new Promise((resolve,reject)=>{const req=http.get(base+'/api/state',{headers:{Host:'evil.invalid'}},res=>{res.resume();resolve(res.statusCode);});req.on('error',reject);});
  assert.equal(bad,403);
  assert.equal((await post('/api/purchases',{itemId:'ocean-cape',points:999})).status,409);
  const answered=await post('/api/sessions/'+s.id+'/answer',{step:0,answer:responseFor(s.current),difficulty:'gold',points:999});
  assert.equal(answered.status,200);
  await post('/api/sessions/'+s.id+'/ack',{step:0});
  const snapshot=await (await fetch(base+'/api/state',{headers:{Cookie:cookie}})).json();
  assert.equal(snapshot.cards[0].grade,'bronze');assert.equal(snapshot.player.points,25);
});
