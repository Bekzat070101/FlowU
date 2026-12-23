const chatLink=id=>escape(link("chat",{id}));
const tradeLink=(page,t)=>escape(link(page,{id:t.postId}));
const dateText=value=>campusDateTime.format(new Date(value));
const yuan=value=>value==null?"待协商":"¥"+(value/100).toLocaleString("zh-CN",{maximumFractionDigits:2});
const planOf=t=>t.plans.at(-1);
const tradeStatus=t=>t.complete?"已完成":"待交接";
const amountLabel=post=>post.kind==="rent"?"日租金":post.kind==="sell"?"成交价":"费用";
function tradeRole(t) {
  switch(t.post.kind) {
    case "gift": return t.buyer?"我领取的":"我送出的";
    case "rent": return t.buyer?"我租用的":"我出租的";
    case "lend": return t.buyer?"我借到的":"我出借的";
    default: return t.buyer?"我买到的":"我卖出的";
  }
}
function tradeAmount(t) {
  return ["gift","lend"].includes(t.post.kind) ? "免费" : yuan(t.amount)+(t.post.kind==="rent"?" / 天":"");
}
const inboxCrumb=(...nodes)=>'<nav class="breadcrumb" aria-label="当前位置"><a href="#interaction">互动</a>'+nodes.map(([text,url])=>'<span aria-hidden="true">›</span>'+(url?'<a href="'+url+'">'+text+'</a>':'<span aria-current="page">'+text+'</span>')).join("")+'</nav>';
const linkPanel=(title,hint,url,symbol)=>`<a class="panel hub-link" href="${url}"><span class="task-icon">${icon(symbol)}</span><span><strong>${title}</strong><small>${hint}</small></span><span class="hub-chevron" aria-hidden="true">›</span></a>`;
function thumb(post,cls="inbox-thumb") {
  const photo=post.active && photoPath(post);
  return photo ? `<img class="${cls}" src="${escape(photo)}" alt="">` : `<span class="${cls} inbox-placeholder">${icon("box",true)}</span>`;
}
async function loadMarket(path,header,show,onSuccess) {
  const here=location.hash;
  if (!requireLogin(here)) return;
  const version=renderVersion;
  main.innerHTML=header+'<p class="load" role="status">正在加载…</p>';
  try {
    const result=await api(path);
    if (version!==renderVersion) return;
    main.innerHTML=header+show(result);
    onSuccess?.(result,version);
  } catch(error) {
    if (version!==renderVersion) return;
    if (error.status===401) {
      clearSignIn();
      requireLogin(here);
    } else main.innerHTML=header+status(error.message,'<button class="soft" type="button" data-action="retry-market">重试</button>');
  }
}
function threadRow(t) {
  return `<a class="inbox-row" href="${chatLink(t.id)}">${profileAvatar(t.peer)}<div class="inbox-text">
    <strong>${escape(t.peer)}</strong><span>${escape(t.post.title)}</span><p>${escape(t.last || "查看会话")}</p></div>
    <time class="meta">${dateText(t.at)}</time>${thumb(t.post)}</a>`;
}
function interaction() {
  const header=heading("互动","交易沟通与系统消息集中查看。")+
    '<div class="interaction-links">'+linkPanel("交易沟通","查看站内问询和交易对话","#inbox","chat")+linkPanel("系统消息","查看匹配提醒、交易进度与系统通知","#notifications","box")+linkPanel("通知设置","管理平台提醒与通知偏好","#notice-settings","target")+'</div>';
  const latest=thread=>'<section class="panel hub-recent"><div class="hub-title"><h2>最新互动</h2><a class="account-text-link" href="#inbox">查看全部会话</a></div>'+
    (thread?threadRow(thread):status("暂无互动"))+'</section>';
  if (!session.email) {
    main.innerHTML=header+status("登录后查看你的互动",`<a class="soft" href="${escape(link("login",{next:"#interaction"}))}">邮箱登录</a>`);
    return;
  }
  return loadMarket("market/chats",header,({threads})=>latest(threads[0]));
}
function inbox(params) {
  const post=params.get("post");
  const filter=post && validId(post);
  const header=inboxCrumb(["交易沟通"])+heading("交易沟通","按最近一条消息的时间排序。")+
    (filter?'<p class="inbox-filter"><a class="soft" href="#inbox">本帖会话 · 查看全部</a></p>':"");
  return loadMarket("market/chats"+(filter?"?"+new URLSearchParams({post}):""),header,({threads})=>
    threads.length?'<section class="panel inbox-list" aria-label="私信会话">'+threads.map(threadRow).join("")+'</section>':
      status("暂无会话",'<a class="soft" href="#browse?kind=idle">逛逛闲置</a>'));
}
function notifications() {
  const header=inboxCrumb(["系统消息"])+heading("系统消息")+
    '<div class="interaction-links">'+linkPanel("通知设置","调整消息提醒偏好","#notice-settings","target")+'</div>';
  return loadMarket("market/notifications",header,({trades,reports,messages,clue})=>{
    const records=[
      ...trades.map(t=>({at:t.at,href:tradeLink("trade",t),title:t.post.title,text:tradeStatus(t)})),
      ...reports.map(r=>({at:r.at,href:"#reports",title:"举报已收到",text:r.title+" · "+r.reason})),
      ...messages.map(m=>({at:m.at,href:chatLink(m.id),title:"收到站内消息",text:m.title+" · "+m.body})),
    ].sort((a,b)=>b.at-a.at);
    const rows=records.map(r=>`<a class="record-line" href="${r.href}"><strong>${escape(r.title)}</strong><span>${escape(r.text)} · ${dateText(r.at)}</span></a>`).join("");
    const match=clue?`<a class="record-line" href="${detailLink(clue,"#interaction")}"><strong>发现一条招领线索</strong><span>${escape(clue.title)}</span></a>`:"";
    return `<section class="panel record-list">${rows+match||'<p class="meta">暂无系统消息。</p>'}</section>`;
  });
}
function noticeSettings() {
  const header=inboxCrumb(["系统消息","#notifications"],["通知设置"])+heading("通知设置","选择希望收到的站内提醒。");
  return loadMarket("market/settings",header,({settings})=>`<section class="panel receipt-form"><form class="form" data-form="notice-settings">
    ${[["chat","新消息提醒"],["trade","交易进度提醒"],["system","系统通知"]].map(([id,label])=>
      `<label class="profile-setting"><input type="checkbox" name="${id}"${settings[id]?" checked":""}>${label}</label>`).join("")}
    <div class="row"><a class="soft" href="#notifications">返回系统消息</a><button class="primary" type="submit">保存设置</button></div></form></section>`);
}
function chatMessages(t,messages) {
  return messages.map(m=>m.system ? `<p class="chat-event">${escape(m.body)} <time>${dateText(m.at)}</time></p>` :
    `<div class="chat-line${m.self?" mine-message":""}">${profileAvatar(m.self?t.me:t.peer)}
      <div><time>${dateText(m.at)}</time><div class="bubble">${escape(m.body)}</div></div></div>`).join("")
    || '<p class="meta chat-event">给对方发送第一条消息。</p>';
}
function chatTradeLinks(t) {
  const {take}=postFlow(t.post);
  if (!take) return "";
  const order={postId:t.post.id};
  if (t.hasTrade) return `<div class="chat-product-links"><a href="${tradeLink("arrangement",order)}">${icon("pin",true)}交易安排<span aria-hidden="true">›</span></a>
    <a href="${tradeLink("trade",order)}">${icon("box",true)}查看这笔交易<span aria-hidden="true">›</span></a></div>`;
  return `<div class="chat-product-links"><p class="meta chat-pending">${isClosed(t.post)?"此会话暂无交易记录。":"完成「"+take+"」后，可以查看交易安排和交易详情。"}</p></div>`;
}
function chat(params) {
  const id=params.get("id");
  if (!validId(id||"")) return go("#inbox");
  return loadMarket("market/chats/"+id,"",({thread:t,messages})=>{
    const post=t.post,flow=postFlow(post),title=flow.chat || "交易沟通";
    const price=post.kind==="rent"?"日租金 "+yuan(post.amount_cents):post.kind==="sell"?"商品标价 "+yuan(post.amount_cents):
      ["gift","lend"].includes(post.kind)?"免费":"";
    const draft=params.has("draft") && flow.draft ? flow.draft : "";
    return inboxCrumb([flow.take?"交易沟通":"会话列表","#inbox"],[title])+heading(title)+`<div class="chat-grid">
      <section class="panel chat-panel"><header class="chat-peer">${profileAvatar(t.peer)}<div><h2>${escape(t.peer)}</h2>
      <p class="meta">${t.isPublisher?(flow.party||"联系同学"):"发布者"} · 站内会话</p></div></header>
      <div class="chat-messages" id="chat-messages" aria-live="polite">${chatMessages(t,messages)}</div>
      <form class="chat-composer" data-form="message" data-id="${id}"><label class="visually-hidden" for="chat-input">输入消息</label>
      <input id="chat-input" name="body" placeholder="输入消息…" required maxlength="500" value="${escape(draft)}"><button class="primary" type="submit">发送</button></form></section>
      <aside class="panel chat-product">${flow.take?"":'<p class="meta context-caption">关联帖子</p>'}
      <a href="${detailLink(post,"#interaction")}">${photoPath(post)&&post.active?thumb(post,"chat-cover"):""}<h2>${escape(post.title)}</h2>
      ${flow.take?"":'<span class="account-text-link">查看原帖</span>'}</a>${price?`<p class="meta">${price}</p>`:""}<div id="chat-trade-links">${chatTradeLinks(t)}</div></aside></div>`;
  },(result,version)=>{
    const list=document.getElementById("chat-messages");
    list.scrollTop=list.scrollHeight;
    queueChatRefresh(id,version,result.messages.at(-1)?.id ?? 0,result.thread.hasTrade,isClosed(result.thread.post));
  });
}
function queueChatRefresh(id,version,lastId,hasTrade,closed) {
  refreshChatTimer=setTimeout(async()=>{
    try {
      const {thread,messages}=await api("market/chats/"+id);
      if (version!==renderVersion) return;
      const nextId=messages.at(-1)?.id ?? 0;
      if (nextId!==lastId) {
        const list=document.getElementById("chat-messages");
        const bottom=list.scrollHeight-list.scrollTop-list.clientHeight<64;
        const priorScroll=list.scrollTop;
        list.innerHTML=chatMessages(thread,messages);
        list.scrollTop=bottom?list.scrollHeight:priorScroll;
        lastId=nextId;
      }
      const nextClosed=isClosed(thread.post);
      if (thread.hasTrade!==hasTrade || nextClosed!==closed) {
        document.getElementById("chat-trade-links").innerHTML=chatTradeLinks(thread);
        hasTrade=thread.hasTrade;
        closed=nextClosed;
      }
    } catch(error) {
      if (error.status===401 && version===renderVersion) {
        clearSignIn();
        requireLogin(location.hash);
        return;
      }
    }
    if (version===renderVersion) queueChatRefresh(id,version,lastId,hasTrade,closed);
  },2500);
}
function tradePage(params,header,show) {
  const id=params.get("id");
  if (!validId(id||"")) return go("#trades");
  return loadMarket("market/trades/"+id,header,({trade})=>show(trade));
}
function arrangement(params) {
  const header=inboxCrumb(["交易沟通","#inbox"],["交易安排"])+heading("交易安排","查看交接地点、时间和变更记录。");
  return tradePage(params,header,t=>{
    const plan=planOf(t),previous=t.plans.slice(0,-1).reverse();
    const summary=plan?`<div class="plan-highlight"><span class="tag">当前安排</span><h2>${escape(plan.time)} · ${escape(plan.place)}</h2>
      ${plan.note?`<p>${escape(plan.note)}</p>`:""}</div>`:`<p class="notice">${t.buyer?"等待发布者填写交接安排。":"请填写交接时间和地点。"}</p>`;
    const edit=t.buyer?"":`<form class="form receipt-form" data-form="plan" data-id="${t.postId}"><div class="form-pair">
      <label class="field">交接时间<input name="time" required maxlength="64" value="${escape(plan?.time)}" placeholder="例如 周六 14:30"></label>
      <label class="field">交接地点<input name="place" required maxlength="100" value="${escape(plan?.place)}" placeholder="例如 图书馆南门"></label></div>
      <label class="field">交接备注<textarea name="note" maxlength="300">${escape(plan?.note)}</textarea></label><button class="primary" type="submit">保存交易安排</button></form>`;
    const history=previous.length?`<details class="plan-history"${params.has("history")?" open":""}><summary>变更记录（${previous.length}）</summary>
      ${previous.map(p=>`<p>${escape(p.time)} · ${escape(p.place)}${p.note?" · "+escape(p.note):""}</p>`).join("")}</details>`:"";
    return `<div class="two-col"><section class="panel"><h2>${escape(t.post.title)}</h2>${summary}${edit}${history}</section>
      <aside class="panel aside form"><h2>后续操作</h2><a class="soft" href="${chatLink(t.threadId)}">返回交易沟通</a>
      <a class="soft" href="${tradeLink("trade",t)}">查看交易详情</a></aside></div>`;
  });
}
function recordCard(post,detail,action,url) {
  return `<article class="record-card">${thumb(post,"record-thumb")}<div class="record-text">${detail}<h2>${escape(post.title)}</h2>
    <p class="meta">${escape(post.campus)}</p></div>${url?`<a class="soft" href="${url}">${action}</a>`:""}</article>`;
}
function filterLinks(page,current,options) {
  return '<nav class="record-filters" aria-label="状态筛选">'+options.map(([id,label])=>`<a class="soft"${id===current?' aria-current="page"':""}
    href="${escape(link(page,{status:id}))}">${label}</a>`).join("")+'</nav>';
}
function myPosts(params) {
  const filter=params.get("status") || "";
  const header=personalCrumbs("我的发布")+heading("我的发布","查看你发布过的闲置、求购、租借与互助信息。")+
    filterLinks("mine",filter,[["","全部"],["open","进行中"],["closed","已结束"]])+'<div class="publish-link"><a class="primary" href="#publish">发布内容</a></div>';
  return loadMarket("my-posts",header,({posts})=>{
    const matches=posts.filter(post=>!filter || (filter==="closed"?isClosed(post):!isClosed(post)));
    return `<div class="record-list">${matches.map(post=>recordCard(post,catalogStatus(post)+" "+amount(post),"查看内容",post.active?detailLink(post,"#mine"):"")).join("")
      || status(posts.length?"没有符合此状态的发布":"暂无发布内容")}</div>`;
  });
}
function savedContents(page,title) {
  return loadMarket("market/"+page,personalCrumbs(title)+heading(title),({posts})=>
    `<div class="record-list">${posts.map(post=>recordCard(post,tag(post.kind),"查看内容",detailLink(post,"#"+page))).join("")
      || status("暂无"+title.replace("我的",""))}</div>`);
}
function myTrades(params) {
  const filter=params.get("status") || "";
  const header=personalCrumbs("我的交易")+heading("我的交易")+filterLinks("trades",filter,[["","全部"],["open","进行中"],["completed","已完成"]]);
  return loadMarket("market/trades",header,({trades})=>{
    const matches=trades.filter(t=>!filter || (filter==="completed"?t.complete:!t.complete));
    return `<div class="record-list">${matches.map(t=>recordCard(t.post,`<span class="tag">${tradeStatus(t)}</span> <span class="meta">${tradeRole(t)} · ${amountLabel(t.post)} ${tradeAmount(t)}</span>`,
      "查看交易",tradeLink("trade",t))).join("") || status("暂无交易",'<a class="soft" href="#browse?kind=idle">逛闲置</a>')}</div>`;
  });
}
function tradeDetails(params) {
  return tradePage(params,personalCrumbs("交易详情")+heading("交易详情"),t=>{
    const post=t.post,plan=planOf(t);
    const next=t.buyer?`<p class="meta">记录沟通、到场和实物情况。</p><a class="primary" href="${tradeLink("review",t)}">${t.review?"查看交易评价":"写交易评价"}</a>`:
      !t.complete?`<button class="primary" type="button" data-action="complete-trade" data-id="${t.postId}">确认交接完成</button>`:"";
    return `<div class="two-col"><section class="panel"><div class="receipt-summary">${thumb(post,"record-thumb")}<div><span class="tag">${tradeStatus(t)}</span>
      <h2>${escape(post.title)}</h2><p class="meta">校园面交 · ${tradeRole(t)}</p></div><strong class="money">${tradeAmount(t)}</strong></div>
      <dl class="receipt-facts">${post.kind==="sell"?`<dt>商品标价</dt><dd>${yuan(post.amount_cents)}</dd>`:""}
      <dt>${amountLabel(post)}</dt><dd>${tradeAmount(t)}</dd><dt>交接地点</dt><dd>${escape(plan?.place||"等待发布者填写")}</dd>
      <dt>交接时间</dt><dd>${escape(plan?.time||"等待发布者填写")}</dd><dt>记录时间</dt><dd>${dateText(t.at)}</dd></dl></section>
      <aside class="panel aside form"><h2>${t.buyer?"评价这次交易":"后续操作"}</h2>${next}<a class="soft" href="${chatLink(t.threadId)}">查看与对方的聊天</a>
      <a class="soft" href="${tradeLink("arrangement",t)}${plan?"&amp;history=1":""}">查看交易安排</a><a class="account-text-link" href="#trades">返回我的交易</a></aside></div>`;
  });
}
function reviewCard(t) {
  const review=t.review;
  return `<article class="review-card"><strong>${escape(t.post.title)}</strong><p class="meta">${escape(review.from)} → ${escape(review.to)} · ${dateText(review.at)}</p>
    <p><span class="rating-text">${review.stars} 星</span> · ${escape(review.body)}</p></article>`;
}
function reviews() {
  return loadMarket("market/trades",personalCrumbs("交易评价")+heading("交易评价"),({trades})=>{
    const pending=trades.filter(t=>t.buyer&&!t.review).map(t=>`<a class="record-line" href="${tradeLink("review",t)}"><strong>${escape(t.post.title)}</strong><span>写交易评价</span></a>`);
    const done=trades.filter(t=>t.review).sort((a,b)=>b.review.at-a.review.at).map(reviewCard);
    return `<section class="panel record-list">${[...pending,...done].join("") || '<p class="meta">暂无交易评价。</p>'}</section>`;
  });
}
function reviewPage(params) {
  return tradePage(params,personalCrumbs("交易评价")+heading("交易评价"),t=>{
    const form=t.buyer&&!t.review?`<form class="form receipt-form" data-form="review" data-id="${t.postId}">
      <fieldset class="rating-options"><legend>评分</legend>${[1,2,3,4,5].map(n=>`<label class="soft"><input name="stars" value="${n}" type="radio" required>${n} 星</label>`).join("")}</fieldset>
      <label class="field">评价内容<textarea name="body" placeholder="描述沟通、到场和商品情况" required maxlength="300"></textarea></label>
      <button class="primary" type="submit">提交评价</button></form>`:"";
    return `<div class="two-col"><section class="panel"><h2>${escape(t.post.title)}</h2>${form}<a class="soft receipt-back" href="${tradeLink("trade",t)}">返回交易详情</a></section>
      <aside class="panel aside"><h2>与本次交易关联的评价</h2>${t.review?reviewCard(t):'<p class="meta">暂无评价。</p>'}</aside></div>`;
  });
}
function postButton(action,label,post,primary=false,symbol="") {
  return `<button class="${primary?"primary":"soft"}" type="button" data-action="${action}" data-id="${escape(post.id)}">${symbol?icon(symbol,true):""}${label}</button>`;
}
function postActions(post) {
  const flow=postFlow(post),closed=isClosed(post);
  const operation=post.is_owner && !closed ? postButton("close-item",flow.owner,post,true) :
    !post.is_owner && !closed && flow.take ? postButton("take",flow.take,post,true) :
    post.hasOwnTrade ? `<a class="primary" href="${tradeLink("trade",{postId:post.id})}">查看交易详情</a>` : "";
  const contact=post.is_owner ?
    `<a class="soft" href="${escape(link("inbox",{post:post.id}))}">${icon("chat",true)}查看相关消息</a>` :
    postButton(!closed&&flow.contact?"contact-draft":"contact",!closed&&flow.contact?flow.contact:"发送消息",post,!operation,"chat");
  return operation+contact;
}
function manageListing(post,params) {
  return post.can_manage && ["#admin","#mine"].includes(params.get("from")) ? postButton("offline","下架",post) : "";
}
function listingInformation(post,params) {
  const item=["sell","gift"].includes(post.kind),selected=isFavorite(post);
  const price=post.kind==="gift"?'<span class="money">免费送</span>':amount(post,false);
  const priceLabel=post.kind==="want"?"预算上限":post.kind==="rent"?"日租金":"";
  const role=post.from_admin?"平台管理员":"校园用户";
  const name=post.author_name || role;
  const subtitle=name===role?"发布者":role+" · 发布者";
  return `<article class="panel listing-information">
    <div class="listing-tags"><span class="tag">${escape(item&&post.demo_key?demoCategory(post):demoKinds[post.kind]||kindName(post.kind))}</span>${catalogStatus(post)}</div>
    <h1>${escape(post.title)}</h1>${price?`<div class="listing-price">${price}${priceLabel?`<span class="meta">${priceLabel}</span>`:""}</div>`:""}
    <p class="listing-description">${escape(post.description)}</p>${listingFacts(post)}
    <div class="listing-publisher">${profileAvatar(name)}<span><strong>${escape(name)}</strong><small>${subtitle}</small></span></div>
    <div class="listing-actions">${postActions(post)}
      <button class="soft" type="button" data-action="favorite" data-id="${escape(post.id)}" data-key="${escape(post.demo_key)}"
        aria-pressed="${selected}">${icon("heart",true)}<span data-favorite-label>${selected?"已收藏":"收藏"}</span></button>
      <button class="soft" type="button" data-action="share-listing" data-id="${escape(post.demo_key || post.id)}">${icon("share",true)}分享</button>
      ${post.is_owner?'<a class="soft" href="#mine">我的发布</a>':`<button class="listing-text-action" type="button" data-action="show-listing-report">${icon("flag",true)}${item?"举报此商品":"举报内容"}</button>`}
      ${manageListing(post,params)}
    </div>${listingReportForm(post,session.email && params.get("report")==="1")}</article>`;
}
function lostDetails(post,params,trail,matched) {
  const helpLink="#browse?kind=help";
  const example=post.demo_key==="demo-lost";
  const facts=[
    ["遗失物品",post.item_name || (example?"灰色水杯":"")],
    ["相关地点",post.event_place || (example?"体育馆附近":post.demo_schedule)],
    ["遗失时间",post.event_time || (example?"周四晚":"")],
    ["所在校区",post.campus],["内容类型","失物招领"],
  ];
  const image=photoPath(post);
  main.innerHTML=`<nav class="breadcrumb" aria-label="当前位置">${trail}<span aria-hidden="true">›</span><span aria-current="page">寻物详情</span></nav>
    ${heading("寻物详情","查看遗失信息与相关招领线索。")}
    <div class="two-col lost-layout">
      <article class="panel lost-main"><div class="listing-tags"><span class="tag">寻物帖</span>${catalogStatus(post)}</div><h2>${escape(post.title)}</h2><p>${escape(post.description)}</p>
        ${image?`<img class="lost-photo" src="${escape(image)}" alt="${escape(post.title)}">`:""}
        <dl class="lost-facts">${facts.filter(([,value])=>value).map(([name,value])=>`<div><dt>${name}</dt><dd>${escape(value)}</dd></div>`).join("")}</dl>
        <div class="listing-actions">${postActions(post)}
          ${post.is_owner?"":'<button class="soft" type="button" data-action="show-listing-report">举报内容</button>'}
          <a class="soft" href="${helpLink}">返回校园互助</a>${manageListing(post,params)}
        </div>${listingReportForm(post,session.email && params.get("report")==="1")}
      </article>
      <aside class="listing-sidebar related-clue" aria-label="相关信息">
        ${matched?`<section class="panel"><span class="tag">失物招领</span><h2>${escape(matched.title)}</h2>
          <p>${escape(matched.demo_schedule || matched.event_place || matched.description)}</p><a class="soft" href="${detailLink(matched,helpLink)}">查看招领线索</a></section>
          <section class="panel"><h2>候选匹配</h2><p>请在站内消息中核对物品的外观和特征，再确认认领。</p><a class="soft" href="#notifications">查看系统消息</a></section>`:
          '<section class="panel"><h2>相关招领线索</h2><p>暂无线索。可以到校园互助里浏览招领帖。</p><a class="soft" href="#browse?kind=help&amp;type=lostfound">查看失物招领</a></section>'}
        <details class="panel listing-rules"><summary>发布规范</summary><p>如实描述遗失经过，认领时通过站内消息核对物品特征。</p></details>
      </aside>
    </div>${params.get("from")==="#admin"&&session.isAdmin?'<section id="moderation-reports"></section>':""}`;
  if (params.get("from")==="#admin" && session.isAdmin) loadReportsForAdmin(post.id,renderVersion);
  if (params.get("report")==="1") document.querySelector("#listing-report select")?.focus();
}
function reportRows(reports,moderation=false) {
  return reports.map(r=>`<article class="review-card"><strong>${escape(moderation?r.reason:r.title)}</strong>
    <p class="meta">${moderation?"已收到":escape(r.reason)+" · 已提交"} · ${dateText(r.at)}</p>${r.details?`<p>${escape(r.details)}</p>`:""}</article>`).join("");
}
function reportProgress() {
  return loadMarket("market/reports",personalCrumbs("举报进度",true)+heading("举报进度"),({reports})=>
    `<section class="panel record-list">${reportRows(reports)||'<p class="meta">暂无举报记录。</p>'}</section>`);
}
async function loadReportsForAdmin(id,version) {
  try {
    const {reports}=await api("admin/posts/"+id+"/reports");
    if (version===renderVersion && reports.length) document.querySelector("#moderation-reports").innerHTML=
      `<section class="panel receipt-form"><h2>内容举报</h2>${reportRows(reports,true)}</section>`;
  } catch(error) { if (version===renderVersion) message(error.message); }
}
function isFavorite(post) {
  return favorites.has(post.id) || (post.demo_key && favorites.has(post.demo_key)) || false;
}
async function syncFavorites() {
  if (!session.email) return;
  const email=session.email;
  let legacy=[];
  try {
    const stored=JSON.parse(localStorage.getItem(legacyFavoritesKey));
    if (Array.isArray(stored)) legacy=stored.filter(id=>typeof id==="string" && /^[A-Za-z0-9-]{1,48}$/.test(id));
  } catch {}
  try {
    for (let i=0; i<legacy.length; i+=100) {
      await api("market/favorites",{method:"POST",body:{keys:legacy.slice(i,i+100)}});
    }
    const {posts}=await api("market/favorites");
    if (session.email!==email) return;
    favorites.clear();
    for (const post of posts) favorites.add(post.id);
    if (legacy.length) { try { localStorage.removeItem(legacyFavoritesKey); } catch {} }
  } catch(error) {
    if (session.email===email) message(error.message);
  }
}
async function toggleFavorite(button) {
  const {id,key}=button.dataset;
  const selected=button.getAttribute("aria-pressed")!=="true";
  if (session.email) await api(`market/posts/${id}/favorite`,{method:"POST",body:{selected}});
  if (selected) favorites.add(id);
  else {
    favorites.delete(id);
    if (key) favorites.delete(key);
  }
  if (!session.email) { try { localStorage.setItem(legacyFavoritesKey,JSON.stringify([...favorites])); } catch {} }
  button.setAttribute("aria-pressed",String(selected));
  const label=button.querySelector("[data-favorite-label]");
  if (label) label.textContent=selected?"已收藏":"收藏";
  if (route().page==="favorites") render();
}
async function marketplaceAction(button) {
  if (!requireLogin(location.hash)) return;
  const {id,action}=button.dataset;
  const version=renderVersion;
  if (action==="contact" || action==="contact-draft") {
    const thread=await api(`market/posts/${id}/chat`,{method:"POST"});
    if (version===renderVersion) go(link("chat",{id:thread.id,draft:action==="contact-draft"?"1":""}));
    return;
  }
  if (action==="close-item") {
    const dialog=document.getElementById("close-listing");
    dialog.dataset.id=id;
    dialog.querySelector("h2").textContent=button.textContent.trim();
    dialog.showModal();
    return;
  }
  if (action==="complete-trade") {
    await api(`market/trades/${id}/complete`,{method:"POST"});
    if (version===renderVersion) render();
    message("交接已完成");
    return;
  }
  await api(`market/posts/${id}/take`,{method:"POST"});
  if (version===renderVersion) render();
  message("记录已生成，可在「我的交易」查看");
}
async function submitMarketplace(kind,form,data) {
  const id=form.dataset.id,text=key=>String(data.get(key)||"").trim();
  if (kind==="message") {
    await api("market/chats/"+id,{method:"POST",body:{body:text("body")}});
    if (form.isConnected) {
      const url=link("chat",{id});
      if (location.hash!==url) history.replaceState(null,"",url);
      form.reset();
      form.elements.body.value="";
      form.elements.body.defaultValue="";
      form.elements.body.focus();
    }
  }
  if (kind==="plan") {
    await api(`market/trades/${id}/plan`,{method:"POST",body:{time:text("time"),place:text("place"),note:text("note")}});
    if (form.isConnected) render();
    message("交易安排已保存");
  }
  if (kind==="review") {
    await api(`market/trades/${id}/review`,{method:"POST",body:{stars:Number(data.get("stars")),body:text("body")}});
    if (form.isConnected) render();
    message("评价已提交");
  }
  if (kind==="notice-settings") {
    const body=Object.fromEntries(["chat","trade","system"].map(key=>[key,data.has(key)]));
    await api("market/settings",{method:"POST",body});
    message("通知设置已保存");
  }
  if (kind==="close-listing") {
    const dialog=form.closest("dialog");
    const version=renderVersion;
    const result=await api(`market/posts/${dialog.dataset.id}/close`,{method:"POST"});
    dialog.close();
    if (version===renderVersion) render();
    message("已标记为"+result.status);
  }
}
document.addEventListener("click",event=>{
  if (event.target.closest("[data-cancel-close]")) document.getElementById("close-listing").close();
});
const views={home,browse:catalog,login,setup,publish,mine:myPosts,admin,account,privacy,profile,detail,
  interaction,inbox,chat,arrangement,notifications,"notice-settings":noticeSettings,trades:myTrades,trade:tradeDetails,reviews,review:reviewPage,
  favorites:()=>savedContents("favorites","我的收藏"),history:()=>savedContents("history","浏览历史"),reports:reportProgress};
api("state").then(async result=>{
  session=result;
  if (result.email) await syncFavorites();
  else storeSessionToken();
}).catch(()=>{}).finally(render);
