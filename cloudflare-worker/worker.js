const SITE_ORIGIN="https://salesio0514.github.io";
const REPO="salesio0514/SMBS-Homepage";
function b64url(bytes){let s="";for(const b of bytes)s+=String.fromCharCode(b);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"")}
function decodeB64url(s){s=s.replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
async function sign(v,secret){const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return b64url(new Uint8Array(await crypto.subtle.sign("HMAC",k,new TextEncoder().encode(v))))}
async function verify(v,s,secret){return(await sign(v,secret))===s}
function json(d,status=200){return new Response(JSON.stringify(d),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}})}
function cors(r){const h=new Headers(r.headers);h.set("Access-Control-Allow-Origin",SITE_ORIGIN);h.set("Access-Control-Allow-Methods","GET,PUT,POST,OPTIONS");h.set("Access-Control-Allow-Headers","Authorization,Content-Type");h.set("Vary","Origin");return new Response(r.body,{status:r.status,headers:h})}
function equal(a,b){if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0}
function accounts(env){return [{username:env.ADMIN1_USERNAME,password:env.ADMIN1_PASSWORD},{username:env.ADMIN2_USERNAME,password:env.ADMIN2_PASSWORD}].filter(a=>typeof a.username==="string"&&a.username&&typeof a.password==="string"&&a.password)}
async function makeToken(secret,username){const p=b64url(new TextEncoder().encode(JSON.stringify({sub:"smbs-admin",username,exp:Date.now()+10*365*24*60*60*1000})));return p+"."+await sign(p,secret)}
async function getUser(req,env){const a=req.headers.get("Authorization")||"",t=a.startsWith("Bearer ")?a.slice(7):"",[p,s]=t.split(".");if(!p||!s||!env.SESSION_SECRET||!(await verify(p,s,env.SESSION_SECRET)))return null;try{const d=JSON.parse(new TextDecoder().decode(decodeB64url(p)));return d.exp>Date.now()&&d.sub==="smbs-admin"&&accounts(env).some(a=>equal(a.username,d.username))?d.username:null}catch{return null}}
async function githubRead(path,env){const r=await fetch("https://api.github.com/repos/"+REPO+"/contents/"+path,{headers:{"Authorization":"Bearer "+env.GITHUB_TOKEN,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"SMBS-Admin"}});if(!r.ok)throw new Error("GitHub 파일 조회 실패 ("+r.status+")");const d=await r.json(),raw=atob(d.content.replace(/\n/g,""));return{sha:d.sha,content:new TextDecoder().decode(Uint8Array.from(raw,c=>c.charCodeAt(0)))}}
async function githubWrite(path,content,message,env){let sha;try{sha=(await githubRead(path,env)).sha}catch(e){if(!String(e.message).includes("(404)"))throw e}const bytes=new TextEncoder().encode(content);let bin="";for(const b of bytes)bin+=String.fromCharCode(b);const body={message,content:btoa(bin)};if(sha)body.sha=sha;const r=await fetch("https://api.github.com/repos/"+REPO+"/contents/"+path,{method:"PUT",headers:{"Authorization":"Bearer "+env.GITHUB_TOKEN,"Accept":"application/vnd.github+json","Content-Type":"application/json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"SMBS-Admin"},body:JSON.stringify(body)});if(!r.ok)throw new Error("GitHub 저장 실패 ("+r.status+"): "+(await r.text()).slice(0,300))}
function clean(v,max){return String(v??"").trim().replace(/\s+/g," ").slice(0,max)}
function getIp(req){return req.headers.get("CF-Connecting-IP")||"unknown"}
function maskIp(ip){if(ip.includes(".")){const p=ip.split(".");return p.length===4?p[0]+"."+p[1]+".*.*":"비공개"}if(ip.includes(":"))return ip.split(":").slice(0,2).join(":")+":*:*";return "비공개"}
async function ipHash(ip,env){return sign("smbs-community:"+ip,env.SESSION_SECRET)}
async function logAction(env,action,target,hash,reason,actor){await env.DB.prepare("INSERT INTO community_moderation_logs (id,action,target_id,ip_hash,reason,actor,created_at) VALUES (?,?,?,?,?,?,?)").bind(crypto.randomUUID(),action,target||"",hash||"",reason||"",actor,new Date().toISOString()).run()}
async function communityPublic(req,env,u){
 if(!env.DB)return cors(json({error:"게시판 데이터베이스 연결을 확인할 수 없습니다."},503));
 if(u.pathname==="/community/posts"&&req.method==="GET"){
  const rows=await env.DB.prepare("SELECT id,nickname,title,story,song_request,artist,masked_ip,created_at FROM community_posts WHERE status='visible' ORDER BY created_at DESC LIMIT 100").all();
  return cors(json({items:rows.results||[]}));
 }
 if(u.pathname==="/community/submit"&&req.method==="POST"){
  if(req.headers.get("Origin")!==SITE_ORIGIN)return cors(json({error:"허용되지 않은 출처입니다."},403));
  let b;try{b=await req.json()}catch{return cors(json({error:"입력 형식이 올바르지 않습니다."},400))}
  const nickname=clean(b.nickname,24),title=clean(b.title,100),story=String(b.story??"").trim().slice(0,3000),song=clean(b.song_request,160),artist=clean(b.artist,100);
  if(!nickname||!title||(!story&&!song))return cors(json({error:"닉네임, 제목과 사연 또는 신청곡을 입력해 주세요."},400));
  if(nickname.length<2||title.length<2)return cors(json({error:"닉네임과 제목은 2자 이상 입력해 주세요."},400));
  const ip=getIp(req),hash=await ipHash(ip,env),now=new Date(),iso=now.toISOString();
  const restriction=await env.DB.prepare("SELECT id FROM community_restrictions WHERE ip_hash=? AND active=1 AND (expires_at='' OR expires_at>?) LIMIT 1").bind(hash,iso).first();
  if(restriction)return cors(json({error:"게시판 이용이 제한된 상태입니다. 관리자에게 문의해 주세요."},403));
  const recent=await env.DB.prepare("SELECT COUNT(*) AS n FROM community_posts WHERE ip_hash=? AND created_at>?").bind(hash,new Date(now.getTime()-10*60*1000).toISOString()).first();
  if((recent?.n||0)>=5)return cors(json({error:"짧은 시간에 등록할 수 있는 게시글 수를 초과했습니다. 잠시 후 다시 시도해 주세요."},429));
  const id=crypto.randomUUID();
  await env.DB.prepare("INSERT INTO community_posts (id,nickname,title,story,song_request,artist,masked_ip,ip_hash,created_at,status) VALUES (?,?,?,?,?,?,?,?,?,'visible')").bind(id,nickname,title,story,song,artist,maskIp(ip),hash,iso).run();
  return cors(json({ok:true,id}));
 }
 return cors(json({error:"지원하지 않는 게시판 요청입니다."},404));
}
async function communityAdmin(req,env,u,user){
 if(!env.DB)return cors(json({error:"게시판 데이터베이스 연결을 확인할 수 없습니다."},503));
 if(u.pathname==="/api/community/posts"&&req.method==="GET"){
  const rows=await env.DB.prepare("SELECT id,nickname,title,story,song_request,artist,masked_ip,ip_hash,created_at,status,moderation_reason FROM community_posts WHERE status!='deleted' ORDER BY created_at DESC LIMIT 300").all();
  return cors(json({items:rows.results||[]}));
 }
 if(u.pathname==="/api/community/moderate"&&req.method==="POST"){
  let b;try{b=await req.json()}catch{return cors(json({error:"요청 형식이 올바르지 않습니다."},400))}
  const action=["hide","show","delete"].includes(b.action)?b.action:"",id=clean(b.id,80),reason=clean(b.reason,300);
  if(!action||!id)return cors(json({error:"조치 정보가 올바르지 않습니다."},400));
  const status=action==="hide"?"hidden":action==="show"?"visible":"deleted",now=new Date().toISOString();
  const row=await env.DB.prepare("SELECT ip_hash FROM community_posts WHERE id=?").bind(id).first();
  if(!row)return cors(json({error:"게시글을 찾을 수 없습니다."},404));
  await env.DB.prepare("UPDATE community_posts SET status=?,moderation_reason=?,moderated_at=?,moderated_by=? WHERE id=?").bind(status,reason,now,user,id).run();
  await logAction(env,action,id,row.ip_hash,reason,user);
  return cors(json({ok:true}));
 }
 if(u.pathname==="/api/community/restrict"&&req.method==="POST"){
  let b;try{b=await req.json()}catch{return cors(json({error:"요청 형식이 올바르지 않습니다."},400))}
  const hash=clean(b.ip_hash,100),reason=clean(b.reason,300),type=b.type==="permanent"?"permanent":"temporary",days=Math.max(1,Math.min(365,Number(b.days)||7));
  if(!hash||!reason)return cors(json({error:"대상과 제한 사유를 입력해 주세요."},400));
  const id=crypto.randomUUID(),now=new Date(),created=now.toISOString(),expires=type==="permanent"?"":new Date(now.getTime()+days*86400000).toISOString();
  await env.DB.prepare("INSERT INTO community_restrictions (id,ip_hash,restriction_type,reason,created_at,expires_at,created_by,active) VALUES (?,?,?,?,?,?,?,1)").bind(id,hash,type,reason,created,expires,user).run();
  await logAction(env,"restrict",id,hash,reason,user);
  return cors(json({ok:true,id}));
 }
 if(u.pathname==="/api/community/unrestrict"&&req.method==="POST"){
  let b;try{b=await req.json()}catch{return cors(json({error:"요청 형식이 올바르지 않습니다."},400))}
  const id=clean(b.id,80);if(!id)return cors(json({error:"제한 정보가 없습니다."},400));
  await env.DB.prepare("UPDATE community_restrictions SET active=0 WHERE id=?").bind(id).run();
  await logAction(env,"unrestrict",id,"",clean(b.reason,300),user);
  return cors(json({ok:true}));
 }
 if(u.pathname==="/api/community/restrictions"&&req.method==="GET"){
  const rows=await env.DB.prepare("SELECT id,ip_hash,restriction_type,reason,created_at,expires_at,created_by,active FROM community_restrictions ORDER BY created_at DESC LIMIT 200").all();
  return cors(json({items:rows.results||[]}));
 }
 return cors(json({error:"지원하지 않는 게시판 관리 요청입니다."},404));
}
async function handle(req,env){const u=new URL(req.url);if(req.method==="OPTIONS")return new Response(null,{status:204,headers:{"Access-Control-Allow-Origin":SITE_ORIGIN,"Access-Control-Allow-Methods":"GET,PUT,POST,OPTIONS","Access-Control-Allow-Headers":"Authorization,Content-Type","Vary":"Origin"}});
if(u.pathname==="/auth/login"&&req.method==="POST"){if(req.headers.get("Origin")!==SITE_ORIGIN)return cors(json({error:"허용되지 않은 출처입니다."},403));const list=accounts(env);if(list.length!==2||!env.SESSION_SECRET)return cors(json({error:"관리자 인증 설정이 완료되지 않았습니다."},503));let b;try{b=await req.json()}catch{return cors(json({error:"요청 형식이 올바르지 않습니다."},400))}const match=list.find(a=>equal(String(b.username||""),a.username)&&equal(String(b.password||""),a.password));if(!match)return cors(json({error:"아이디 또는 비밀번호가 올바르지 않습니다."},401));return cors(json({token:await makeToken(env.SESSION_SECRET,match.username),username:match.username}))}
if(u.pathname.startsWith("/community/")){const o=req.headers.get("Origin");if(o&&o!==SITE_ORIGIN)return cors(json({error:"허용되지 않은 출처입니다."},403));try{return await communityPublic(req,env,u)}catch(e){return cors(json({error:e.message||"게시판 요청 실패"},500))}}
if(u.pathname.startsWith("/api/")){const o=req.headers.get("Origin");if(o&&o!==SITE_ORIGIN)return cors(json({error:"허용되지 않은 출처입니다."},403));const user=await getUser(req,env);if(!user)return cors(json({error:"로그인이 필요하거나 세션이 만료되었습니다."},401));if(u.pathname.startsWith("/api/community/")){try{return await communityAdmin(req,env,u,user)}catch(e){return cors(json({error:e.message||"게시판 관리 요청 실패"},500))}}
const path=u.pathname==="/api/notices"?"data/notices.json":u.pathname==="/api/playlist"?"data/playlist.json":null;if(!path)return cors(json({error:"지원하지 않는 API입니다."},404));if(req.method==="GET"){try{return cors(json(JSON.parse((await githubRead(path,env)).content)))}catch(e){return cors(json({error:e.message},500))}}if(req.method==="PUT"){try{const d=await req.json();if(!d||!Array.isArray(d.items)||d.items.length>500)return cors(json({error:"데이터 형식이 올바르지 않습니다."},400));await githubWrite(path,JSON.stringify({updatedAt:new Date().toISOString(),items:d.items},null,2)+"\n","Update "+path+" via SMBS Admin",env);return cors(json({ok:true,updatedBy:user}))}catch(e){return cors(json({error:e.message},500))}}return cors(json({error:"허용되지 않은 요청입니다."},405))}
return new Response("SMBS Admin API",{status:200,headers:{"Cache-Control":"no-store"}})}
export default{fetch:handle};
