const SITE_ORIGIN = "https://salesio0514.github.io";
const ADMIN_URL = SITE_ORIGIN + "/SMBS-Homepage/admin/";
const REPO = "salesio0514/SMBS-Homepage";
const ALLOWED_EMAILS = ["salesio0514@gmail.com", "salesio.smbs@gmail.com"];

function b64url(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function decodeB64url(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}
async function sign(value, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value))));
}
async function verify(value, signature, secret) {
  return (await sign(value, secret)) === signature;
}
function cookieValue(request, name) {
  const raw = request.headers.get("Cookie") || "";
  const part = raw.split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="));
  return part ? decodeURIComponent(part.slice(name.length+1)) : "";
}
function json(data, status=200) {
  return new Response(JSON.stringify(data), {status, headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
}
function cors(response) {
  const h = new Headers(response.headers);
  h.set("Access-Control-Allow-Origin", SITE_ORIGIN);
  h.set("Access-Control-Allow-Methods", "GET,PUT,OPTIONS");
  h.set("Access-Control-Allow-Headers", "Authorization,Content-Type");
  h.set("Vary", "Origin");
  return new Response(response.body, {status:response.status,headers:h});
}
async function createToken(email, secret) {
  const payload = b64url(new TextEncoder().encode(JSON.stringify({email,exp:Date.now()+8*60*60*1000})));
  return payload + "." + await sign(payload, secret);
}
async function getUser(request, env) {
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const [payload, signature] = token.split(".");
  if (!payload || !signature || !(await verify(payload, signature, env.SESSION_SECRET))) return null;
  try {
    const data = JSON.parse(new TextDecoder().decode(decodeB64url(payload)));
    if (data.exp < Date.now() || !ALLOWED_EMAILS.includes(data.email)) return null;
    return data.email;
  } catch { return null; }
}
async function githubRead(path, env) {
  const r = await fetch("https://api.github.com/repos/"+REPO+"/contents/"+path, {
    headers:{"Authorization":"Bearer "+env.GITHUB_TOKEN,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"SMBS-Admin"}
  });
  if (!r.ok) throw new Error("GitHub 파일 조회 실패 ("+r.status+")");
  const d = await r.json();
  const raw = atob(d.content.replace(/\n/g,""));
  const bytes = Uint8Array.from(raw,c=>c.charCodeAt(0));
  return {sha:d.sha, content:new TextDecoder().decode(bytes)};
}
async function githubWrite(path, content, message, env) {
  let sha;
  try { sha = (await githubRead(path,env)).sha; } catch(e) {
    if (!String(e.message).includes("(404)")) throw e;
  }
  const bytes = new TextEncoder().encode(content);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  const body = {message,content:btoa(binary)};
  if (sha) body.sha = sha;
  const r = await fetch("https://api.github.com/repos/"+REPO+"/contents/"+path, {
    method:"PUT",
    headers:{"Authorization":"Bearer "+env.GITHUB_TOKEN,"Accept":"application/vnd.github+json","Content-Type":"application/json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"SMBS-Admin"},
    body:JSON.stringify(body)
  });
  if (!r.ok) throw new Error("GitHub 저장 실패 ("+r.status+"): "+(await r.text()).slice(0,300));
}
async function handle(request, env) {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") return new Response(null,{status:204,headers:{
    "Access-Control-Allow-Origin":SITE_ORIGIN,"Access-Control-Allow-Methods":"GET,PUT,OPTIONS",
    "Access-Control-Allow-Headers":"Authorization,Content-Type","Vary":"Origin"
  }});
  if (url.pathname === "/auth/login") {
    const state = crypto.randomUUID();
    const stateSig = await sign(state,env.SESSION_SECRET);
    const redirect = "https://accounts.google.com/o/oauth2/v2/auth?"+new URLSearchParams({
      client_id:env.GOOGLE_CLIENT_ID,redirect_uri:env.GOOGLE_REDIRECT_URI,response_type:"code",
      scope:"openid email profile",state:state+"."+stateSig,prompt:"select_account"
    });
    return new Response(null,{status:302,headers:{
      "Location":redirect,
      "Set-Cookie":"smbs_oauth_state="+encodeURIComponent(state)+"; HttpOnly; Secure; SameSite=Lax; Path=/auth/callback; Max-Age=600"
    }});
  }
  if (url.pathname === "/auth/callback") {
    const state = url.searchParams.get("state") || "";
    const [stateValue,stateSig] = state.split(".");
    const cookieState = cookieValue(request,"smbs_oauth_state");
    if (!stateValue || !stateSig || stateValue !== cookieState || !(await verify(stateValue,stateSig,env.SESSION_SECRET))) return new Response("인증 요청이 유효하지 않습니다.",{status:400,headers:{"Set-Cookie":"smbs_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/auth/callback; Max-Age=0"}});
    const code = url.searchParams.get("code");
    if (!code) return Response.redirect(ADMIN_URL+"?login=cancelled",302);
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token",{
      method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:new URLSearchParams({code,client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:env.GOOGLE_REDIRECT_URI,grant_type:"authorization_code"})
    });
    if (!tokenResponse.ok) return new Response("Google 토큰 교환에 실패했습니다.",{status:401});
    const tokens = await tokenResponse.json();
    const infoResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo",{headers:{Authorization:"Bearer "+tokens.access_token}});
    if (!infoResponse.ok) return new Response("Google 계정 확인에 실패했습니다.",{status:401});
    const profile = await infoResponse.json();
    const email = String(profile.email || "").toLowerCase();
    if (!profile.email_verified || !ALLOWED_EMAILS.includes(email)) return Response.redirect(ADMIN_URL+"?login=denied",302);
    const session = await createToken(email,env.SESSION_SECRET);
    return Response.redirect(ADMIN_URL+"#token="+encodeURIComponent(session)+"&email="+encodeURIComponent(email),302);
  }
  if (url.pathname.startsWith("/api/")) {
    const origin = request.headers.get("Origin");
    if (origin && origin !== SITE_ORIGIN) return cors(json({error:"허용되지 않은 출처입니다."},403));
    const email = await getUser(request,env);
    if (!email) return cors(json({error:"로그인이 필요하거나 세션이 만료되었습니다."},401));
    const path = url.pathname === "/api/notices" ? "data/notices.json" :
                 url.pathname === "/api/playlist" ? "data/playlist.json" : null;
    if (!path) return cors(json({error:"지원하지 않는 API입니다."},404));
    if (request.method === "GET") {
      try { return cors(json(JSON.parse((await githubRead(path,env)).content))); }
      catch(e) { return cors(json({error:e.message},500)); }
    }
    if (request.method === "PUT") {
      try {
        const data = await request.json();
        if (!data || !Array.isArray(data.items) || data.items.length > 500) return cors(json({error:"데이터 형식이 올바르지 않습니다."},400));
        const content = JSON.stringify({updatedAt:new Date().toISOString(),items:data.items},null,2)+"\n";
        await githubWrite(path,content,"Update "+path+" via SMBS Admin",env);
        return cors(json({ok:true,updatedBy:email}));
      } catch(e) { return cors(json({error:e.message},500)); }
    }
    return cors(json({error:"허용되지 않은 요청입니다."},405));
  }
  return new Response("SMBS Admin API",{status:200});
}
export default {fetch:handle};
