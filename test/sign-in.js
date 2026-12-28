const http=require('http'),fs=require('fs'),c=require('crypto'),R=require('path').join(__dirname,'..')+'/';
const I=R+'lib/invites.js',inv=c.randomBytes(27).toString('base64url');require(I);
const list=require.cache[require.resolve(I)].exports;const realHash=list[0].hash;list.push({name:'T',on:true,hash:c.createHash('sha256').update(inv).digest('hex')});
process.env.HT7PAY_SECRET=c.randomBytes(32).toString('hex');
const H={mcp:require(R+'api/mcp.js'),oauth:require(R+'api/oauth.js')},rw=JSON.parse(fs.readFileSync(R+'vercel.json')).rewrites;
const srv=http.createServer((q,s)=>{let b='';q.on('data',d=>b+=d).on('end',()=>{let u=new URL(q.url,'http://x'),m;for(const r of rw){const re=new RegExp('^'+r.source.replace(/\./g,'\\.').replace(':key','([^/]+)')+'$');if(m=re.exec(u.pathname)){const d=new URL(r.destination.replace(':key',m[1]||''),'http://x');u.searchParams.forEach((v,k)=>d.searchParams.append(k,v));u=d;break}}
 q.query=Object.fromEntries(u.searchParams);const t=q.headers['content-type']||'';q.body=/json/.test(t)?JSON.parse(b||'null'):/urlenc/.test(t)?Object.fromEntries(new URLSearchParams(b)):undefined;const h=H[u.pathname.replace('/api/','')];h?h(q,s):(s.statusCode=404,s.end())})});
let n=0,f=0;const ok=(l,v)=>{n++;if(!v){f++;console.log('FAIL',l)}};
srv.listen(8099,async()=>{const B='http://localhost:8099',J=(p,b,h={})=>fetch(B+p,{method:'POST',headers:{'content-type':'application/json',...h},body:JSON.stringify(b)}),F=(p,b)=>fetch(B+p,{method:'POST',redirect:'manual',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(b)});
 let r=await J('/mcp',{});ok('401',r.status===401&&/resource_metadata/.test(r.headers.get('www-authenticate')));
 for(const p of ['/.well-known/oauth-protected-resource/mcp','/.well-known/oauth-authorization-server','/.well-known/openid-configuration'])ok(p,(await fetch(B+p)).status===200);
 const G=['','-sandbox','-test'].flatMap(x=>['r','a'].map(y=>`https://oauth-redirect${x}.googleusercontent.com/${y}/abc`));
 for(const uris of [G,['https://grok.com/connectors-oauth-exchange-code/'],['https://chatgpt.com/connector_platform_oauth_redirect'],['https://claude.ai/api/mcp/auth_callback']]){
  r=await J('/oauth/register',{redirect_uris:uris,client_name:'x'});ok('reg',r.status===201);const cl=(await r.json()).client_id,v=c.randomBytes(32).toString('base64url');
  const q={response_type:'code',client_id:cl,redirect_uri:uris[0],state:'s&"1',code_challenge:c.createHash('sha256').update(v).digest('base64url'),code_challenge_method:'S256',resource:'https://ht7pay.vercel.app/mcp'};
  r=await fetch(B+'/oauth/authorize?'+new URLSearchParams(q));const t=await r.text();ok('page',r.status===200&&t.includes('Connect HT7 Pay to'));
  ok('bad invite',(await F('/oauth/authorize',{...q,invite:'x'.repeat(40)})).status===401);
  ok('wrong redirect',(await fetch(B+'/oauth/authorize?'+new URLSearchParams({...q,redirect_uri:'https://grok.com/connectors/evil'}))).status===400);
  ok('plain pkce refused',/error=invalid_request/.test((await fetch(B+'/oauth/authorize?'+new URLSearchParams({...q,code_challenge_method:'plain'}),{redirect:'manual'})).headers.get('location')));
  r=await F('/oauth/authorize',{...q,invite:'https://ht7pay.vercel.app/connect/'+inv+'/'});const L=new URL(r.headers.get('location'));ok('303',r.status===303&&L.searchParams.get('state')===q.state);
  const ex={grant_type:'authorization_code',code:L.searchParams.get('code'),redirect_uri:uris[0],client_id:cl,code_verifier:v};
  ok('bad verifier',(await F('/oauth/token',{...ex,code_verifier:'a'.repeat(43)})).status===400);
  const tok=await(await F('/oauth/token',ex)).json();ok('token',tok.access_token);ok('reuse',(await F('/oauth/token',ex)).status===400);
  const rf=await(await F('/oauth/token',{grant_type:'refresh_token',refresh_token:tok.refresh_token,client_id:cl})).json();ok('refresh',rf.access_token&&rf.refresh_token===tok.refresh_token);
  ok('refresh not access',(await J('/mcp',{},{authorization:'Bearer '+tok.refresh_token})).status===401);
  for(const cards of [true,false]){let h={authorization:'Bearer '+rf.access_token};const M=async(method,params)=>{const x=await J('/mcp',{jsonrpc:'2.0',id:1,method,params},h);const s=x.headers.get('mcp-session-id');if(s)h['mcp-session-id']=s;return(await x.json()).result};
   await M('initialize',{protocolVersion:'2025-11-25',capabilities:cards?{extensions:{'io.modelcontextprotocol/ui':{}}}:{},clientInfo:{name:'app'}});
   ok('tools',(await M('tools/list',{})).tools.length===(cards?8:9));const T=(name,a)=>M('tools/call',{name,arguments:a});
   const lim=(await T('set_limit',{item:'2 hard drives',limit_usd:120})).content[0].text.split('limit_code: ')[1];
   ok('over',(await T('show_purchase',{limit_code:lim,store:'S',total_usd:150,pay_method:'card',price_is_real:false,tax:'included',shipping:'free'})).structuredContent.state==='blocked');
   const s=await T('show_purchase',{limit_code:lim,store:'S',total_usd:112,pay_method:'card',price_is_real:false,tax:'included',shipping:'free'});
   const y=cards?await T('answer_purchase',{yes_code:s._meta['ht7pay/yes'],answer:'yes'}):await T('person_said',{ask_code:s.content[0].text.split('ask_code: ')[1],answer:'yes',their_exact_words:'yes'});
   ok('paid',y.structuredContent.state==='paid');ok('receipt',/^Genuine/.test((await T('check_receipt',{receipt_code:y.structuredContent.code})).content[0].text))}
  list[1].on=false;ok('turned off',(await J('/mcp',{},{authorization:'Bearer '+rf.access_token})).status===401&&(await F('/oauth/token',{grant_type:'refresh_token',refresh_token:tok.refresh_token})).status===400);list[1].on=true;
 }
 // Regular has its own sign-in, and the two never mix
 {const W='https://ht7pay.vercel.app/regular',G2='https://claude.ai/api/mcp/auth_callback';let m=await(await fetch(B+'/.well-known/oauth-protected-resource/regular/mcp')).json();ok('its own resource',m.resource===W+'/mcp'&&m.authorization_servers[0]===W);m=await(await fetch(B+'/.well-known/oauth-authorization-server/regular')).json();ok('its own server',m.issuer===W&&m.token_endpoint===W+'/oauth/token'&&m.authorization_endpoint===W+'/oauth/authorize');
  const cl=(await(await J('/regular/oauth/register',{redirect_uris:[G2]})).json()).client_id,v=c.randomBytes(32).toString('base64url'),q={response_type:'code',client_id:cl,redirect_uri:G2,state:'s',code_challenge:c.createHash('sha256').update(v).digest('base64url'),code_challenge_method:'S256',resource:W+'/mcp'};
  ok('says real money',/This is real money/.test(await(await fetch(B+'/regular/oauth/authorize?'+new URLSearchParams(q))).text()));ok('Practice page refuses it',/invalid_target/.test((await fetch(B+'/oauth/authorize?'+new URLSearchParams(q),{redirect:'manual'})).headers.get('location')));
  let r=await F('/regular/oauth/authorize',{...q,invite:inv});ok('not let in',r.status===401&&/Regular isn/.test(await r.text()));list[1].regular=true;const code=async(p,q)=>new URL((await F(p+'/oauth/authorize',{...q,invite:inv})).headers.get('location')).searchParams.get('code'),ex={grant_type:'authorization_code',redirect_uri:G2,client_id:cl,code_verifier:v};
  ok('a Regular code is no good in Practice',(await F('/oauth/token',{...ex,code:await code('/regular',q)})).status===400);const{resource,...bare}=q;ok('nor a Practice code in Regular',(await F('/regular/oauth/token',{...ex,code:await code('',bare)})).status===400);
  const t=await(await F('/regular/oauth/token',{...ex,code:await code('/regular',q)})).json(),ping=(p,k)=>J(p,{jsonrpc:'2.0',id:1,method:'ping'},{authorization:'Bearer '+k}).then(x=>x.status);ok('works in Regular only',await ping('/regular/mcp',t.access_token)===200&&await ping('/mcp',t.access_token)===401);
  const rf=(p)=>F(p+'/oauth/token',{grant_type:'refresh_token',refresh_token:t.refresh_token,client_id:cl}).then(x=>x.status);ok('refresh stays on its side',await rf('/regular')===200&&await rf('')===400);list[1].regular=false;ok('taking Regular away works right away',await ping('/regular/mcp',t.access_token)===401&&await rf('/regular')===400)}
 for(const u of ['https://evil.com/connectors','https://grok.com.evil.com/connectors','http://grok.com/connectors','https://grok.com@evil.com/connectors','https://chatgpt.com/other','javascript:alert(1)'])ok('refuse '+u,(await J('/oauth/register',{redirect_uris:[u]})).status===400);
 ok('old link works',(await J('/connect/'+inv,{jsonrpc:'2.0',id:1,method:'ping'})).status===200);ok('bad link',(await J('/connect/'+'z'.repeat(36),{})).status===404);
 delete process.env.HT7PAY_SECRET;ok('no secret closed',(await J('/oauth/register',{redirect_uris:G})).status===503&&(await J('/mcp',{},{authorization:'Bearer a.b'})).status===401&&(await J('/connect/'+inv,{jsonrpc:'2.0',id:1,method:'ping'})).status===200);
 console.log(n-f,'of',n,'passed');srv.close();process.exit()});
