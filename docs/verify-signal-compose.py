#!/usr/bin/env python3
"""Build and exercise the nginx/API images in a disposable, isolated Compose project.
Project, images, volume and port are its own and are removed at the end; nothing else is touched.
"""
import gzip, json, os, re, secrets, socket, subprocess, tempfile, time, urllib.error, urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
with socket.socket() as sock:
    sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
origin=f'http://127.0.0.1:{port}'
project='signal-check-'+secrets.token_hex(4)
env={k:v for k,v in os.environ.items() if not k.startswith(('ACCESS_','CDP_'))}
env.update(CDP_PORT=str(port),CDP_PUBLIC_URL=origin,ACCESS_PUBLIC_URL=origin,CDP_COOKIE_SECURE='false')
with tempfile.TemporaryDirectory(prefix=project) as tmp:
    override=Path(tmp)/'override.yml'
    override.write_text(f'''services:
  lite-cdp:
    image: {project}-api
    container_name: {project}-api
  nginx:
    image: {project}-nginx
    container_name: {project}-nginx
    ports: !override
      - "127.0.0.1:{port}:80"
''')
    command=['docker','compose','--env-file','/dev/null','-p',project,'-f',str(ROOT/'docker-compose.yml'),'-f',str(override)]
    def compose(*args):
        return subprocess.run(command+list(args),env=env,cwd=ROOT,check=True,capture_output=True,text=True)
    cookie=''
    def call(method,path,data=None,expected=200,tracking=False,extra=None):
        headers={'Origin':'https://shop.example' if tracking else origin,'User-Agent':'SignalVerification/1.0'}
        if cookie:headers['Cookie']=cookie
        headers.update(extra or {})
        if data is not None:headers['Content-Type']='text/plain' if tracking else 'application/json'
        request=urllib.request.Request(origin+path,data=json.dumps(data).encode() if data is not None else None,headers=headers,method=method)
        try:response=urllib.request.urlopen(request,timeout=10)
        except urllib.error.HTTPError as error:response=error
        with response:
            raw=response.read();assert response.status==expected,(method,path,response.status,raw[:300])
            return (json.loads(raw) if raw and 'json' in response.headers.get('Content-Type','') else raw),response.headers
    try:
        compose('up','-d','--build')
        def ready():
            for _ in range(120):
                try:call('GET','/api/health');return
                except (OSError,AssertionError):time.sleep(.25)
            raise AssertionError('backend failed to start')
        ready()
        call('GET','/healthz');call('GET','/assets/missing.js',expected=404)
        _,headers=call('POST','/api/auth/setup',{'username':'admin','password':secrets.token_urlsafe(24)})
        cookie=headers['Set-Cookie'].split(';')[0]
        site,_=call('POST','/api/sites',{'name':'Signal Compose','allowed_origins':['https://shop.example'],'collection_policy':{'consent_required':True,'query_mode':'strip','auto_click':False}})
        sid,key=site['id'],site['key']
        config,headers=call('GET','/tracker-config/'+key)
        assert config['namespace']==f'site_{sid}' and config['policy']['consent_required'] is True and 'secret' not in json.dumps(config)
        assert headers['Access-Control-Allow-Origin']=='*' and headers['Cache-Control']=='no-store'
        script,headers=call('GET','/t.js');assert b'conflicting_installation' in script and 'javascript' in headers['Content-Type']
        payload={'key':key,'anon_id':'compose-browser-1','events':[{'type':'pageview','event_id':'compose-event-001','url':'https://shop.example/pricing?private=yes'}]}
        call('POST','/collect',payload,403,True)
        payload['consent']=True
        call('POST','/collect',payload,204,True);call('POST','/collect',payload,204,True)
        people,_=call('GET',f'/api/sites/{sid}/people');assert people['total']==1 and people['items'][0]['pageviews']==1
        pid=people['items'][0]['id'];events,_=call('GET',f'/api/sites/{sid}/people/{pid}/events');assert events['items'][0]['url']=='https://shop.example/pricing'
        token,_=call('POST',f'/api/sites/{sid}/installation-tests',{})
        payload.update(anon_id='compose-test-browser',test_token=token['token']);payload['events'][0]['event_id']='compose-test-001'
        call('POST','/collect',payload,204,True)
        receipt,_=call('GET',f'/api/sites/{sid}/installation-tests/'+token['token']);assert receipt['receipt']['analytics_written'] is False
        people,_=call('GET',f'/api/sites/{sid}/people');assert people['total']==1 and people['items'][0]['pageviews']==1
        # Identity replay and first-delivery ordering are checked through the deployed collector.
        def claim(user,event,revision=None):
            who={'user_id':user}
            if revision is not None:who.update(revision=revision,mutation_id='compose-mutation-'+user)
            return {'key':key,'anon_id':'compose-identity','consent':True,'identify':who,'events':[{'type':'custom','name':user,'event_id':event}]}
        first=claim('A','compose-identity-A');second=claim('B','compose-identity-B')
        call('POST','/collect',first,204,True);call('POST','/collect',second,204,True);call('POST','/collect',first,204,True)
        ordered=claim('C','compose-identity-C',200);call('POST','/collect',ordered,204,True)
        _,headers=call('POST','/collect',claim('D','compose-identity-D',100),204,True);assert headers['X-CDP-Identity']=='stale'
        cursor={'key':key,'anon_id':'compose-identity','consent':True,'identity_context':{'mutation_id':'compose-mutation-C','revision':200},'events':[{'type':'custom','name':'after-latest','event_id':'compose-after-latest'}]}
        call('POST','/collect',cursor,204,True)
        members,_=call('GET',f'/api/sites/{sid}/people?kind=member')
        latest=next(person for person in members['items'] if person['user_id']=='C')
        latest_events,_=call('GET',f"/api/sites/{sid}/people/{latest['id']}/events")
        assert any(event['name']=='after-latest' for event in latest_events['items'])
        assert not any(person['user_id']=='D' for person in members['items'])
        backend=compose('ps','-q','lite-cdp').stdout.strip()
        inspect=json.loads(subprocess.run(['docker','inspect',backend],capture_output=True,text=True,check=True).stdout)[0]
        assert inspect['Config']['User']=='app' and not any(inspect['NetworkSettings']['Ports'].values())
        # Static files: compressed, hashed names cached for a year, the page itself revalidated.
        cookie_kept,cookie=cookie,''
        page,headers=call('GET','/');assert headers['Cache-Control']=='no-cache'
        asset=re.search(rb'/assets/index-[^"]+\.js',page)[0].decode()
        body,headers=call('GET',asset,extra={'Accept-Encoding':'gzip'})
        assert headers['Content-Encoding']=='gzip' and b'createRoot' in gzip.decompress(body) and headers['Cache-Control']=='public, max-age=31536000, immutable'
        # A caller cannot buy new sign-in attempts by inventing X-Forwarded-For.
        def forged(n):return {'X-Forwarded-For':f'203.0.113.{n}'}
        for n in range(7):
            call('POST','/api/auth/login',{'username':'admin','password':'wrong password'},401 if n<5 else 429,extra=forged(n))
        # The bundled nginx and the API log no address, neither the caller's nor a forwarded one.
        logs=compose('logs','--no-log-prefix').stdout;assert '"POST /api/auth/login' in logs
        requests=[line for line in logs.splitlines() if ' /api/' in line or ' /collect' in line or '203.0.113.' in line]
        assert requests and not any(re.search(r'\b\d{1,3}(\.\d{1,3}){3}\b',line) for line in requests)
        # With one more trusted proxy in front, each visitor has a separate collection limit.
        env.update(ACCESS_TRUSTED_PROXIES='2',CDP_RATE_LIMIT='3')
        compose('up','-d','--no-build','--force-recreate','--no-deps','lite-cdp');ready()
        def visit(address,expected,spoof=''):
            sample={'key':key,'anon_id':'compose-limits','consent':True,'events':[{'type':'pageview','url':'https://shop.example/'}]}
            call('POST','/collect',sample,expected,True,{'X-Forwarded-For':spoof+address})
        for _ in range(3):visit('203.0.113.9',204)
        visit('203.0.113.9',429);visit('203.0.113.9',429,spoof='198.51.100.1, ');visit('203.0.113.10',204)
        cookie=cookie_kept;call('GET','/api/sites')
        result={'status':'passed','checks':['built nginx static and API','public config CORS/no-store/no-secret','real tracker route','required consent enforcement','event replay deduplication','URL sanitization','isolated installation receipt','legacy identity replay guard','ordered stale identity guard','acknowledged identity cursor','nonroot backend with no published port','gzip and cache policy','forged X-Forwarded-For cannot pass the sign-in limit','no client address in the logs','separate collection limits behind two proxies','session survives a replaced backend'],'disposable_project':True}
        (ROOT/'docs/signal-console-compose.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
    finally:
        compose('down','--volumes','--remove-orphans','--rmi','all')
