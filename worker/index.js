import {scrypt} from "node:crypto";

const minute = 60_000;
const sessionAge = 7 * 24 * 60 * 60 * 1000;
const sessionName = "__Host-flowu";
const categories = new Set(["sell", "gift", "want", "rent", "lend", "borrow", "help", "lost", "found", "team"]);
const reportReasons = new Set(["信息不实","内容不当","重复发布","其他"]);
const idPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const profileCampuses = new Set(["燕园校区", "医学部校区", "其他校区"]);
const campuses = new Set([...profileCampuses, "可协商"]);
const defaultProfile = {displayName:"校园用户", campus:"", bio:"", showCampus:true};
const emailRule = /^[a-z0-9][a-z0-9._-]{0,62}@stu\.pku\.edu\.cn$/;
const passwordHashFormat = /^scrypt-v1:([0-9a-f]{32}):([0-9a-f]{64})$/;
const scryptOptions = {N:16_384,r:8,p:5,maxmem:32*1024*1024};
const mailEndpoints = {
  "cn-hangzhou":"dm.aliyuncs.com",
  "ap-southeast-1":"dm.ap-southeast-1.aliyuncs.com",
  "ap-southeast-2":"dm.ap-southeast-2.aliyuncs.com",
  "us-east-1":"dm.us-east-1.aliyuncs.com",
  "eu-central-1":"dm.eu-central-1.aliyuncs.com",
};
const secureHeaders = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "Content-Security-Policy": "default-src 'self'; img-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
};

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function fail(status, message) { throw new RequestError(status, message); }
function json(value, status=200, headers={}) {
  return Response.json(value, {status,headers:{...secureHeaders,"Cache-Control":"no-store",...headers}});
}
function bytes(encoded) { return Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0)); }
function hex(buffer) { return Array.from(new Uint8Array(buffer), n => n.toString(16).padStart(2,"0")).join(""); }
const encode = value => new TextEncoder().encode(value);
const hash = async value => hex(await crypto.subtle.digest("SHA-256", encode(value)));
async function mac(secret, value) {
  const key = await crypto.subtle.importKey("raw",encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return hex(await crypto.subtle.sign("HMAC",key,encode(value)));
}
function equalDigest(a,b) {
  let difference = a.length ^ b.length;
  for (let i=0;i<a.length;i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}
function code() {
  const random = new Uint32Array(1);
  do { crypto.getRandomValues(random); } while(random[0] >= 4_294_000_000);
  return String(random[0] % 1_000_000).padStart(6,"0");
}
function sessionToken(request) {
  const supplied = request.headers.get("X-FlowU-Session");
  if (supplied && /^[0-9a-f]{64}$/.test(supplied)) return supplied;
  const value = request.headers.get("Cookie")?.match(/(?:^|;\s*)__Host-flowu=([0-9a-f]{64})(?:;|$)/);
  return value?.[1] || "";
}
async function account(request, db) {
  const token = sessionToken(request);
  if (!token) return null;
  return db.prepare(`SELECT a.id, a.email, a.is_admin FROM sessions s JOIN accounts a ON a.id = s.account_id
    WHERE s.token_hash = ? AND s.expires_at > ?`).bind(await hash(token),Date.now()).first();
}
async function requireAccount(request, db) {
  const user = await account(request, db);
  if (!user) fail(401,"请先验证北大学生邮箱。");
  return user;
}
async function requireAdmin(request, db) {
  const user = await requireAccount(request,db);
  if (!user.is_admin) fail(403,"只有管理员可以管理全站发布。");
}
async function readJson(request, limit=2048) {
  if (!request.headers.get("Content-Type")?.startsWith("application/json")) fail(415,"请求格式不正确。");
  if (Number(request.headers.get("Content-Length")) > limit) fail(413,"上传内容过大。");
  const reader = request.body?.getReader();
  if (!reader) fail(400,"请填写表单。");
  const decoder = new TextDecoder();
  let body = "";
  let length = 0;
  for (;;) {
    const {value,done} = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) { await reader.cancel(); fail(413,"上传内容过大。"); }
    body += decoder.decode(value,{stream:true});
  }
  try {
    const data = JSON.parse(body + decoder.decode());
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch {}
  fail(400,"请求格式不正确。");
}
const trim = (value, max) => typeof value === "string" && value.length <= max ? value.trim() : "";
function campusEmail(value) {
  const email = trim(value,96).toLowerCase();
  if (!emailRule.test(email)) fail(400,"请输入以 @stu.pku.edu.cn 结尾的北大学生邮箱。");
  return email;
}
function accountPassword(value) {
  if (typeof value!=="string" || value.length>256) fail(400,"密码须为 10 到 128 个字符。");
  const password = value.normalize("NFC");
  const length = Array.from(password).length;
  if (length<10 || length>128) fail(400,"密码须为 10 到 128 个字符。");
  return password;
}
function derivePassword(password, salt) {
  return new Promise((resolve,reject)=>{
    scrypt(password,salt,32,scryptOptions,(error,digest)=>{
      if (error) reject(error);
      else resolve(digest.toString("hex"));
    });
  });
}
function mailReady(env) {
  return Boolean(env.OTP_KEY && env.ALIYUN_ACCESS_KEY_ID && env.ALIYUN_ACCESS_KEY_SECRET &&
    Object.hasOwn(mailEndpoints,env.ALIYUN_DIRECTMAIL_REGION) &&
    /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(env.MAIL_FROM || ""));
}
function rpcEncode(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, char => "%" + char.charCodeAt(0).toString(16).toUpperCase());
}
async function signMailRequest(params, secret) {
  const canonical = Object.keys(params).sort().map(key => rpcEncode(key) + "=" + rpcEncode(params[key])).join("&");
  const key = await crypto.subtle.importKey("raw",encode(secret+"&"),{name:"HMAC",hash:"SHA-1"},false,["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC",key,encode("POST&%2F&"+rpcEncode(canonical))));
  const signature = btoa(String.fromCharCode(...bytes));
  return canonical + "&Signature=" + rpcEncode(signature);
}
function directMailFailure(stage, details={}) {
  console.error("FlowU DirectMail", {stage,...details});
  fail(502,"验证码发送失败，请稍后再试。");
}
async function sendLoginCode(env,email,otp) {
  const region = env.ALIYUN_DIRECTMAIL_REGION;
  const params = {
    AccessKeyId:env.ALIYUN_ACCESS_KEY_ID, AccountName:env.MAIL_FROM, Action:"SingleSendMail",
    AddressType:"1", Format:"JSON", FromAlias:"FlowU", RegionId:region, ReplyToAddress:"false",
    SignatureMethod:"HMAC-SHA1", SignatureNonce:crypto.randomUUID(), SignatureVersion:"1.0",
    Subject:"FlowU 校园邮箱登录验证码", Timestamp:new Date().toISOString().replace(/\.\d{3}Z$/,"Z"),
    ToAddress:email, Version:"2015-11-23",
    TextBody:`你的 FlowU 登录验证码为 ${otp}，10 分钟内有效。若此操作由他人发起，可忽略本邮件。`,
  };
  const body = await signMailRequest(params,env.ALIYUN_ACCESS_KEY_SECRET);
  let response;
  try {
    response = await fetch("https://"+mailEndpoints[region]+"/",{
      method:"POST",
      headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body,
      // Reject redirects without relying on the newer `error` mode in Workers.
      redirect:"manual",
      signal:AbortSignal.timeout(8000),
    });
  } catch(error) {
    directMailFailure(error?.name==="TimeoutError" ? "timeout" : "connection");
  }
  if (response.status>=300 && response.status<400) {
    directMailFailure("redirect-response", {status:response.status});
  }
  let result;
  try {
    result = await response.json();
  } catch {
    directMailFailure("unexpected-response", {status:response.status});
  }
  if (!response.ok || result?.Code || !result?.RequestId) {
    const code = typeof result?.Code==="string" && /^[A-Za-z0-9_.-]{1,80}$/.test(result.Code) ? result.Code : "";
    directMailFailure("provider-response", {status:response.status,code});
  }
}
async function quota(db, key, bucket, limit) {
  const entry = await db.prepare(`INSERT INTO rate_limits (rate_key,bucket,count) VALUES (?,?,1)
    ON CONFLICT(rate_key) DO UPDATE SET bucket=excluded.bucket,
    count=CASE WHEN rate_limits.bucket=excluded.bucket THEN rate_limits.count+1 ELSE 1 END
    WHERE rate_limits.bucket<>excluded.bucket OR rate_limits.count<? RETURNING count`)
    .bind(key,bucket,limit).first();
  if (!entry) fail(429,"操作太频繁，请稍后再试。");
}
const clientIP = request => request.headers.get("CF-Connecting-IP") || "unknown";
async function requestCode(request, env) {
  const body = await readJson(request);
  const email = campusEmail(body.email);
  if (!mailReady(env)) fail(503,"邮件服务待启用，暂时无法发送验证码。");
  const db = env.DB;
  const now = Date.now();
  await quota(db,await mac(env.OTP_KEY,"send-ip:"+clientIP(request)),Math.floor(now/(10*minute)),24);
  const otp = code();
  const digest = await mac(env.OTP_KEY,`otp:${email}:${otp}`);
  const row = await db.prepare(`INSERT INTO login_codes (email,digest,expires_at,sent_at,attempts) VALUES (?,?,?,?,0)
    ON CONFLICT(email) DO UPDATE SET digest=excluded.digest,expires_at=excluded.expires_at,
    sent_at=excluded.sent_at,attempts=0 WHERE login_codes.sent_at <= ? RETURNING email`)
    .bind(email,digest,now+10*minute,now,now-minute).first();
  if (!row) fail(429,"请在上次发送满 1 分钟后重试。");
  try {
    await quota(db,await mac(env.OTP_KEY,"send-email:"+email),Math.floor(now/(60*minute)),5);
    await sendLoginCode(env,email,otp);
  } catch(error) {
    await db.prepare("DELETE FROM login_codes WHERE email = ? AND digest = ?").bind(email,digest).run();
    if (error instanceof RequestError) throw error;
    directMailFailure("prepare-request");
  }
  return json({message:"验证码已发出，请查看北大学生邮箱。"});
}
async function setPassword(request, env) {
  const body = await readJson(request);
  const email = campusEmail(body.email);
  const otp = trim(body.code,6);
  if (!/^\d{6}$/.test(otp)) fail(400,"请输入 6 位验证码。");
  const password = accountPassword(body.password);
  if (!mailReady(env)) fail(503,"邮件服务待启用，暂时无法验证。");
  const db = env.DB;
  const now = Date.now();
  await quota(db,await mac(env.OTP_KEY,"verify-ip:"+clientIP(request)),Math.floor(now/(10*minute)),72);
  const row = await db.prepare(`UPDATE login_codes SET attempts=attempts+1
    WHERE email=? AND expires_at>? AND attempts<5 RETURNING digest`).bind(email,now).first();
  const digest = await mac(env.OTP_KEY,`otp:${email}:${otp}`);
  if (!row || !equalDigest(row.digest,digest)) fail(400,"验证码无效或已过期，可以重新发送。");
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const passwordHash = `scrypt-v1:${salt}:${await derivePassword(password,salt)}`;
  const consumed = await db.prepare("DELETE FROM login_codes WHERE email=? AND digest=? AND expires_at>? RETURNING email")
    .bind(email,digest,Date.now()).first();
  if (!consumed) fail(400,"验证码已使用或已过期。");
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await db.batch([
    db.prepare(`INSERT INTO accounts (id,email,created_at,password_hash) VALUES (?,?,?,?)
      ON CONFLICT(email) DO UPDATE SET password_hash=excluded.password_hash`)
      .bind(crypto.randomUUID(),email,now,passwordHash),
    db.prepare("DELETE FROM sessions WHERE account_id=(SELECT id FROM accounts WHERE email=?)").bind(email),
    db.prepare("INSERT INTO sessions (token_hash,account_id,expires_at) SELECT ?,id,? FROM accounts WHERE email=?")
      .bind(await hash(token),now+sessionAge,email),
  ]);
  return json({email,sessionToken:token});
}
async function logIn(request, db) {
  const body = await readJson(request);
  const email = campusEmail(body.email);
  const password = accountPassword(body.password);
  const now = Date.now();
  const bucket = Math.floor(now/(10*minute));
  await quota(db,"login-ip:"+await hash(clientIP(request)),bucket,40);
  await quota(db,"login-email:"+await hash(email),bucket,10);
  const row = await db.prepare("SELECT id,password_hash FROM accounts WHERE email=?").bind(email).first();
  const saved = passwordHashFormat.exec(row?.password_hash || "");
  // Use the same derivation cost for accounts that have no password yet.
  const actual = await derivePassword(password,saved?.[1] || "0".repeat(32));
  const matches = equalDigest(actual,saved?.[2] || "0".repeat(64));
  if (!saved || !matches) fail(401,"邮箱或密码不正确。首次使用密码登录前，请先设置密码。");
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  // A password reset can revoke the old hash while this request is deriving it.
  const session = await db.prepare(`INSERT INTO sessions (token_hash,account_id,expires_at)
    SELECT ?,id,? FROM accounts WHERE id=? AND password_hash=? RETURNING account_id`)
    .bind(await hash(token),now+sessionAge,row.id,row.password_hash).first();
  if (!session) fail(401,"密码已更新，请使用新密码登录。");
  return json({email,sessionToken:token});
}
const profileFields = "display_name AS displayName, campus, bio, show_campus AS showCampus";
function profileResponse(row) {
  return json({profile:row ? {...row,showCampus:Boolean(row.showCampus)} : defaultProfile});
}
async function readProfile(request, db) {
  const user = await requireAccount(request,db);
  const row = await db.prepare(`SELECT ${profileFields} FROM account_profiles WHERE account_id=?`)
    .bind(user.id).first();
  return profileResponse(row);
}
async function saveProfile(request, db) {
  const user = await requireAccount(request,db);
  const body = await readJson(request);
  const displayName = trim(body.displayName,20);
  if (!displayName) fail(400,"请填写 20 个字符以内的昵称。");
  if (body.campus!=="" && !profileCampuses.has(body.campus)) fail(400,"请选择有效的所在校区。");
  if (typeof body.bio!=="string" || body.bio.length>120) fail(400,"个人简介最多 120 个字符。");
  if (typeof body.showCampus!=="boolean") fail(400,"请检查校区可见设置。");
  const row = await db.prepare(`INSERT INTO account_profiles (account_id,display_name,campus,bio,show_campus)
    VALUES (?,?,?,?,?) ON CONFLICT(account_id) DO UPDATE SET
    display_name=excluded.display_name,campus=excluded.campus,bio=excluded.bio,show_campus=excluded.show_campus
    RETURNING ${profileFields}`).bind(user.id,displayName,body.campus,body.bio.trim(),Number(body.showCampus)).first();
  return profileResponse(row);
}
const projection = `p.id,p.kind,p.title,p.description,p.campus,p.amount_cents,p.created_at,p.active,
  p.demo_key,p.demo_photo,p.demo_status,p.demo_schedule,a.is_admin AS from_admin,
  p.closed_at,p.item_name,p.event_place,p.event_time,
  EXISTS(SELECT 1 FROM transactions t WHERE t.post_id=p.id) AS has_trade,
  EXISTS(SELECT 1 FROM post_photos f WHERE f.post_id = p.id) AS has_photo`;
const postRecords = `SELECT ${projection} FROM posts p JOIN accounts a ON a.id=p.author_id`;
async function posts(request, db, mine) {
  if (mine) {
    const user = await requireAccount(request,db);
    const {results} = await db.prepare(`${postRecords} WHERE p.author_id=? ORDER BY p.created_at DESC LIMIT 100`)
      .bind(user.id).all();
    return json({posts:results});
  }
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind") || "";
  const q = trim(url.searchParams.get("q"),60);
  const fullSearch = Boolean(q && url.searchParams.get("catalog")==="1");
  const literal=fullSearch ? "" : q;
  const {results} = await db.prepare(`${postRecords} WHERE p.active=1 AND (?='' OR p.kind=?)
    AND (?='' OR instr(lower(p.title || ' ' || p.description),lower(?))>0)
    ORDER BY p.created_at DESC${fullSearch ? "" : " LIMIT 60"}`)
    .bind(kind,kind,literal,literal).all();
  return json({posts:fullSearch ? searchCatalog(results,q) : results});
}
async function examplePosts(db) {
  const {results} = await db.prepare(`${postRecords} WHERE p.active=1 AND p.demo_key IS NOT NULL ORDER BY p.created_at DESC LIMIT 60`).all();
  return json({posts:results});
}
async function allPosts(request, db) {
  await requireAdmin(request,db);
  const {results} = await db.prepare(`SELECT ${projection},
    (SELECT COUNT(*) FROM post_reports r WHERE r.post_id=p.id) AS report_count
    FROM posts p JOIN accounts a ON a.id=p.author_id ORDER BY p.created_at DESC LIMIT 100`).all();
  return json({posts:results});
}
async function createPost(request, env) {
  const db = env.DB;
  const user = await requireAccount(request,db);
  const body = await readJson(request,410_000);
  const title = trim(body.title,60);
  const description = trim(body.description,1000);
  if (!title || !description) fail(400,"请填写标题和说明。");
  if (!categories.has(body.kind) || !campuses.has(body.campus)) fail(400,"请选择分类和交接校区。");
  const price = body.amount;
  let amount = null;
  if (price != null && ["sell","rent","want"].includes(body.kind)) {
    if (typeof price !== "number" || !Number.isFinite(price) || price < 0 || price > 100000) fail(400,"请填写有效金额。");
    amount = Math.round(price*100);
  }
  let photo = null;
  if (body.photo) {
    if (typeof body.photo !== "string" || body.photo.length>400_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(body.photo)) fail(400,"请重新选择图片。");
    let image;
    try { image = bytes(body.photo); } catch { fail(400,"图片格式不正确。"); }
    if (image.length<20 || image[0]!==255 || image[1]!==216 || image[2]!==255 ||
        image[image.length-2]!==255 || image[image.length-1]!==217) fail(400,"请使用 JPEG 图片。");
    photo = body.photo;
  }
  const now = Date.now();
  await quota(db,"post:"+user.id,Math.floor(now/(60*minute)),12);
  const id = crypto.randomUUID();
  const helpFields=["lost","found","team"].includes(body.kind);
  const itemName=helpFields && body.kind!=="team" ? trim(body.itemName,60) || null : null;
  const place=helpFields ? trim(body.eventPlace,100) || null : null;
  const time=helpFields ? trim(body.eventTime,64) || null : null;
  const statements = [db.prepare(`INSERT INTO posts (id,author_id,kind,title,description,campus,amount_cents,created_at,item_name,event_place,event_time)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`).bind(id,user.id,body.kind,title,description,body.campus,amount,now,itemName,place,time)];
  if (photo) statements.push(db.prepare("INSERT INTO post_photos (post_id,image) VALUES (?,?)").bind(id,photo));
  await db.batch(statements);
  return json({id},201);
}
const displayNameSQL = (accountAlias="a",profileAlias="pr") => `CASE
  WHEN ${profileAlias}.display_name IS NOT NULL AND ${profileAlias}.display_name NOT IN ('','校园用户') THEN ${profileAlias}.display_name
  WHEN ${accountAlias}.is_admin=1 THEN '平台管理员' ELSE '校园用户 ' || upper(substr(${accountAlias}.id,1,6)) END`;
async function readPost(request,db,id) {
  const post = await db.prepare(`SELECT ${projection},p.author_id,${displayNameSQL()} AS author_name
    FROM posts p JOIN accounts a ON a.id=p.author_id LEFT JOIN account_profiles pr ON pr.account_id=a.id
    WHERE (p.id=? OR p.demo_key=?) AND p.active=1`).bind(id,id).first();
  if (!post) fail(404,"该内容暂不可查看。");
  const viewer = await account(request,db);
  const {author_id,...details} = post;
  const is_owner = viewer?.id===author_id;
  let hasOwnTrade=false;
  if (viewer) {
    if (post.has_trade) hasOwnTrade=is_owner || Boolean(await db.prepare("SELECT 1 FROM transactions WHERE post_id=? AND buyer_id=?").bind(post.id,viewer.id).first());
    await db.prepare(`INSERT INTO viewed_posts VALUES (?,?,?) ON CONFLICT(account_id,post_id)
      DO UPDATE SET viewed_at=excluded.viewed_at`).bind(viewer.id,post.id,Date.now()).run();
  }
  const related=post.kind==="lost" ? await db.prepare(`${postRecords} WHERE p.active=1 AND p.kind='found'
    AND ((?='demo-lost' AND p.demo_key='demo-found') OR
      (p.item_name IS NOT NULL AND lower(p.item_name)=lower(?) AND (p.campus=? OR p.campus='可协商' OR ?='可协商')))
    ORDER BY p.created_at DESC LIMIT 1`).bind(post.demo_key,post.item_name,post.campus,post.campus).first() : null;
  return json({post:{...details,is_owner,hasOwnTrade,can_manage:Boolean(is_owner || viewer?.is_admin)},related});
}

async function activePost(db,id) {
  const row = await db.prepare(`SELECT ${projection},p.author_id FROM posts p JOIN accounts a ON a.id=p.author_id
    WHERE (p.id=? OR p.demo_key=?) AND p.active=1`).bind(id,id).first();
  if (!row) fail(404,"该内容暂不可查看。");
  return row;
}
const commentRecords = `SELECT c.id,c.parent_id,c.body,c.created_at,${displayNameSQL()} AS display_name,
  c.author_id=p.author_id AS is_publisher FROM post_comments c JOIN posts p ON p.id=c.post_id
  JOIN accounts a ON a.id=c.author_id LEFT JOIN account_profiles pr ON pr.account_id=a.id`;
async function listComments(db,id) {
  const post = await activePost(db,id);
  const {results} = await db.prepare(`${commentRecords} WHERE c.post_id=? ORDER BY c.created_at,c.id`).bind(post.id).all();
  return json({comments:results});
}
async function createComment(request,db,id) {
  const user = await requireAccount(request,db);
  const {message,parentId=null} = await readJson(request,4096);
  const text = trim(message,500);
  if (!text) fail(400,"请填写 1 到 500 个字符的留言。");
  if (parentId!==null && (typeof parentId!=="string" || !idPattern.test(parentId))) fail(400,"这条留言无法回复。");
  const post = await activePost(db,id);
  const now = Date.now();
  await quota(db,"comment:"+user.id,Math.floor(now/minute),12);
  const saved = await db.prepare(`INSERT INTO post_comments (id,post_id,author_id,parent_id,body,created_at)
    SELECT ?,p.id,?,?,?,? FROM posts p WHERE p.id=? AND p.active=1
    AND (? IS NULL OR EXISTS (SELECT 1 FROM post_comments parent WHERE parent.id=? AND parent.post_id=p.id AND parent.parent_id IS NULL))
    RETURNING id`).bind(crypto.randomUUID(),user.id,parentId,text,now,post.id,parentId,parentId).first();
  if (!saved) fail(400,"要回复的留言或帖子已不可用。");
  const comment = await db.prepare(`${commentRecords} WHERE c.id=?`).bind(saved.id).first();
  return json({comment},201);
}
async function reportPost(request,db,id) {
  const user = await requireAccount(request,db);
  const {reason,details=""} = await readJson(request,4096);
  if (!reportReasons.has(reason)) fail(400,"请选择举报原因。");
  if (typeof details!=="string" || details.length>500) fail(400,"具体说明最多 500 个字符。");
  if (reason==="其他" && !details.trim()) fail(400,"请填写具体说明。");
  const post = await activePost(db,id);
  if (user.id===post.author_id) fail(400,"不能举报自己的帖子。");
  const now = Date.now();
  await quota(db,"report:"+user.id,Math.floor(now/(60*minute)),12);
  await db.prepare(`INSERT INTO post_reports (post_id,reporter_id,reason,details,created_at) VALUES (?,?,?,?,?)
    ON CONFLICT(post_id,reporter_id) DO UPDATE SET reason=excluded.reason,details=excluded.details,created_at=excluded.created_at`)
    .bind(post.id,user.id,reason,details.trim(),now).run();
  return json({ok:true});
}

async function takeOffline(request,db,id) {
  const user = await requireAccount(request,db);
  const row = await db.prepare("UPDATE posts SET active=0 WHERE id=? AND (author_id=? OR ?=1) AND active=1 RETURNING id")
    .bind(id,user.id,user.is_admin).first();
  if (!row) fail(404,"未找到可下架的内容。");
  return json({ok:true});
}
async function api(request, env, route) {
  const db = env.DB;
  const method = request.method;
  if ((method==="POST" || method==="DELETE") &&
    request.headers.get("Origin") !== new URL(request.url).origin) fail(403,"请从网站页面发起操作。");
  const secureAuth=new URL(request.url).protocol==="https:";
  const demoAuth=!secureAuth && env.FLOWU_DEMO_EMAIL==="1" && mailReady(env);
  if (!secureAuth && !demoAuth && method==="POST" && ["/api/auth/request","/api/auth/set-password","/api/auth/login"].includes(route))
    fail(403,"请在 HTTPS 站点登录或注册。");
  if (method==="GET" && route==="/api/state") {
    const user = await account(request,db);
    return json({email:user?.email || null, isAdmin:Boolean(user?.is_admin), secureAuth, demoAuth, mailReady:demoAuth || (secureAuth && mailReady(env)),
      flowuId:user ? "FU-"+user.id.slice(0,8).toUpperCase() : null});
  }
  if (method==="POST" && route==="/api/auth/request") return requestCode(request,env);
  if (method==="POST" && route==="/api/auth/set-password") return setPassword(request,env);
  if (method==="POST" && route==="/api/auth/login") return logIn(request,db);
  if (method==="POST" && route==="/api/auth/logout") {
    const token = sessionToken(request);
    if (token) await db.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await hash(token)).run();
    return json({ok:true},200,{"Set-Cookie":`${sessionName}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`});
  }
  if (route.startsWith("/api/market/")) return marketplace(request,db,route);
  if (route==="/api/profile" && method==="GET") return readProfile(request,db);
  if (route==="/api/profile" && method==="POST") return saveProfile(request,db);
  if (route==="/api/posts" && method==="GET") return posts(request,db,false);
  if (route==="/api/demo-posts" && method==="GET") return examplePosts(db);
  if (route==="/api/posts" && method==="POST") return createPost(request,env);
  if (route==="/api/my-posts" && method==="GET") return posts(request,db,true);
  if (route==="/api/admin/posts" && method==="GET") return allPosts(request,db);
  const moderation=route.match(/^\/api\/admin\/posts\/([0-9a-f-]{36})\/reports$/);
  if (method==="GET" && moderation) {
    await requireAdmin(request,db);
    const {results}=await db.prepare("SELECT reason,details,created_at AS at FROM post_reports WHERE post_id=? ORDER BY created_at DESC")
      .bind(moderation[1]).all();
    return json({reports:results});
  }
  const interaction = route.match(/^\/api\/posts\/([A-Za-z0-9-]{1,48})\/(comments|reports)$/);
  if (interaction?.[2]==="comments" && method==="GET") return listComments(db,interaction[1]);
  if (interaction?.[2]==="comments" && method==="POST") return createComment(request,db,interaction[1]);
  if (interaction?.[2]==="reports" && method==="POST") return reportPost(request,db,interaction[1]);
  const detail = route.match(/^\/api\/posts\/([A-Za-z0-9-]{1,48})$/);
  if (detail && method==="GET") return readPost(request,db,detail[1]);
  if (detail && method==="DELETE") return takeOffline(request,db,detail[1]);
  fail(404,"页面不存在。");
}
export default {
  async fetch(request,env) {
    const route = new URL(request.url).pathname;
    try {
      if (route.startsWith("/api/")) return await api(request,env,route);
      if (request.method!=="GET" && request.method!=="HEAD") fail(405,"请求方式不支持。");
      const asset = Object.hasOwn(assets,route) ? assets[route] : null;
      if (asset) return new Response(request.method==="HEAD" ? null : bytes(asset.base64),
        {headers:{...secureHeaders,"Content-Type":asset.type,"Cache-Control":"no-cache"}});
      const media = route.match(/^\/media\/([0-9a-f-]{36})$/);
      if (media) {
        const row = await env.DB.prepare(`SELECT f.image FROM post_photos f JOIN posts p ON p.id=f.post_id
          WHERE p.id=? AND p.active=1`).bind(media[1]).first();
        if (row) return new Response(request.method==="HEAD" ? null : bytes(row.image),
          {headers:{...secureHeaders,"Content-Type":"image/jpeg","Cache-Control":"no-cache"}});
      }
      fail(404,"页面不存在。");
    } catch(error) {
      if (error instanceof RequestError) return json({error:error.message},error.status);
      console.error("FlowU request failed", request.method, route);
      return json({error:"服务暂时不可用，请稍后再试。"},500);
    }
  },
};
