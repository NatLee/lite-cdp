import test from 'node:test';
import assert from 'node:assert/strict';
import { browser } from './tracker-browser.mjs';

test('required consent creates no IDs or events until grant; revoke erases and stops',async()=>{
  const b=browser({consent_required:true});await b.settle();await b.flush();
  assert.equal(b.local.size,0);assert.equal(b.session.size,0);assert.equal(b.sent.length,0);
  b.window.cdp.consent(true);await b.flush();
  assert.equal(b.sent.length,1);assert.equal(b.sent[0].consent,true);
  b.window.cdp.consent(false);b.window.cdp.track('private');await b.flush();
  assert.equal(b.sent.length,1);assert.equal([...b.local.keys()].some(k=>k.includes('anon')),false);
});
test('DNT blocks persistent identity even after explicit consent',async()=>{
  const b=browser({respect_dnt:true},{dnt:'1'});await b.settle();
  b.window.cdp.consent(true);await b.flush();
  assert.equal(b.local.size,0);assert.equal(b.sent.length,0);
});
test('same loader is idempotent; conflicting key is visible and never changes destination',async()=>{
  const b=browser();await b.settle();b.load();await b.flush();
  assert.equal(b.sent[0].events.length,1);
  b.script.getAttribute=n=>n==='data-key'?'other-key':null;b.load();
  assert.equal(b.window.cdp.status().last_error,'conflicting_installation');
  b.window.cdp.track('checkout');await b.flush();assert.equal(b.sent.at(-1).key,'site-key-123');
});
test('sanitization happens before transport and events have stable IDs and times',async()=>{
  const b=browser({query_mode:'allowlist',query_allowlist:['campaign']});await b.settle();await b.flush();
  const event=b.sent[0].events[0];assert.equal(event.url,'https://shop.example/account?campaign=spring');
  assert.equal(event.referrer,'https://search.example');assert.match(event.event_id,/^[a-f0-9]{24}$/);assert.ok(Date.parse(event.happened_at));
});
test('manual SPA mode does not double count router navigation',async()=>{
  const b=browser({spa_mode:'manual',auto_page:false});await b.settle();b.history.pushState({},'', '/next');await b.flush();
  assert.equal(b.sent.length,0);b.window.cdp.page();await b.flush();assert.equal(b.sent[0].events.length,1);
});

test('denial before config completes clears an existing site identity',async()=>{
  const b=browser({consent_required:true},{seed:[['cdp_site_7_anon_id','old-identity']]});
  b.window.cdp.consent(false);await b.settle();await b.flush();
  assert.equal(b.local.has('cdp_site_7_anon_id'),false);assert.equal(b.sent.length,0);
});
test('logout in one tab rotates a sibling tab before its next event',async()=>{
  const shared=new Map();const a=browser({}, {shared}),b=browser({}, {shared});
  await a.settle();await b.settle();await a.flush();await b.flush();
  const previous=b.sent[0].anon_id;a.window.cdp.reset();b.window.cdp.track('after-logout');await b.flush();
  assert.notEqual(b.sent.at(-1).anon_id,previous);assert.equal(b.sent.at(-1).anon_id,a.local.get('cdp_site_7_anon_id'));
});
test('retries retain event IDs and stop after three transport attempts',async()=>{
  const b=browser({}, {failures:20});await b.settle();for(let i=0;i<6;i++)await b.flush();
  assert.equal(b.sent.length,3);assert.equal(new Set(b.sent.map(p=>p.events[0].event_id)).size,1);
  assert.equal(b.window.cdp.status().dropped,1);
});
test('hash router records route changes and required consent discards old actions',async()=>{
  const b=browser({spa_mode:'hash',consent_required:true});await b.settle();b.window.cdp.track('before-grant');b.window.cdp.consent(true);await b.flush();
  b.location.href='https://shop.example/#/next';for(const fn of b.listeners.hashchange||[])fn();await b.flush();await b.flush();
  assert.equal(b.sent.flatMap(p=>p.events).length,2);assert.equal(b.sent.flatMap(p=>p.events).some(e=>e.name==='before-grant'),false);
});

test('ready initialization grants consent before a queued login and legacy ID is claimed once',async()=>{
  const shared=new Map([['cdp_anon_id','legacy-browser-123']]);
  const b=browser({consent_required:true},{shared,commands:[['ready',tracker=>{tracker.consent(true);tracker.identify({user_id:'member-ready'});}]]});await b.settle();await b.flush();
  assert.equal(b.sent[0].anon_id,'legacy-browser-123');assert.equal(b.sent[0].identify.user_id,'member-ready');
  assert.equal(shared.get('cdp_legacy_claim'),'cdp_site_7');
});
test('invalid custom data cannot throw into the host application',async()=>{
  const b=browser();await b.settle();await b.flush();const cyclic={};cyclic.self=cyclic;
  b.window.cdp.track('cycle',cyclic);assert.doesNotThrow(()=>b.window.cdp.flush());await b.settle();
  assert.equal(b.window.cdp.status().last_error,'invalid_payload');
  b.window.cdp.track('valid');b.window.cdp.flush();await b.settle();assert.equal(b.sent.at(-1).events[0].name,'valid');
});
test('large batches are split below the collector body limit without changing event IDs',async()=>{
  const b=browser();await b.settle();await b.flush();
  for(let i=0;i<20;i++)b.window.cdp.track('large',{text:'x'.repeat(3800)});
  await b.settle();const payloads=b.sent.slice(1);assert.ok(payloads.length>=2);
  assert.ok(payloads.every(p=>Buffer.byteLength(JSON.stringify(p))<65536));
  assert.equal(new Set(payloads.flatMap(p=>p.events.map(e=>e.event_id))).size,20);
});

test('commands arriving after loader but before config are retained until policy is known',async()=>{
  const b=browser({}, {deferConfig:true});
  b.window.cdpq.push(['identify',{user_id:'legacy-onload-member'}]);b.window.cdpq.push(['track','important-onload']);
  assert.equal(b.local.size,0);assert.equal(b.sent.length,0);b.resolveConfig();await b.settle();await b.flush();
  assert.equal(b.sent.at(-1).identify.user_id,'legacy-onload-member');
  assert.equal(b.sent.flatMap(p=>p.events).filter(e=>e.name==='important-onload').length,1);
});
test('pending initialization commands are discarded by consent or DNT and never backfilled',async()=>{
  for(const [policy,options] of [[{consent_required:true},{}],[{}, {dnt:'1'}]]) {
    const b=browser(policy,{...options,deferConfig:true});b.window.cdpq.push(['identify',{user_id:'must-not-send'}]);b.window.cdpq.push(['track','private-onload']);
    b.resolveConfig();await b.settle();await b.flush();assert.equal(b.local.size,0);assert.equal(b.sent.length,0);
    b.window.cdp.consent(true);await b.settle();await b.flush();assert.equal(b.sent.some(p=>p.identify?.user_id==='must-not-send'),false);assert.equal(b.sent.flatMap(p=>p.events).some(e=>e.name==='private-onload'),false);
  }
});
test('shared revision allocation survives reload and serializes simultaneous tabs',async()=>{
  const shared=new Map();const a=browser({}, {shared}),b=browser({}, {shared});await a.settle();await b.settle();
  a.window.cdp.identify({user_id:'first'});a.window.cdp.flush();b.window.cdp.identify({user_id:'second'});b.window.cdp.flush();await a.settle();await b.settle();
  const first=a.sent.at(-1).identify,second=b.sent.at(-1).identify;
  assert.ok(second.revision>first.revision);assert.notEqual(first.mutation_id,second.mutation_id);
  const reload=browser({}, {shared});await reload.settle();reload.window.cdp.identify({user_id:'third'});reload.window.cdp.flush();await reload.settle();
  assert.ok(reload.sent.at(-1).identify.revision>second.revision);
  reload.window.cdp.track('later');reload.window.cdp.flush();await reload.settle();assert.equal(reload.sent.at(-1).identity_context.mutation_id,reload.sent.at(-2).identify.mutation_id);
});
test('identity retry metadata remains stable and revoke cancels queued identity work',async()=>{
  const b=browser({auto_page:false},{failures:2});await b.settle();b.window.cdp.identify({user_id:'retry-member'});b.window.cdp.flush();await b.settle();for(let i=0;i<4;i++)await b.flush();
  assert.equal(b.sent.length,3);assert.equal(new Set(b.sent.map(p=>p.identify.mutation_id)).size,1);assert.ok(b.sent[0].identify.revision>0);
  const denied=browser();await denied.settle();denied.window.cdp.identify({user_id:'revoked'});denied.window.cdp.track('revoked');denied.window.cdp.consent(false);await denied.settle();await denied.flush();assert.equal(denied.sent.length,0);
});

test('denied commands during pending identity work cannot be backfilled after regrant',async()=>{
  const b=browser();await b.settle();b.window.cdp.identify({user_id:'old'});b.window.cdp.consent(false);
  b.window.cdp.track('denied-during-lock');b.window.cdp.identify({user_id:'denied'});b.window.cdp.consent(true);await b.settle();await b.flush();
  assert.equal(b.sent.some(p=>p.identify),false);assert.equal(b.sent.flatMap(p=>p.events).some(e=>e.name==='denied-during-lock'),false);
});
test('unavailable cross-tab ordering is diagnosed rather than using a racing counter',async()=>{
  const b=browser({auto_page:false},{noLocks:true});await b.settle();b.window.cdp.identify({user_id:'unsafe'});b.window.cdp.flush();await b.settle();
  assert.equal(b.window.cdp.status().last_error,'identity_ordering_unavailable');assert.equal(b.sent.length,0);
});

test('test receipts never confirm a production identity cursor',async()=>{
  const b=browser({auto_page:false});await b.settle();b.window.cdp.test('temporary-test');b.window.cdp.identify({user_id:'test-member'});b.window.cdp.flush();await b.settle();
  b.window.cdp.test('');b.window.cdp.track('production');b.window.cdp.flush();await b.settle();
  assert.equal(b.sent.at(-1).identify.user_id,'test-member');assert.equal(b.sent.at(-1).test_token,undefined);
});

test('blocked IndexedDB cleanup never throws into a consent revocation callback',async()=>{
  const b=browser();await b.settle();b.window.indexedDB={deleteDatabase(){throw new Error('blocked storage');}};
  assert.doesNotThrow(()=>b.window.cdp.consent(false));assert.equal(b.window.cdp.status().consent,false);
});

test('later batches name the subject of the confirmed identity',async()=>{
  for(const [who,subject] of [[{user_id:'member-1',email:'a@example.com'},{user_id:'member-1'}],[{email:'a@example.com'},{email:'a@example.com'}]]) {
    const b=browser({auto_page:false});await b.settle();b.window.cdp.identify(who);b.window.cdp.flush();await b.settle();
    b.window.cdp.track('later');b.window.cdp.flush();await b.settle();
    const {mutation_id,revision}=b.sent[0].identify;assert.deepEqual(b.sent[1].identity_context,{mutation_id,revision,...subject});
  }
});
test('a page restored from the back/forward cache counts as a view; an ordinary load is not counted twice',async()=>{
  const b=browser();await b.settle();b.fire('pageshow',{persisted:false});await b.flush();
  assert.equal(b.sent.flatMap(p=>p.events).length,1);
  b.fire('pagehide',{persisted:true});b.fire('pageshow',{persisted:true});await b.flush();
  const views=b.sent.flatMap(p=>p.events);assert.deepEqual(views.map(e=>e.type),['pageview','pageview']);
  assert.notEqual(views[0].event_id,views[1].event_id);
  const manual=browser({auto_page:false});await manual.settle();manual.fire('pageshow',{persisted:true});await manual.flush();
  assert.equal(manual.sent.length,0);
});
test('a restored page first catches up with a logout or a revocation that happened while it was frozen',async()=>{
  const shared=new Map(),frozen=browser({}, {shared});await frozen.settle();
  frozen.window.cdp.identify({user_id:'member-1'});frozen.window.cdp.flush();await frozen.settle();const before=frozen.sent.length;
  const next=browser({}, {shared});await next.settle();next.window.cdp.reset();
  frozen.fire('pageshow',{persisted:true});await frozen.flush();const after=frozen.sent.slice(before);
  assert.equal(after.length,1);assert.notEqual(after[0].anon_id,frozen.sent[0].anon_id);
  assert.equal(after[0].identify,undefined);assert.equal(after[0].identity_context,undefined);
  next.window.cdp.consent(false);frozen.fire('pageshow',{persisted:true});await frozen.flush();assert.equal(frozen.sent.length,before+1);
});
test('an automatic view takes the title the router sets after navigating; a manual one keeps its own',async()=>{
  const b=browser();await b.settle();
  b.history.pushState({},'','/pricing');b.runTimers();await b.settle();b.document.title='Pricing';
  b.history.pushState({},'','/docs');b.runTimers();await b.settle();b.document.title='Docs';
  await b.flush();await b.flush();
  assert.deepEqual(b.sent.flatMap(p=>p.events).map(e=>[new URL(e.url).pathname,e.title]),[['/account','Account'],['/pricing','Pricing'],['/docs','Docs']]);
  const manual=browser({spa_mode:'manual',auto_page:false});await manual.settle();
  manual.document.title='Chosen';manual.window.cdp.page();manual.document.title='(1) Chosen';await manual.flush();
  assert.equal(manual.sent[0].events[0].title,'Chosen');
});
test('a click whose text is only whitespace is named after its element',async()=>{
  const b=browser({auto_page:false,click_text:true});await b.settle();
  const target={innerText:'\u00a0\n',tagName:'BUTTON',getAttribute:()=>null,closest:s=>s.startsWith('a,')?target:null};
  b.fire('click',{target});await b.flush();assert.equal(b.sent[0].events[0].name,'button');
});
test('a partly accepted batch reports what was refused and is not retried',async()=>{
  const respond=()=>({ok:true,status:200,headers:{get:()=>null},json:async()=>({rejected:[{field:'events[1]',error:'no'},{field:'identify.email',error:'no'}]})});
  const b=browser({auto_page:false},{respond});await b.settle();b.window.cdp.track('good');b.window.cdp.track('bad');for(let i=0;i<4;i++)await b.flush();
  assert.equal(b.sent.length,1);assert.equal(b.window.cdp.status().dropped,1);assert.equal(b.window.cdp.status().last_error,'events_rejected');
});
test('every attempt carries the time it was sent',async()=>{
  const b=browser({auto_page:false},{failures:1,clockOffset:3600e3});await b.settle();b.window.cdp.track('x');for(let i=0;i<3;i++)await b.flush();
  assert.equal(b.sent.length,2);for(const p of b.sent)assert.ok(Math.abs(Date.parse(p.sent_at)-Date.now()-3600e3)<5000);
});
