const finishedStatuses = {
  sell:"已出", gift:"已领取", want:"已购得", rent:"已租出", lend:"已借出", borrow:"已借到",
  lost:"已找回", found:"已认领", team:"招募已结束", help:"已解决",
};
const legacyClosed = new Set(["已售","已满员","已下架",...Object.values(finishedStatuses)]);
const tradeKinds = new Set(["sell","gift","rent","lend"]);
const postClosed = post => !post.active || Boolean(post.closed_at || post.has_trade || legacyClosed.has(post.demo_status));
const titleOf = alias => displayNameSQL(alias+"a",alias+"p");
const projectedPost = (row) => Object.fromEntries(postKeys.map(key=>[key,row[key]]));
const postKeys = ["id","kind","title","description","campus","amount_cents","created_at","active","demo_key","demo_photo",
  "demo_status","demo_schedule","closed_at","has_trade","has_photo","from_admin","item_name","event_place","event_time"];
const personJoins = (alias, id) => `JOIN accounts ${alias}a ON ${alias}a.id=${id} LEFT JOIN account_profiles ${alias}p ON ${alias}p.account_id=${alias}a.id`;
const conversations = `SELECT ${projection}, c.id AS thread_id,c.created_at AS thread_at,
  c.participant_id AS contact_id,p.author_id AS publisher_id,
  ${titleOf("publisher")} AS publisher_name,${titleOf("contact")} AS contact_name,
  m.body AS last_body,m.created_at AS last_at,t.conversation_id AS trade_thread
  FROM conversations c JOIN posts p ON p.id=c.post_id
  JOIN accounts a ON a.id=p.author_id
  ${personJoins("publisher","p.author_id")} ${personJoins("contact","c.participant_id")}
  LEFT JOIN private_messages m ON m.id=(SELECT id FROM private_messages WHERE conversation_id=c.id ORDER BY id DESC LIMIT 1)
  LEFT JOIN transactions t ON t.post_id=p.id`;
const involvedInConversation = "(p.author_id=? OR c.participant_id=?)";
function threadResponse(row,user) {
  const isPublisher = row.publisher_id===user.id;
  return {
    id:row.thread_id, at:row.last_at ?? row.thread_at, last:row.last_body,
    post:projectedPost(row), isPublisher, peer:isPublisher ? row.contact_name : row.publisher_name,
    me:isPublisher ? row.publisher_name : row.contact_name, hasTrade:row.trade_thread===row.thread_id,
  };
}
async function threadRecord(db,user,id) {
  const thread = await db.prepare(`${conversations} WHERE c.id=? AND ${involvedInConversation}`).bind(id,user.id,user.id).first();
  if (!thread) fail(404,"找不到这条会话。");
  return thread;
}
async function findOrCreateThread(db,post,user) {
  if (post.author_id===user.id) fail(400,"请在互动里查看你的会话。");
  const saved=await db.prepare(`INSERT INTO conversations (id,post_id,participant_id,created_at)
    SELECT ?,id,?,? FROM posts WHERE id=? AND active=1
    ON CONFLICT(post_id,participant_id) DO NOTHING RETURNING id`).bind(crypto.randomUUID(),user.id,Date.now(),post.id).first();
  if (saved) return saved.id;
  const row=await db.prepare("SELECT id FROM conversations WHERE post_id=? AND participant_id=?").bind(post.id,user.id).first();
  if (!row) fail(404,"该内容暂不可查看。");
  return row.id;
}
async function listThreads(request,db,user) {
  const post = new URL(request.url).searchParams.get("post");
  const {results}=await db.prepare(`${conversations} WHERE ${involvedInConversation}
    AND (m.id IS NOT NULL OR c.participant_id=?)
    AND (? IS NULL OR p.id=?)
    ORDER BY COALESCE(m.created_at,c.created_at) DESC, m.id DESC,c.id DESC LIMIT 100`)
    .bind(user.id,user.id,user.id,post,post).all();
  return json({threads:results.map(row=>threadResponse(row,user))});
}
async function readThread(db,user,id) {
  const row=await threadRecord(db,user,id);
  const {results}=await db.prepare(`SELECT id,body,sender_id,created_at AS at FROM private_messages
    WHERE conversation_id=? ORDER BY id DESC LIMIT 150`).bind(id).all();
  return json({thread:threadResponse(row,user),messages:results.reverse().map(({id,body,sender_id,at})=>({
    id,body,at,system:sender_id===null,self:sender_id===user.id,
  }))});
}
async function sendMessage(request,db,user,id) {
  await threadRecord(db,user,id);
  const text=trim((await readJson(request,4096)).body,500);
  if (!text) fail(400,"请填写 1 到 500 个字符的消息。");
  const now=Date.now();
  await quota(db,"private:"+user.id,Math.floor(now/minute),35);
  await db.prepare("INSERT INTO private_messages (conversation_id,sender_id,body,created_at) VALUES (?,?,?,?)")
    .bind(id,user.id,text,now).run();
  return json({ok:true},201);
}
async function changePost(request,db,user,id,action) {
  const post=await activePost(db,id);
  if (action==="chat") return json({id:await findOrCreateThread(db,post,user)});
  if (action==="favorite") {
    const {selected}=await readJson(request);
    if (typeof selected!=="boolean") fail(400,"收藏状态无效。");
    if (selected) await db.prepare("INSERT OR IGNORE INTO saved_posts VALUES (?,?,?)").bind(user.id,post.id,Date.now()).run();
    else await db.prepare("DELETE FROM saved_posts WHERE account_id=? AND post_id=?").bind(user.id,post.id).run();
    return json({selected,id:post.id});
  }
  if (postClosed(post)) fail(409,"这条信息已结束。");
  const now=Date.now();
  if (action==="close") {
    if (post.author_id!==user.id) fail(403,"只有发布者可以更新此状态。");
    const closed=await db.prepare(`UPDATE posts SET closed_at=? WHERE id=? AND author_id=? AND active=1 AND closed_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM transactions WHERE post_id=posts.id) RETURNING id`).bind(now,post.id,user.id).first();
    if (!closed) fail(409,"这条信息已结束。");
    return json({status:finishedStatuses[post.kind] || finishedStatuses.help});
  }
  if (!tradeKinds.has(post.kind) || post.author_id===user.id) fail(403,"当前账号无法发起这笔交易。");
  const thread=await findOrCreateThread(db,post,user);
  const saved=await db.prepare(`INSERT INTO transactions (post_id,conversation_id,buyer_id,amount_cents,created_at)
    SELECT p.id,?,?,CASE WHEN p.kind IN ('gift','lend') THEN 0 ELSE p.amount_cents END,? FROM posts p
    WHERE p.id=? AND p.active=1 AND p.closed_at IS NULL AND p.author_id<>?
    ON CONFLICT(post_id) DO NOTHING RETURNING post_id`).bind(thread,user.id,now,post.id,user.id).first();
  if (!saved) fail(409,"这条信息已结束。");
  return json({status:finishedStatuses[post.kind]},201);
}
const transactionRecords=`SELECT ${projection},t.conversation_id,t.buyer_id,p.author_id,
  t.amount_cents AS agreed_amount,t.created_at AS bought_at,t.completed_at,
  r.stars,r.body AS review_body,r.created_at AS reviewed_at,
  ${titleOf("publisher")} AS publisher_name,${titleOf("buyer")} AS buyer_name
  FROM transactions t JOIN posts p ON p.id=t.post_id JOIN accounts a ON a.id=p.author_id
  ${personJoins("publisher","p.author_id")} ${personJoins("buyer","t.buyer_id")}
  LEFT JOIN trade_reviews r ON r.post_id=t.post_id`;
const involvedInTrade="(p.author_id=? OR t.buyer_id=?)";
function tradeResponse(row,user) {
  return {
    postId:row.id, post:projectedPost(row), threadId:row.conversation_id,
    buyer:row.buyer_id===user.id, amount:row.agreed_amount, at:row.bought_at, complete:Boolean(row.completed_at),
    review:row.reviewed_at==null ? null : {stars:row.stars,body:row.review_body,at:row.reviewed_at,
      from:row.buyer_name,to:row.publisher_name},
  };
}
async function tradeRows(db,user) {
  const {results}=await db.prepare(`${transactionRecords} WHERE ${involvedInTrade} ORDER BY t.created_at DESC,t.post_id DESC LIMIT 100`)
    .bind(user.id,user.id).all();
  return results.map(row=>tradeResponse(row,user));
}
async function transactionAction(request,db,user,id,action) {
  const row=await db.prepare(`${transactionRecords} WHERE t.post_id=? AND ${involvedInTrade}`).bind(id,user.id,user.id).first();
  if (!row) fail(404,"没有找到可以查看的交易。");
  if (action==="read") {
    const {results}=await db.prepare(`SELECT meeting_time AS time,meeting_place AS place,note,created_at AS at FROM trade_plans
      WHERE post_id=? ORDER BY id`).bind(id).all();
    return json({trade:{...tradeResponse(row,user),plans:results}});
  }
  if (action==="review") {
    if (row.buyer_id!==user.id) fail(403,"只有买家或领取、借用方可以评价。");
    const {stars,body}=await readJson(request,4096);
    const content=trim(body,300);
    if (!Number.isInteger(stars) || stars<1 || stars>5 || !content) fail(400,"请选择星级并填写评价。");
    const result=await db.prepare("INSERT INTO trade_reviews VALUES (?,?,?,?) ON CONFLICT(post_id) DO NOTHING RETURNING post_id")
      .bind(id,stars,content,Date.now()).first();
    if (!result) fail(409,"这笔交易已评价。");
    return json({ok:true},201);
  }
  if (row.author_id!==user.id) fail(403,"只有发布者可以操作。");
  if (action==="complete") {
    await db.prepare("UPDATE transactions SET completed_at=? WHERE post_id=? AND completed_at IS NULL").bind(Date.now(),id).run();
    return json({ok:true});
  }
  const body=await readJson(request,4096);
  const time=trim(body.time,64),place=trim(body.place,100),note=trim(body.note,300);
  if (!time || !place || (body.note && !note)) fail(400,"请填写有效的交接时间、地点和备注。");
  await db.prepare(`INSERT INTO trade_plans (post_id,meeting_time,meeting_place,note,created_at)
    SELECT ?,?,?,?,? WHERE NOT EXISTS (
      SELECT 1 FROM trade_plans WHERE id=(SELECT MAX(id) FROM trade_plans WHERE post_id=?)
      AND meeting_time=? AND meeting_place=? AND note=?)`)
    .bind(id,time,place,note,Date.now(),id,time,place,note).run();
  return json({ok:true});
}
async function userPreferences(db,user) {
  const row=await db.prepare("SELECT chat,trade,system FROM notification_preferences WHERE account_id=?").bind(user.id).first();
  return row ? {chat:Boolean(row.chat),trade:Boolean(row.trade),system:Boolean(row.system)} : {chat:true,trade:true,system:true};
}
async function settings(request,db,user) {
  if (request.method==="GET") return json({settings:await userPreferences(db,user)});
  const {chat,trade,system}=await readJson(request);
  if ([chat,trade,system].some(value=>typeof value!=="boolean")) fail(400,"通知设置无效。");
  await db.prepare(`INSERT INTO notification_preferences VALUES (?,?,?,?)
    ON CONFLICT(account_id) DO UPDATE SET chat=excluded.chat,trade=excluded.trade,system=excluded.system`)
    .bind(user.id,Number(chat),Number(trade),Number(system)).run();
  return json({ok:true});
}
async function userReports(db,user) {
  const {results}=await db.prepare(`SELECT r.reason,r.details,r.created_at AS at,p.title
    FROM post_reports r JOIN posts p ON p.id=r.post_id WHERE r.reporter_id=? ORDER BY r.created_at DESC LIMIT 50`).bind(user.id).all();
  return results;
}
async function listActivity(db,user) {
  const preferences=await userPreferences(db,user);
  const reports=preferences.system ? await userReports(db,user) : [];
  const {results:messages}=preferences.chat ? await db.prepare(`SELECT c.id,p.title,m.body,m.created_at AS at
    FROM conversations c JOIN posts p ON p.id=c.post_id JOIN private_messages m ON m.id=(
      SELECT id FROM private_messages WHERE conversation_id=c.id AND sender_id<>? ORDER BY id DESC LIMIT 1
    ) WHERE ${involvedInConversation} ORDER BY m.created_at DESC LIMIT 50`).bind(user.id,user.id,user.id).all() : {results:[]};
  const clue=preferences.system ? await db.prepare(`${postRecords} WHERE p.active=1 AND p.demo_key='demo-found'
    AND EXISTS(SELECT 1 FROM posts WHERE active=1 AND demo_key='demo-lost')`).first() : null;
  return json({reports,messages,clue,trades:preferences.trade ? await tradeRows(db,user) : []});
}
async function collection(request,db,user,name) {
  if (request.method==="POST") {
    const {keys}=await readJson(request,10_000);
    if (!Array.isArray(keys) || keys.length>100 || keys.some(key=>typeof key!=="string" || !/^[A-Za-z0-9-]{1,48}$/.test(key))) fail(400,"无法导入收藏。");
    const now=Date.now();
    if (keys.length) await db.batch(keys.map(key=>db.prepare(`INSERT OR IGNORE INTO saved_posts
      SELECT ?,id,? FROM posts WHERE (id=? OR demo_key=?) AND active=1`).bind(user.id,now,key,key)));
  }
  const sql=name==="favorites" ? "JOIN saved_posts s ON s.post_id=p.id WHERE s.account_id=? AND p.active=1 ORDER BY s.created_at DESC"
    : "JOIN viewed_posts s ON s.post_id=p.id WHERE s.account_id=? AND p.active=1 ORDER BY s.viewed_at DESC LIMIT 100";
  const {results}=await db.prepare(`${postRecords} ${sql}`).bind(user.id).all();
  return json({posts:results});
}
async function marketplace(request,db,route) {
  const path=route.slice("/api/market/".length);
  const method=request.method;
  const user=await requireAccount(request,db);
  if (path==="chats" && method==="GET") return listThreads(request,db,user);
  if (path==="trades" && method==="GET") return json({trades:await tradeRows(db,user)});
  if (path==="reports" && method==="GET") return json({reports:await userReports(db,user)});
  if (path==="notifications" && method==="GET") return listActivity(db,user);
  if (path==="settings" && ["GET","POST"].includes(method)) return settings(request,db,user);
  if ((path==="favorites" && ["GET","POST"].includes(method)) || (path==="history" && method==="GET")) return collection(request,db,user,path);
  const chat=path.match(/^chats\/([0-9a-f-]{36})$/);
  if (chat && method==="GET") return readThread(db,user,chat[1]);
  if (chat && method==="POST") return sendMessage(request,db,user,chat[1]);
  const trade=path.match(/^trades\/([0-9a-f-]{36})(?:\/(plan|review|complete))?$/);
  if (trade && method==="GET" && !trade[2]) return transactionAction(request,db,user,trade[1],"read");
  if (trade?.[2] && method==="POST") return transactionAction(request,db,user,trade[1],trade[2]);
  const post=path.match(/^posts\/([A-Za-z0-9-]{1,48})\/(chat|close|take|favorite)$/);
  if (post && method==="POST") return changePost(request,db,user,post[1],post[2]);
  fail(404,"页面不存在。");
}
