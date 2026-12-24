// A minimal browser page running the real tracker: storage, history, timers fired by hand.
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';

const source = readFileSync(new URL('../src/tracker.js', import.meta.url), 'utf8');
const lockQueues = new WeakMap();
export function browser(policy = {}, options = {}) {
  const local = options.shared || new Map(options.seed || []), session = new Map(), listeners = {}, timers = new Map(), sent = [];
  let tick = 0, resolveConfig, requests = 0;
  const configGate=options.deferConfig ? new Promise(resolve=>{resolveConfig=resolve;}) : Promise.resolve();
  const storage = (map) => ({getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)});
  const script = {src:`${options.server||'https://cdp.example.com'}/t.js`,getAttribute:n=>({'data-key':'site-key-123',...options})[n]??null};
  const document = { currentScript:script,title:'Account',referrer:'https://search.example/path?private=yes',visibilityState:'visible',documentElement:{scrollHeight:2000,clientHeight:600},body:{scrollHeight:2000},querySelector:()=>script,addEventListener:(n,f)=>(listeners[n]??=[]).push(f),removeEventListener:(n,f)=>{listeners[n]=(listeners[n]||[]).filter(x=>x!==f);} };
  const location = {href:'https://shop.example/account?email=private&campaign=spring#secret'};
  // With options.server every request really goes there; otherwise the collector is simulated.
  const network = async (url, init) => {
    requests++;
    try { return await globalThis.fetch(url,{method:init?.method,body:init?.body,headers:{...init?.headers,'User-Agent':'Mozilla/5.0 Chrome/130.0.0.0'}}); }
    finally { requests--; }
  };
  const fetch = async (url, init) => {
    if (options.server && init?.method !== 'POST') return network(url,init);
    if (!init || init.method !== 'POST') {await configGate;return {ok:true,json:async()=>({site_id:7,namespace:'site_7',active:true,policy:{consent_required:false,respect_dnt:true,auto_page:true,auto_click:true,auto_scroll:true,spa_mode:'history',query_mode:'strip',referrer_scope:'origin',click_text:false,allowed_traits:[],...policy}})};}
    sent.push(JSON.parse(init.body));
    if (options.failures && sent.length <= options.failures) throw new Error("offline");
    if (options.server) { await options.hold; return network(url,init); }
    if (options.respond) return options.respond(sent.at(-1));
    return {ok:true,status:204,headers:{get:()=>"applied"}};
  };
  const window = {crypto:webcrypto,localStorage:storage(local),sessionStorage:storage(session),fetch,innerHeight:600,addEventListener:document.addEventListener,removeEventListener:document.removeEventListener,dispatchEvent:()=>{},console:{warn:()=>{}},location,cdpq:options.commands||[]};
  const navigator = {doNotTrack:options.dnt||'0',locks:{request:(_name,callback)=>{
    const next=(lockQueues.get(local)||Promise.resolve()).then(callback);lockQueues.set(local,next.catch(()=>{}));return next;
  }}};
  if(options.noLocks)delete navigator.locks;
  const history = {pushState:(_a,_b,url)=>{location.href=new URL(url,location.href).href;},replaceState:(_a,_b,url)=>{location.href=new URL(url,location.href).href;}};
  // A device whose clock is wrong by options.clockOffset milliseconds.
  const offset = options.clockOffset||0;
  class DeviceDate extends Date { constructor(...at){super(...(at.length?at:[Date.now()+offset]));} static now(){return Date.now()+offset;} }
  const context = vm.createContext({window,document,navigator,location,history,fetch,URL,URLSearchParams,Uint8Array,Date:offset?DeviceDate:Date,JSON,Blob,console:window.console,CustomEvent:class{},setTimeout:(fn)=>{timers.set(++tick,fn);return tick;},clearTimeout:id=>timers.delete(id)});
  const load = () => vm.runInContext(source,context);
  const settle = async () => {
    do {
      if(options.server)await new Promise(resolve=>setTimeout(resolve,5));
      for(let i=0;i<60;i++)await Promise.resolve();
    } while(requests);
  };
  const runTimers = () => {const callbacks=[...timers.values()];timers.clear();for(const fn of callbacks)fn();};
  const flush = async () => {runTimers();await settle();};
  const fire = (name,event) => {for(const listener of [...(listeners[name]||[])])listener(event);};
  load();
  return {options,window,document,script,local,session,sent,listeners,history,location,load,settle,flush,runTimers,fire,resolveConfig};
}
