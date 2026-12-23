const main = document.querySelector("#main");
const toast = document.querySelector("#toast");
const types = [
  ["sell","闲置出售"],["gift","免费赠送"],["want","求购"],["rent","租借 · 短租"],["help","校园互助"],
  ["lend","出借"],["borrow","求借"],["lost","寻物"],["found","招领"],["team","组队"],
];
const homeTasks = [
  {kind:"idle",kinds:["sell","gift"],name:"逛闲置",hint:"浏览出售或赠送的物品",caption:"看看同学正在出售或赠送的闲置，约在校内当面交接。",icon:"box",tone:""},
  {kind:"want",kinds:["want"],name:"求购",hint:"浏览同学的求购信息",caption:"看看同学想买什么，让手边的闲置找到正需要它的人。",icon:"target",tone:"gold"},
  {kind:"rent",kinds:["rent","lend","borrow"],name:"租借",hint:"查看短租、出借和求借",caption:"按天短租，或为临时需求借用物品。",icon:"repeat",tone:"green"},
  {kind:"help",kinds:["help","lost","found","team"],name:"校园互助",hint:"查看失物招领与组队",caption:"寻找遗失物品，发布招领信息，或者找同学一起组队。",icon:"people",tone:"violet"},
];
const homeIcons = {
  box:'<path d="M4 9h16v11H4zM3 5h18v4H3zm7 8h4"/>',
  target:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".5"/>',
  repeat:'<path d="M20 7H5l3-3M4 17h15l-3 3m1-16 3 3-3 3M7 14l-3 3 3 3"/>',
  people:'<circle cx="9" cy="8" r="3"/><path d="M2.5 20v-2a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4v2m.5-15a3 3 0 0 1 0 6m2 3a4 4 0 0 1 4 4v2"/>',
  pin:'<path d="M19 10c0 4.5-7 11-7 11S5 14.5 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.2"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  heart:'<path d="M20.8 8.5c0 4.1-8.8 10-8.8 10s-8.8-5.9-8.8-10a4.5 4.5 0 0 1 8.8-1.2 4.5 4.5 0 0 1 8.8 1.2Z"/>',
  chat:'<path d="M21 11.5a8 8 0 0 1-8.5 8H8l-4 2v-6a8 8 0 0 1-1-4 8.5 8.5 0 0 1 9-8 8.5 8.5 0 0 1 9 8Z"/><path d="M8 10h8M8 14h5"/>',
  share:'<path d="M12 16V3m-4 4 4-4 4 4M6 12H4v8h16v-8h-2"/>',
  flag:'<path d="M5 21V4m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0"/>',
};
const detailNames = {sell:"商品详情",gift:"商品详情",want:"求购详情",rent:"短租详情",lend:"借物详情",borrow:"借物详情",lost:"寻物详情",found:"招领详情",team:"组队详情",help:"互助详情"};
const homePicks = ["demo-statistics","demo-want-book","FU-019","demo-found","demo-gift","demo-team"];
const itemCategories = ["教材","电子数码","生活用品与小家电","服饰鞋包","其他闲置"];
const catalogTabs = {
  idle:[["","全部"],["sell","出售"],["gift","赠送"]],
  rent:[["","全部租借"],["offer","短租与出借"],["borrow","求借"]],
  help:[["","全部互助"],["lostfound","失物招领"],["team","组队"]],
};
const postFlows={
  sell:{take:"买下此商品",owner:"已完成交易",done:"已出",party:"买家",started:"买家已买下商品"},
  gift:{take:"领取此物",owner:"标记已送出",done:"已领取",party:"领取者",started:"领取者已领取赠品"},
  rent:{take:"租用此物",owner:"标记已租出",done:"已租出",party:"租用者",started:"租用者已租用物品"},
  lend:{take:"借用此物",owner:"标记已借出",done:"已借出",party:"借用者",started:"借用者已借用物品"},
  want:{contact:"我有此物",draft:"你好，我有你求购的物品。",owner:"标记已购得",done:"已购得",chat:"求购沟通"},
  borrow:{contact:"我可以出借",draft:"你好，我可以提供你想借的物品。",owner:"标记已借到",done:"已借到",chat:"借物沟通"},
  lost:{owner:"标记已找回",done:"已找回",chat:"寻物沟通"},
  found:{contact:"联系认领",draft:"你好，我想核对一下物品特征。",owner:"标记已认领",done:"已认领",chat:"认领沟通"},
  team:{owner:"结束招募",done:"招募已结束",chat:"组队沟通"},
  help:{owner:"标记已解决",done:"已解决",chat:"互助沟通"},
};
const closedPostStatuses=new Set(["已售","已满员","已下架",...Object.values(postFlows).map(flow=>flow.done)]);
const postFlow=post=>postFlows[post.kind] || postFlows.help;
const relatedDemoPosts = {
  "demo-want-book":["demo-statistics","转让《统计学》第四版"],
  "demo-lost":["demo-found","体育馆看台拾到灰色水杯"],
  "demo-found":["demo-lost","寻找体育馆附近的灰色水杯"],
};
const legacyFavoritesKey = "flowu-demo-favorites";
const favorites = new Set();
function readLocalFavorites() {
  favorites.clear();
  try {
    const saved=JSON.parse(localStorage.getItem(legacyFavoritesKey));
    if (Array.isArray(saved)) for (const id of saved) if (/^[A-Za-z0-9-]{1,48}$/.test(id)) favorites.add(id);
  } catch {}
}
readLocalFavorites();
const profileCampuses = ["燕园校区","医学部校区","其他校区"];
const campuses = [...profileCampuses,"可协商"];
const personalPages = new Set(["account","profile","privacy","mine","admin","trades","trade","reviews","review","favorites","history","reports"]);
const interactionPages = new Set(["interaction","inbox","chat","arrangement","notifications","notice-settings"]);
const moneyFields = {sell:"价格（元）",want:"预算（元）",rent:"日租金（元）"};
const kindName = kind => types.find(([key]) => key===kind)?.[1] || "校园内容";
const escape = (text="") => String(text??"").replace(/[&<>"']/g,ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[ch]);
const validId = id => /^[0-9a-f-]{36}$/.test(id);
const sessionStorageKey = "flowu-session-token";
let appSessionToken = "";
try { appSessionToken=sessionStorage.getItem(sessionStorageKey) || ""; } catch {}
let session = {email:null,isAdmin:false,mailReady:false};
let setupEmail = "";
let previewUrl = "";
let renderVersion = 0;
let refreshChatTimer;
let noticeTimer;

function route() {
  const [page,params=""] = (location.hash.slice(1) || "home").split("?",2);
  return {page,params:new URLSearchParams(params)};
}
function link(page, params={}) {
  const query = new URLSearchParams(Object.entries(params).filter(([,value])=>value));
  return `#${page}${query.size ? "?" + query : ""}`;
}
function go(target) {
  if (location.hash===target) render();
  else location.hash=target.slice(1);
}
function message(text) {
  toast.textContent=text;
  toast.hidden=false;
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>{toast.hidden=true;},3500);
}
async function api(path, options={}) {
  const headers={};
  if (appSessionToken) headers["X-FlowU-Session"]=appSessionToken;
  const init={method:options.method||"GET",cache:"no-store",credentials:"same-origin",headers};
  if (options.body !== undefined) {
    headers["Content-Type"]="application/json";
    init.body=JSON.stringify(options.body);
  }
  let payload;
  let response;
  try {
    response=await fetch("/api/"+path,init);
    payload=await response.json();
  } catch { throw new Error("暂时无法连接，请稍后重试。"); }
  if (!response.ok) {
    const error=new Error(payload.error||"操作没有完成，请重试。");
    error.status=response.status;
    throw error;
  }
  return payload;
}
function storeSessionToken(token="") {
  appSessionToken=token;
  try {
    if (token) sessionStorage.setItem(sessionStorageKey,token);
    else sessionStorage.removeItem(sessionStorageKey);
  } catch {}
}
function clearSignIn() {
  storeSessionToken();
  session={...session,email:null,isAdmin:false};
  readLocalFavorites();
}
function requireLogin(target) {
  if (session.email) return true;
  go(link("login",{next:target}));
  return false;
}
function updateNav(page) {
  const activePage=personalPages.has(page) || (page==="setup" && session.email) ? "account" : page==="browse" || page==="detail" ? "home" : interactionPages.has(page) ? "interaction" : page;
  document.querySelectorAll("[data-nav]").forEach(item => {
    if (item.dataset.nav===activePage) item.setAttribute("aria-current","page");
    else item.removeAttribute("aria-current");
  });
}
function status(text,button="") {
  return `<section class="empty">
    <span class="empty-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M4 9h16v11H4zM3 5h18v4H3zm7 8h4"/></svg></span>
    <h3>${escape(text)}</h3>${button}</section>`;
}
function heading(title,subtitle="") {
  return `<header class="page-title"><h1>${escape(title)}</h1>${subtitle ? `<p>${escape(subtitle)}</p>` : ""}</header>`;
}
const campusDate = new Intl.DateTimeFormat("zh-CN",{month:"numeric",day:"numeric",timeZone:"Asia/Shanghai"});
const campusDateTime = new Intl.DateTimeFormat("zh-CN",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"Asia/Shanghai"});
const formatDate = n => campusDate.format(new Date(n));
function amount(post, includeBudgetLabel=true) {
  if (post.kind==="gift") return '<span class="money">免费</span>';
  if (post.amount_cents==null) return "";
  const price = (post.amount_cents/100).toLocaleString("zh-CN",{minimumFractionDigits:0,maximumFractionDigits:2});
  const label = post.kind==="want" && includeBudgetLabel ? "预算 " : "";
  const unit = post.kind==="rent" ? " / 天" : "";
  return `<span class="money">${label}¥${price}${unit}</span>`;
}
function tag(kind) { return `<span class="tag" data-kind="${escape(kind)}">${kindName(kind)}</span>`; }
function ownPostCard(post,from) {
  if (!validId(post.id)) return "";
  const photoPath=post.demo_photo ? `/demo-assets/${post.demo_photo}.webp` : post.has_photo ? `/media/${post.id}` : "";
  const photo=post.active && photoPath ? `<img class="post-photo" src="${escape(photoPath)}" alt="" loading="lazy">` : "";
  const body = `${photo}<div class="list-body">
      <div>${post.demo_key ? `<span class="tag">${demoKinds[post.kind]}</span> <span class="meta">示例</span>` : tag(post.kind)}${post.active ? "" : ' <span class="meta">已下架</span>'}${post.report_count>0 ? ` <span class="tag">举报 ${post.report_count} 条</span>` : ""}</div>
      <h3>${escape(post.title)}</h3><p class="description">${escape(post.description)}</p>
      <div class="row"><span class="meta">${escape(post.campus)} · ${formatDate(post.created_at)}</span>${amount(post)}</div>
    </div>`;
  if (!post.active) return `<article class="listing">${body}</article>`;
  const href = link("detail",{id:post.id,from});
  return `<article class="listing"><a href="${escape(href)}">${body}</a></article>`;
}
const icon = (name,small=false) => `<svg class="home-icon${small ? " small" : ""}" viewBox="0 0 24 24" aria-hidden="true">${homeIcons[name]}</svg>`;
const taskForKind = kind => homeTasks.find(task=>task.kind===kind || task.kinds.includes(kind));
const photoPath = post => post.demo_photo ? `/demo-assets/${post.demo_photo}.webp` : post.has_photo ? `/media/${post.id}` : "";
const listingPhoto = (post,loading="lazy") => `<img src="${escape(photoPath(post))}" alt="" loading="${loading}">`;
const detailLink = (post,from) => escape(link("detail",{id:post.demo_key || post.id,from}));
const defaultPostStatus = {sell:"在售",gift:"可领取",want:"求购中",rent:"可租",lend:"可出借",borrow:"求借中",lost:"寻找中",found:"待认领",team:"招募中",help:"进行中"};
const isClosed = post => !post.active || Boolean(post.closed_at || post.has_trade || closedPostStatuses.has(post.demo_status));
const postStatus = post => !post.active ? "已下架" : post.closed_at || post.has_trade || (post.kind==="sell" && post.demo_status==="已售") ?
  postFlow(post).done : post.demo_status || defaultPostStatus[post.kind] || "进行中";
function searchBar(q="", placeholder="搜索教材、数码、生活用品…") {
  return `<form class="searchbar" data-form="search" role="search">${icon("search")}
    <input type="search" name="q" value="${escape(q)}" maxlength="60" aria-label="${escape(placeholder)}" placeholder="${escape(placeholder)}">
    <button class="primary" type="button" data-submit-search>搜索</button></form>`;
}
function favoriteButton(post) {
  const key=post.id;
  return `<button class="explore-favorite" type="button" data-action="favorite" data-id="${escape(key)}" data-key="${escape(post.demo_key)}"
    aria-pressed="${isFavorite(post)}" aria-label="收藏${escape(post.title)}">${icon("heart",true)}</button>`;
}
function exploreCard(post,from) {
  const tone=taskForKind(post.kind).tone;
  const price=post.kind==="gift" ? '<span class="money">免费送</span>' : amount(post);
  return `<article class="listing explore-card">
    <a href="${detailLink(post,from)}"><div class="explore-inner">
      <div class="explore-tags"><span class="tag ${tone}">${demoKinds[post.kind]}</span><span class="tag explore-status">${escape(postStatus(post))}</span></div>
      <div class="explore-content"><div><h3>${escape(post.title)}</h3><p class="description">${escape(post.description)}</p></div>
        ${photoPath(post) ? `<div class="explore-photo">${listingPhoto(post)}</div>` : ""}</div>
      <div class="explore-end">${price}<span class="meta explore-campus">${icon("pin",true)}${escape(post.campus)}</span></div>
    </div></a>${favoriteButton(post)}</article>`;
}
async function home(params) {
  if (params.get("q") || params.get("kind")) return catalog(params);
  const version=renderVersion;
  const suggestions=["统计学","显示器","充电器"];
  main.innerHTML=`<section class="hero">
    <div class="hero-copy"><div class="hero-context">${icon("pin",true)}北京大学 · 校园闲置与互助</div>
      <h1>在校园里，<span>继续用。</span></h1><p>查找、交换和分享身边的闲置与校园信息。</p>
      ${searchBar()}
      <div class="quick"><span>试试搜索</span>${suggestions.map(q=>`<a href="${escape(link("browse",{q}))}">${q}</a>`).join("")}</div>
    </div><div class="hero-cover" id="hero-poster"><img src="/demo-assets/lamp.webp" alt=""></div>
  </section>
  <nav class="task-grid" aria-label="首页任务">${homeTasks.map(task=>`<a class="task-card" href="${escape(link("browse",{kind:task.kind}))}">
    <span class="task-icon ${task.tone}">${icon(task.icon)}</span><div><h2>${task.name}</h2><p>${task.hint}</p></div></a>`).join("")}</nav>
  <section aria-labelledby="explore-title"><div class="section-top">
    <div><h2 id="explore-title">逛一逛</h2><p>看看同学们发布的闲置、求购、租借和互助信息。</p></div>
    <a class="section-link" href="#browse">查看全部</a>
  </div><div id="home-results" aria-live="polite"><p class="load">正在加载内容…</p></div></section>`;
  try {
    const {posts}=await api("posts");
    if (version!==renderVersion) return;
    const featured=posts.find(post=>post.demo_key==="demo-lamp");
    if (featured) document.querySelector("#hero-poster").outerHTML=`<a class="hero-cover" href="${detailLink(featured,"#home")}">
      ${listingPhoto(featured,"eager")}<div class="hero-caption"><div><span>${escape(featured.campus)}</span><strong>${escape(featured.title)}</strong></div>${amount(featured)}</div></a>`;
    const picks=posts.filter(post=>!post.demo_key).slice(0,6);
    const examples=homePicks.map(id=>posts.find(post=>post.demo_key===id)).filter(Boolean);
    for (const post of [...examples,...posts]) {
      if (picks.length===6) break;
      if (!picks.includes(post) && post!==featured) picks.push(post);
    }
    document.querySelector("#home-results").innerHTML=picks.length ?
      `<div class="cards explore-grid">${picks.map(post=>exploreCard(post,"#home")).join("")}</div>` : status("暂无帖子");
  } catch(error) {
    if (version===renderVersion) document.querySelector("#home-results").innerHTML=status(error.message);
  }
}
function catalogTitle(params) {
  return taskForKind(params.get("kind"))?.name || "搜索结果";
}
function catalogLink(params,key,value) {
  const next=new URLSearchParams(params);
  if (value) next.set(key,value);
  else next.delete(key);
  if (key==="type") next.delete("sub");
  return link("browse",Object.fromEntries(next));
}
function catalogChips(params,key,options,label) {
  const selected=params.get(key)||"";
  return `<div class="catalog-filters" role="group" aria-label="${escape(label)}">${key==="cat" ? `<span class="catalog-filter-label">${escape(label)}</span>` : ""}
    ${options.map(([value,name])=>`<a class="catalog-chip" href="${escape(catalogLink(params,key,value))}"${value===selected?' aria-current="true"':""}>${escape(name)}</a>`).join("")}</div>`;
}
function catalogSelect(params,key,options,label) {
  return `<select data-catalog-filter="${key}" aria-label="${escape(label)}">${options.map(([value,name])=>
    `<option value="${escape(value)}"${value===(params.get(key)||"") ? " selected" : ""}>${escape(name)}</option>`).join("")}</select>`;
}
function catalogControls(params,task) {
  const kind=task?.kind;
  const categories=[["","全部类别"],...itemCategories.map(name=>[name,name])];
  const categoryTabs=task ? catalogTabs[kind] : [["","全部类型"],...homeTasks.map(entry=>[entry.kind,entry.kind==="idle"?"出闲置":entry.name])];
  const amountLabel=kind==="want" ? "求购预算" : kind==="rent" ? "日租金" : "金额";
  const amounts=[["",`${amountLabel}：不限`],...[30,50,100,250].map(value=>[String(value),`¥${value} 以内`])];
  return `<div class="catalog-controls">
    ${categoryTabs ? catalogChips(params,"type",categoryTabs,"内容类型") : ""}
    ${kind==="help" && params.get("type")==="lostfound" ? catalogChips(params,"sub",[["","全部失物招领"],["lost","寻物"],["found","招领"]],"失物招领类型") : ""}
    ${kind==="idle" || kind==="want" ? catalogChips(params,"cat",categories,"物品类别") : ""}
    <div class="catalog-filters">
      ${!task ? catalogSelect(params,"cat",categories,"主题与场景") : ""}
      ${catalogSelect(params,"campus",[["","交接校区：不限"],...campuses.map(name=>[name,name])],"交接校区")}
      ${kind!=="help" ? catalogSelect(params,"max",amounts,"金额上限") : ""}
      ${!task || kind==="idle" ? catalogSelect(params,"condition",[["","成色：不限"],...["九成新","八成新","少量笔记"].map(name=>[name,name])],"成色") : ""}
      ${catalogSelect(params,"status",[["","状态：不限"],["open",kind==="idle"?"只看可交易":"只看进行中"]],"交易状态")}
      ${kind!=="help" ? catalogSelect(params,"sort",[["","默认排序"],["asc","金额从低到高"],["desc","金额从高到低"]],"排序") : ""}
    </div></div>`;
}
function catalogSidebar(task) {
  return `<details class="catalog-sidebar" open><summary>首页任务</summary><nav aria-label="首页任务">${homeTasks.map(entry=>`<a href="${link("browse",{kind:entry.kind})}"${entry===task?' aria-current="page"':""}>${icon(entry.icon,true)}${entry.name}</a>`).join("")}</nav></details>`;
}
const catalogAmount = post => post.kind==="gift" ? 0 : post.amount_cents;
function catalogMatches(posts,params,task) {
  const type=params.get("type");
  const sub=params.get("sub");
  const category=params.get("cat");
  const campus=params.get("campus");
  const condition=params.get("condition");
  const max=Number(params.get("max"))*100;
  const sort=params.get("sort");
  const open=params.get("status")==="open";
  const selectedKinds=task ? (type==="offer" ? ["rent","lend"] : type==="lostfound" ? ["lost","found"] : [type]) : (taskForKind(type)?.kinds || [type]);
  const matching=posts.filter(post=>{
    const price=catalogAmount(post);
    return (!task || task.kinds.includes(post.kind)) && (!type || selectedKinds.includes(post.kind)) &&
      (!sub || post.kind===sub) && (!category || category===demoCategory(post)) && (!campus || campus===post.campus) &&
      (!condition || condition===demoAttributes[post.demo_key]?.[1]) && (!max || (price!=null && price<=max)) &&
      (!open || !isClosed(post));
  });
  if (sort==="asc" || sort==="desc") matching.sort((a,b)=>{
    const first=catalogAmount(a),second=catalogAmount(b);
    if (first==null) return second==null ? 0 : 1;
    if (second==null) return -1;
    return sort==="asc" ? first-second : second-first;
  });
  return matching;
}
function catalogStatus(post) {
  const status=postStatus(post);
  return `<span class="tag catalog-status${closedPostStatuses.has(status)?" closed":""}">${escape(status)}</span>`;
}
function catalogGridCard(post,from,showAction) {
  return `<article class="listing catalog-product"><a href="${detailLink(post,from)}">
    <div class="catalog-photo">${photoPath(post) ? listingPhoto(post) : `<span class="catalog-placeholder" aria-hidden="true">${icon("box")}</span>`}${catalogStatus(post)}</div>
    <div class="catalog-product-copy"><p class="meta">${escape(demoCategory(post))}</p><h3>${escape(post.title)}</h3>
    <div class="catalog-product-end">${post.kind==="gift"?'<span class="money">免费送</span>':amount(post)}<span class="meta explore-campus">${icon("pin",true)} ${escape(post.campus)}</span></div>
    ${showAction?`<span class="catalog-detail-action">查看${detailNames[post.kind]||"详情"}</span>`:""}</div>
    </a>${favoriteButton(post)}</article>`;
}
function catalogListCard(post,from,showAction) {
  const price=amount(post,false);
  const label=post.kind==="want" ? "预算上限" : post.kind==="rent" ? "日租金" : "";
  return `<a class="catalog-list-card" href="${detailLink(post,from)}">
    ${photoPath(post)?`<div class="catalog-list-thumb">${listingPhoto(post)}</div>`:""}
    <div class="catalog-list-copy"><div class="catalog-list-tags"><span class="tag">${escape(demoKinds[post.kind])}</span>${catalogStatus(post)}</div>
    <h3>${escape(post.title)}</h3><p class="description">${escape(post.description)}</p>
    <p class="meta">${escape(post.campus)}${post.demo_schedule?` · ${escape(post.demo_schedule)}`:""}</p></div>
    ${price || showAction?`<div class="catalog-list-end">${price?`${label?`<span class="meta">${label}</span><br>`:""}${price}`:""}
      ${showAction?`<span class="catalog-detail-action">查看${detailNames[post.kind]||"详情"}</span>`:""}
    </div>`:""}</a>`;
}
function catalogCards(posts,from,task,showAction) {
  const grid=task.kind==="idle";
  return `<div class="${grid?"catalog-grid":"catalog-list"}">${posts.map(post=>grid?catalogGridCard(post,from,showAction):catalogListCard(post,from,showAction)).join("")}</div>`;
}
async function catalog(params) {
  const version=renderVersion;
  const task=taskForKind(params.get("kind"));
  if (task && params.get("kind")!==task.kind) {
    const subtype=params.get("kind");
    params=new URLSearchParams(params);
    params.set("kind",task.kind);
    if (!params.has("type")) params.set("type",subtype);
  }
  const q=params.get("q")?.trim() || "";
  const title=task?.name || (q ? `搜索结果 · ${q}` : "搜索结果");
  const from=link("browse",Object.fromEntries(params));
  const content=`<nav class="breadcrumb" aria-label="当前位置"><a href="#home">首页</a><span aria-hidden="true">›</span><span aria-current="page">${escape(title)}</span></nav>
    ${heading(title,task?.caption || "按内容类型查找和筛选校园信息。")}${task ? searchBar(q,`在${task.name}栏目搜索`) : searchBar(q)}
    ${catalogControls(params,task)}<div id="browse-results" aria-live="polite"><p class="load">正在加载内容…</p></div>`;
  main.innerHTML=task ? `<div class="catalog-split">${catalogSidebar(task)}<div>${content}</div></div>` : content;
  try {
    const {posts}=await api(q ? "posts?"+new URLSearchParams({q,catalog:"1"}) : "posts");
    if (version!==renderVersion) return;
    const matching=catalogMatches(posts,params,task);
    let results;
    if (!matching.length) {
      const hasFilters=["type","sub","cat","campus","condition","max","status"].some(key=>params.has(key));
      const reset=hasFilters ? link("browse",{kind:task?.kind,q}) : link("browse",{kind:task?.kind});
      const all=task&&q ? `<a class="soft" href="${escape(link("browse",{q}))}">搜全站</a>` : "";
      results=status(q?`没有找到与「${q}」匹配的内容`:"没有找到符合条件的内容",
        `<a class="soft" href="${escape(reset)}">${hasFilters?"清除筛选":"查看全部内容"}</a>${all}`);
    } else if (task) {
      results=catalogCards(matching,from,task,Boolean(q));
    } else {
      results=homeTasks.map(entry=>{
        const group=matching.filter(post=>entry.kinds.includes(post.kind));
        return group.length ? `<section class="catalog-result-group"><h2>${entry.kind==="idle"?"出闲置":entry.name}</h2>${catalogCards(group,from,entry,Boolean(q))}</section>` : "";
      }).join("");
    }
    document.querySelector("#browse-results").innerHTML=`<p class="catalog-count">找到 ${matching.length} 条内容</p>${results}`;
  } catch(error) {
    if (version===renderVersion) document.querySelector("#browse-results").innerHTML=status(error.message);
  }
}
async function loadManagedPosts(version,from) {
  try {
    const {posts} = await api(from==="#admin" ? "admin/posts" : "my-posts");
    const container = document.querySelector("#results");
    if (renderVersion!==version || !container) return;
    container.innerHTML = posts.length ? `<div class="cards">${posts.map(post=>ownPostCard(post,from)).join("")}</div>` :
      status("暂无发布内容",'<a class="primary" href="#publish">发布第一条</a>');
  } catch(error) { if (renderVersion===version) document.querySelector("#results").innerHTML=status(error.message); }
}
function safeNext(value) {
  if (typeof value==="string" && /^#detail\?/.test(value) && value.length<=1400 && /^[A-Za-z0-9-]{1,48}$/.test(new URLSearchParams(value.slice(8)).get("id")||"")) return value;
  if (typeof value==="string" && value.length<=1400 && /^#[a-z-]+(?:\?|$)/.test(value)) {
    const page=value.slice(1).split("?",1)[0];
    if (personalPages.has(page) || interactionPages.has(page) || ["publish","home"].includes(page)) return value;
  }
  return "#account";
}
function accountUnavailable(title) {
  main.innerHTML=`<div class="narrow">${heading(title)}
    <section class="panel form">
      <p role="status">当前站点尚未开启邮箱登录和注册。</p>
      <a class="primary" href="#home">继续浏览</a>
    </section></div>`;
}
function login(params) {
  if (!session.demoAuth && (location.protocol!=="https:" || session.secureAuth===false)) return accountUnavailable("登录 FlowU");
  if (session.email) return go(safeNext(params.get("next")));
  const setupLink=escape(link("setup",{next:params.get("next")}));
  const resetLink=escape(link("setup",{next:params.get("next"),reset:"1"}));
  main.innerHTML = `<div class="narrow">${heading("登录 FlowU")}
    <section class="panel form"><form class="form" data-form="login">
      <label class="field">北大学生邮箱<input name="email" required type="email" autocomplete="username" maxlength="96" placeholder="学号@stu.pku.edu.cn"></label>
      <label class="field">密码<input name="password" required type="password" autocomplete="current-password" maxlength="256"></label>
      <p class="form-error" role="alert" hidden></p>
      <button class="primary" type="submit">登录</button>
    </form><div class="row"><a class="soft" href="${setupLink}">注册或设置密码</a><a class="account-text-link" href="${resetLink}">忘记密码？</a></div></section></div>`;
}
function setup(params) {
  if (!session.demoAuth && (location.protocol!=="https:" || session.secureAuth===false)) return accountUnavailable("注册或重设密码");
  const emailSent=setupEmail!=="";
  const title=params.get("reset")==="1" ? "重设密码" : "注册或设置密码";
  const back=session.email ? "#privacy" : escape(link("login",{next:params.get("next")}));
  main.innerHTML=`<div class="narrow">${heading(title,"验证北大学生邮箱后，设置你的登录密码。")}
    <section class="panel"><form class="form" data-form="${emailSent ? "set-password" : "request"}">
      <label class="field">北大学生邮箱<input name="email" required type="email" autocomplete="username" maxlength="96"
        placeholder="学号@stu.pku.edu.cn" value="${escape(setupEmail || session.email || "")}"${emailSent || session.email ? " readonly" : ""}></label>
      ${emailSent ? `<label class="field">邮箱验证码<input name="code" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required placeholder="6 位数字"></label>
        <label class="field">新密码<input name="password" required type="password" autocomplete="new-password" minlength="10" maxlength="256" aria-describedby="password-hint"></label>
        <p id="password-hint" class="form-hint">密码须为 10 到 128 个字符。</p>
        <label class="field">确认新密码<input name="confirmPassword" required type="password" autocomplete="new-password" minlength="10" maxlength="256"></label>` : ""}
      ${session.mailReady ? "" : '<p class="notice" role="status">邮件服务暂不可用，请稍后再试。</p>'}
      <p class="form-error" role="alert" hidden></p>
      ${emailSent ? `<div class="row">${session.email ? "" : '<button class="soft" type="button" data-action="reset-email">更换邮箱</button>'}
        <button class="soft" type="button" data-action="resend"${session.mailReady ? "" : " disabled"}>重新发送验证码</button></div>` : ""}
      <div class="row"><a class="soft" href="${back}">返回${session.email ? "账号与隐私" : "登录"}</a>
        <button class="primary" type="submit"${session.mailReady ? "" : " disabled"}>${emailSent ? "设置密码并登录" : "发送验证码"}</button></div>
    </form></section></div>`;
}
function publish() {
  if (!requireLogin("#publish")) return;
  main.innerHTML = `${heading("发布内容","填写信息后，可在「我的发布」查看和管理帖子。")}
    <div class="two-col">
      <section class="panel"><form class="form" data-form="publish">
        <div class="form-pair">
          <label class="field">内容类型<select name="kind">${types.map(([id,name])=>`<option value="${id}">${name}</option>`).join("")}</select></label>
          <label class="field"><span id="publish-campus-label">交接校区</span><select name="campus">${campuses.map(name=>`<option>${name}</option>`).join("")}</select></label>
        </div>
        <label class="field">标题<input name="title" required maxlength="60" placeholder="让同学一眼看懂是什么"></label>
        <label class="field">详细说明<textarea name="description" required maxlength="1000" placeholder="填写物品情况、需求或交接安排"></textarea></label>
        <fieldset class="profile-fields form" id="publish-context" hidden disabled>
          <label class="field" id="publish-item">物品名称（选填）<input name="itemName" maxlength="60"></label>
          <label class="field"><span id="publish-place-label">相关地点（选填）</span><input name="eventPlace" maxlength="100"></label>
          <label class="field"><span id="publish-time-label">相关时间（选填）</span><input name="eventTime" maxlength="64"></label>
        </fieldset>
        <label class="field" id="amount-field"><span id="amount-label">价格（元）</span><input name="amount" type="number" min="0" max="100000" step="0.01" placeholder="选填"></label>
        <label class="field">上传图片（选填）<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="photo-hint"></label>
        <p id="photo-hint" class="form-hint">支持一张 JPG、PNG 或 WebP，最大 12 MB。图片会先在浏览器压缩。</p>
        <img class="preview-photo" id="preview-photo" alt="待发布图片预览" hidden>
        <p class="form-error" role="alert" hidden></p>
        <div class="row"><a class="soft" href="#home">返回首页</a><button class="primary" type="submit">确认发布</button></div>
      </form></section>
      <aside class="panel aside"><h2>发布前确认</h2><p>写清物品状态、期望价格和交接地点。你的登录邮箱仅显示在自己的账号页。</p></aside>
    </div>`;
}
function admin() {
  if (!requireLogin("#admin")) return;
  const header=personalCrumbs("平台管理")+heading("平台管理","查看与下架全站发布。");
  if (!session.isAdmin) {
    main.innerHTML=header+status("只有管理员可以访问这里。",'<a class="soft" href="#account">返回我的</a>');
    return;
  }
  main.innerHTML=`${header}<div id="results" class="board"><p class="load">正在加载内容…</p></div>`;
  loadManagedPosts(renderVersion,"#admin");
}
function personalCrumbs(page, fromPrivacy=false) {
  const privacyLink=fromPrivacy ? '<a href="#privacy">账号与隐私</a><span aria-hidden="true">›</span>' : "";
  return `<nav class="breadcrumb" aria-label="当前位置"><a href="#account">我的</a><span aria-hidden="true">›</span>
    ${privacyLink}<span aria-current="page">${escape(page)}</span></nav>`;
}
function profileAvatar(name) {
  return `<span class="profile-avatar" aria-hidden="true">${escape(Array.from(name)[0])}</span>`;
}
async function loadProfilePage(page, header, content) {
  if (!requireLogin("#"+page)) return;
  const version=renderVersion;
  main.innerHTML=`${header}<p class="load" role="status">正在加载个人资料…</p>`;
  try {
    const {profile}=await api("profile");
    if (version===renderVersion) main.innerHTML=header+content(profile);
  } catch(error) {
    if (version!==renderVersion) return;
    if (error.status===401) {
      clearSignIn();
      requireLogin("#"+page);
    } else {
      main.innerHTML=header+status(error.message,'<button class="soft" type="button" data-action="retry-profile">重试</button>');
    }
  }
}
function account() {
  return loadProfilePage("account",heading("我的"),profile=>`
    <section class="panel profile-card">${profileAvatar(profile.displayName)}
      <div class="profile-info"><h2>${escape(profile.displayName)}</h2>
        ${session.flowuId?`<p class="meta">FlowU ID · ${escape(session.flowuId)}</p>`:""}
        ${profile.campus?`<p>${escape(profile.campus)}</p>`:""}<span class="verified-tag">北大邮箱已验证</span>
        ${session.isAdmin?' <span class="tag">平台管理员</span>':""}</div>
      <div class="row"><a class="soft" href="#profile">个人资料</a><a class="soft" href="#privacy">账号与隐私</a></div>
    </section>
    <div class="profile-hub-grid">
      <section class="panel group-links"><h2>我的内容</h2>${accountSections([["mine","我的发布"],["favorites","我的收藏"],["history","浏览历史"]])}</section>
      <section class="panel group-links"><h2>交易与评价</h2>${accountSections([["trades","我的交易"],["reviews","交易评价"],...(session.isAdmin?[["admin","平台管理"]]:[])])}</section>
    </div>`);
}
function accountSections(sections) {
  return sections.map(([page,label])=>`<a href="#${page}">${label}<span aria-hidden="true">›</span></a>`).join("");
}
function privacy() {
  if (!requireLogin("#privacy")) return;
  main.innerHTML=`${personalCrumbs("账号与隐私")}${heading("账号与隐私")}
    <div class="two-col"><section class="panel form"><h2>校园身份</h2>
      <p>北大学生邮箱已验证</p><strong class="account-email">${escape(session.email)}</strong>
      <h2>个人资料可见范围</h2><p>在个人资料中设置名片上的校区是否显示。登录邮箱仅自己可见。</p>
      <div class="row"><a class="soft" href="#profile">编辑个人资料</a><a class="soft" href="#reports">举报进度</a></div></section>
      <aside class="panel aside form"><h2>登录管理</h2><div><a class="soft" href="#setup">设置或重置密码</a></div>
        <div><button class="soft" data-action="logout" type="button">退出登录</button></div></aside>
    </div>`;
}
function profilePreview(profile) {
  return `<div class="profile-preview-name">${profileAvatar(profile.displayName)}<strong>${escape(profile.displayName)}</strong></div>
    ${profile.showCampus ? (profile.campus ? `<p>${escape(profile.campus)}</p>` : "") : '<p class="meta">校区仅自己可见</p>'}
    ${profile.bio ? `<p class="profile-bio">${escape(profile.bio)}</p>` : ""}`;
}
function profile() {
  const header=personalCrumbs("个人资料",true)+heading("个人资料","更新昵称、校区和个人简介。");
  return loadProfilePage("profile",header,details=>`
    <div class="two-col">
      <section class="panel"><form class="form" data-form="profile">
        <fieldset class="profile-fields form"><legend>基本资料</legend>
          <label class="field">昵称<input name="displayName" maxlength="20" required value="${escape(details.displayName)}"></label>
          <label class="field">所在校区<select name="campus"><option value="">请选择校区</option>
          ${profileCampuses.map(campus=>`<option${details.campus===campus ? " selected" : ""}>${campus}</option>`).join("")}</select></label>
          <label class="field">个人简介<textarea name="bio" maxlength="120" placeholder="介绍一下自己">${escape(details.bio)}</textarea></label>
          <label class="profile-setting"><input type="checkbox" name="showCampus"${details.showCampus ? " checked" : ""}><span>在名片预览中显示校区</span></label>
        </fieldset>
        <p class="form-error" role="alert" hidden></p>
        <div class="row"><a class="soft" href="#privacy">返回</a><button class="primary" type="submit">保存资料</button></div>
      </form></section>
      <aside class="panel aside"><h2>个人名片预览</h2><div id="profile-preview">${profilePreview(details)}</div></aside>
    </div>`);
}
function detailReturn(params={}) {
  return link("detail",{...Object.fromEntries(route().params),...params});
}
function listingFacts(post) {
  const [,condition]=demoAttributes[post.demo_key] || [];
  const scheduleLabel=(["rent","lend"].includes(post.kind) ? "可取与归还时段" : post.kind==="borrow" ? "借用时段" :
    post.kind==="lost" ? "遗失时间与地点" : post.kind==="found" ? "拾获时间与地点" : post.kind==="team" ? "活动时间与地点" : "交接安排");
  const rows=[[["team","lost","found","help"].includes(post.kind)?"所在校区":"交接校区",post.campus],[post.kind==="want"?"成色要求":"规格与成色",condition],[scheduleLabel,postFlow(post).take?"":post.demo_schedule],
    ["物品名称",post.item_name],["相关地点",post.event_place],["相关时间",post.event_time],["发布时间",!post.demo_key ? formatDate(post.created_at) : ""]];
  return `<dl class="listing-facts">${rows.filter(([,value])=>value).map(([name,value])=>`<dt>${escape(name)}</dt><dd>${escape(value)}</dd>`).join("")}</dl>`;
}
function listingSidebar(post,from) {
  if(post.kind==="team") return `<aside class="listing-sidebar"><section class="panel"><h2>组队信息</h2>
    <p>先核对活动时间、地点和招募人数，再联系发布者。</p><a class="listing-text-action" href="#browse?kind=help&amp;type=team">查看其他组队帖</a></section></aside>`;
  if(post.kind==="help") return `<aside class="listing-sidebar"><section class="panel"><h2>相关互助</h2>
    <a class="listing-text-action" href="#browse?kind=help">返回校园互助</a></section></aside>`;
  const related=relatedDemoPosts[post.demo_key];
  return `<aside class="listing-sidebar"><section class="panel"><h2>${related ? "相关信息" : "校园交接"}</h2>
    ${related ? `<a class="listing-text-action" href="${escape(link("detail",{id:related[0],from}))}">${escape(related[1])}</a>` : "<p>优先选择校内公共地点，当面核对物品和交接条件。</p>"}
    </section><details class="panel listing-rules"><summary>查看发布规范</summary><p>如实说明物品状况与价格，站内沟通时避免填写私人联系方式。约定交接时优先选择校内公共地点。</p></details></aside>`;
}
function listingReportForm(post,opened) {
  if (post.is_owner) return "";
  return `<form class="form listing-report" id="listing-report" data-form="report-post" data-id="${escape(post.id)}"${opened ? "" : " hidden"}>
    <label class="field">举报原因<select name="reason" required><option value="">请选择</option><option>信息不实</option><option>内容不当</option><option>重复发布</option><option>其他</option></select></label>
    <label class="field">具体说明<textarea name="details" maxlength="500" placeholder="请描述具体情况，选择「其他」时必填"></textarea></label>
    <p class="form-error" role="alert" hidden></p><div><button class="primary" type="submit">提交举报</button></div></form>`;
}
async function detail(params) {
  const id=params.get("id") || "";
  if (!/^[A-Za-z0-9-]{1,48}$/.test(id)) return go("#home");
  const version=renderVersion;
  const from=params.get("from") || "";
  const managed=["#mine","#favorites","#history","#interaction"].includes(from) || (from==="#admin" && session.isAdmin);
  const sourceLabels={"#mine":"我的发布","#favorites":"我的收藏","#history":"浏览历史","#interaction":"互动","#admin":"平台管理"};
  const browse=/^#browse(?:\?|$)|^#home\?/.test(from);
  const sourceParams=browse ? new URLSearchParams(from.split("?",2)[1]) : null;
  const trail=managed ? `<a href="${escape(from)}">${sourceLabels[from]}</a>` : `<a href="#home">首页</a>${browse ?
    `<span aria-hidden="true">›</span><a href="${escape(from)}">${sourceParams.has("q")?"返回搜索结果":escape(catalogTitle(sourceParams))}</a>` : ""}`;
  main.innerHTML='<p class="load">正在加载详情…</p>';
  try {
    const {post,related}=await api("posts/"+id);
    if (version!==renderVersion) return;
    const item=["sell","gift"].includes(post.kind);
    const photo=photoPath(post);
    const cover=photo ? `<div class="listing-detail-photo"><img src="${escape(photo)}" alt="${escape(post.title)}"></div>` :
      '<div class="listing-detail-photo listing-no-photo"><span>暂无图片</span></div>';
    if(post.kind==="lost") {
      lostDetails(post,params,trail,related);
      return;
    }
    const information=listingInformation(post,params);
    main.innerHTML = `<nav class="breadcrumb" aria-label="当前位置">${trail}<span aria-hidden="true">›</span><span aria-current="page">${detailNames[post.kind] || "内容详情"}</span></nav>
      ${item ? `<div class="listing-detail-grid">${cover}${information}</div>` : `<div class="two-col listing-detail-context"><div>${photo?cover:""}${information}</div>${listingSidebar(post,link("browse",{kind:taskForKind(post.kind)?.kind}))}</div>`}
      ${from==="#admin"&&session.isAdmin?'<section id="moderation-reports"></section>':""}
      `;
    if (from==="#admin" && session.isAdmin) loadReportsForAdmin(post.id,version);
    if (params.get("report")==="1" && session.email) document.querySelector("#listing-report select")?.focus();
  } catch(error) { if(version===renderVersion) main.innerHTML=status(error.message,'<a class="soft" href="#home">返回首页</a>'); }
}

// Keep the sidebar still while a new category arrives. Filtering only animates results.
const motionAllowed=matchMedia("(prefers-reduced-motion: no-preference)");
const finePointer=matchMedia("(hover: hover) and (pointer: fine)");
let lastRoute="";
function revealRoute(page,previousTask) {
  const previous=lastRoute;
  lastRoute=location.hash || "#home";
  if (!motionAllowed.matches || !main.animate || previous===lastRoute) return;
  const active=main.querySelector(".catalog-sidebar [aria-current]");
  const ease="cubic-bezier(.22,1,.36,1)";
  if (active && previousTask) {
    if (previousTask===active.hash) return;
    const old=Array.from(active.parentElement.children).find(item=>item.hash===previousTask);
    if (old) {
      const x=old.offsetLeft-active.offsetLeft, y=old.offsetTop-active.offsetTop;
      active.style.setProperty("--from-x",x+"px");
      active.style.setProperty("--from-y",y+"px");
      active.classList.add("task-arrived");
    }
  }
  const target=active && previousTask ? main.querySelector(".catalog-split>div") : main;
  if (page==="detail" || target.querySelector(":scope > .load")) return;
  target.animate([{opacity:.25,transform:"translateY(12px)"},{opacity:1,transform:"none"}],
    {duration:360,easing:ease});
}

// A small spring-like tilt only for precision pointers, never for touch scrolling.
let surface=null, frame=0;
function clearSurface() {
  cancelAnimationFrame(frame);
  surface?.style.removeProperty("--tilt-x");
  surface?.style.removeProperty("--tilt-y");
  surface=null;
}
main.addEventListener("pointermove",event=>{
  if (!motionAllowed.matches || !finePointer.matches || event.pointerType==="touch") return;
  const card=event.target.closest(".task-card,.catalog-product,.explore-card");
  if (card!==surface) clearSurface();
  if (!card) return;
  surface=card;
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>{
    const box=card.getBoundingClientRect();
    card.style.setProperty("--tilt-x",(0.5-(event.clientY-box.top)/box.height)*4+"deg");
    card.style.setProperty("--tilt-y",((event.clientX-box.left)/box.width-0.5)*5+"deg");
  });
});
main.addEventListener("pointerleave",clearSurface);
main.addEventListener("pointercancel",clearSurface);
motionAllowed.addEventListener("change",clearSurface);
finePointer.addEventListener("change",clearSurface);

function render() {
  clearSurface();
  const previousTask=main.querySelector(".catalog-sidebar [aria-current]")?.hash;
  renderVersion++;
  clearTimeout(refreshChatTimer);
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl="";
  const {page,params}=route();
  const view=Object.hasOwn(views,page) ? views[page] : home;
  const homeWithFilters=view===home && Boolean(params.get("q") || params.get("kind"));
  main.classList.toggle("home-page",view===home && !homeWithFilters);
  main.classList.toggle("catalog-page",view===catalog || homeWithFilters);
  main.classList.toggle("listing-page",view===detail);
  updateNav(page);
  view(params);
  revealRoute(page,previousTask);
}
function formError(form,text) {
  const box=form.querySelector(".form-error");
  if (!box) return;
  box.textContent=text;
  box.hidden=!text;
}
async function signedIn(result,target,text) {
  storeSessionToken(result.sessionToken);
  try {
    const verified=await api("state");
    if (!verified.email || verified.email!==result.email) throw new Error("会话校验失败。");
    session=verified;
    await syncFavorites();
  } catch {
    clearSignIn();
    throw new Error("未能建立登录会话，请重试。");
  }
  setupEmail="";
  message(text);
  go(target);
}
async function imageForUpload(file) {
  if (!file?.size) return null;
  if (file.size>12_000_000 || !["image/jpeg","image/png","image/webp"].includes(file.type)) {
    throw new Error("请选择一张不超过 12 MB 的 JPG、PNG 或 WebP 图片。");
  }
  let bitmap;
  try { bitmap=await createImageBitmap(file); } catch { throw new Error("图片无法打开，请换一张。"); }
  try {
    const canvas=document.createElement("canvas");
    const ctx=canvas.getContext("2d");
    for (const max of [1200,900,640]) {
      const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));
      canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      ctx.fillStyle="#fff";
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const photo=canvas.toDataURL("image/jpeg",.78).split(",",2)[1];
      if(photo && photo.length<=400_000) return photo;
    }
    throw new Error("图片压缩后仍过大，请换一张。");
  } finally { bitmap.close(); }
}
function searchFrom(form) {
  go(catalogLink(route().params,"q",form.elements.q.value.trim()));
}
document.addEventListener("keydown",event=>{
  if (event.key!=="Enter" || event.isComposing || event.keyCode===229 || !event.target.matches('form[data-form="search"] input[name="q"]')) return;
  event.preventDefault();
  searchFrom(event.target.form);
});
document.addEventListener("submit", async event=>{
  const form=event.target;
  const kind=form.dataset.form;
  if (!kind) return;
  event.preventDefault();
  if (kind==="search") return searchFrom(form);
  const data=new FormData(form);
  const submit=form.querySelector('button[type="submit"]') || form.querySelector('button.primary');
  if (!submit || submit.disabled) return;
  submit.disabled=true;
  const fields=kind==="profile" ? form.querySelector("fieldset") : null;
  if (fields) fields.disabled=true;
  formError(form,"");
  try {
    if(kind==="login"){
      const target=safeNext(route().params.get("next"));
      const result=await api("auth/login",{method:"POST",body:{email:data.get("email"),password:data.get("password")}});
      await signedIn(result,target,"已登录");
    }
    if(kind==="request"){
      const email=String(data.get("email")||"").trim().toLowerCase();
      if(!email.endsWith("@stu.pku.edu.cn")) throw new Error("请输入以 @stu.pku.edu.cn 结尾的北大学生邮箱。");
      await api("auth/request",{method:"POST",body:{email}});
      if (!form.isConnected) return;
      setupEmail=email;
      message("验证码已发出");
      render();
      document.querySelector('input[name="code"]')?.focus();
    }
    if(kind==="set-password"){
      const password=data.get("password");
      if(password!==data.get("confirmPassword")) throw new Error("两次输入的密码不一致。");
      const target=safeNext(route().params.get("next"));
      const result=await api("auth/set-password",{method:"POST",body:{email:setupEmail,code:data.get("code"),password}});
      await signedIn(result,target,"密码已设置，登录成功");
    }
    if(kind==="publish"){
      const price=data.get("amount");
      const {id}=await api("posts",{method:"POST",body:{
        kind:data.get("kind"),title:data.get("title"),description:data.get("description"),campus:data.get("campus"),
        amount:price ? Number(price) : null,itemName:data.get("itemName"),eventPlace:data.get("eventPlace"),eventTime:data.get("eventTime"),
        photo:await imageForUpload(data.get("photo")),
      }});
      message("已发布");
      go(link("detail",{id,from:"#mine"}));
    }
    if(kind==="profile"){
      const {profile:details}=await api("profile",{method:"POST",body:{
        displayName:data.get("displayName"),campus:data.get("campus"),bio:data.get("bio"),showCampus:data.has("showCampus"),
      }});
      if(form.isConnected){
        form.elements.displayName.value=details.displayName;
        form.elements.campus.value=details.campus;
        form.elements.bio.value=details.bio;
        form.elements.showCampus.checked=details.showCampus;
        document.querySelector("#profile-preview").innerHTML=profilePreview(details);
        message("个人资料已保存");
      }
    }
    await submitMarketplace(kind,form,data);
    if(kind==="report-post"){
      await api(`posts/${form.dataset.id}/reports`,{method:"POST",body:{reason:data.get("reason"),details:data.get("details")}});
      if (form.isConnected) {
        form.reset();
        form.elements.details.required=false;
        form.hidden=true;
        message("举报已提交");
      }
    }
  } catch(error) {
    if (error.status===401 && form.isConnected && ["publish","profile","report-post","message","plan","review","notice-settings","close-listing"].includes(kind)) {
      clearSignIn();
      const next=kind==="report-post" ? detailReturn({report:"1"}) : location.hash;
      requireLogin(next);
    }
    else if (form.querySelector(".form-error")) formError(form,error.message);
    else message(error.message);
  } finally {
    if (submit.isConnected) submit.disabled=false;
    if (fields?.isConnected) fields.disabled=false;
  }
});
document.addEventListener("change",event=>{
  const input=event.target;
  if (input.matches("select[data-catalog-filter]")) {
    go(catalogLink(route().params,input.dataset.catalogFilter,input.value));
    return;
  }
  if (input.matches('#listing-report select[name="reason"]')) input.form.elements.details.required=input.value==="其他";
  const form=input.closest('form[data-form="publish"]');
  if (!form) return;
  if (input.name==="kind"){
    const label=moneyFields[input.value];
    document.querySelector("#amount-field").hidden=!label;
    form.elements.amount.disabled=!label;
    if (label) document.querySelector("#amount-label").textContent=label;
    const type=input.value;
    const useContext=["lost","found","team"].includes(type);
    const context=document.querySelector("#publish-context");
    context.hidden=context.disabled=!useContext;
    document.querySelector("#publish-item").hidden=form.elements.itemName.disabled=type==="team";
    document.querySelector("#publish-campus-label").textContent=["lost","found","team","help"].includes(type)?"相关校区":"交接校区";
    document.querySelector("#publish-place-label").textContent=type==="team"?"活动地点（选填）":"相关地点（选填）";
    document.querySelector("#publish-time-label").textContent=({lost:"遗失时间",found:"拾获时间",team:"活动时间"}[type]||"相关时间")+"（选填）";

  }
  if (input.name==="photo"){
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const file=input.files[0];
    const preview=document.querySelector("#preview-photo");
    if (!file) {preview.hidden=true;previewUrl="";return;}
    previewUrl=URL.createObjectURL(file);
    preview.src=previewUrl;
    preview.hidden=false;
  }
});
document.addEventListener("click", async event=>{
  const searchButton=event.target.closest("button[data-submit-search]");
  if (searchButton) return searchFrom(searchButton.form);
  const button=event.target.closest("button[data-action]");
  if (!button || button.disabled) return;
  const action=button.dataset.action;
  button.disabled=true;
  try {
    if (action==="favorite") await toggleFavorite(button);
    if (["contact","contact-draft","take","close-item","complete-trade"].includes(action)) await marketplaceAction(button);
    if (action==="retry-market") render();
    if (action==="show-listing-report" && requireLogin(detailReturn({report:"1"}))) {
      const report=document.querySelector("#listing-report");
      report.hidden=false;
      report.elements.reason.focus();
    }
    if (action==="share-listing") {
      const url=new URL(link("detail",{id:button.dataset.id}),location.href).href;
      try { await navigator.clipboard.writeText(url); message("链接已复制"); }
      catch { window.prompt("复制帖子链接",url); }
    }
    if(action==="retry-profile"){render();return;}
    if(action==="reset-email"){setupEmail="";render();return;}
    if(action==="resend"){
      await api("auth/request",{method:"POST",body:{email:setupEmail}});
      message("验证码已重新发送");
    }
    if(action==="logout"){
      await api("auth/logout",{method:"POST"});
      clearSignIn();
      setupEmail="";
      go("#home");
      message("已退出登录");
    }
    if(action==="offline" && confirm("将这条内容从首页下架？")){
      await api("posts/"+button.dataset.id,{method:"DELETE"});
      go(route().params.get("from")==="#admin" ? "#admin" : "#mine");
      message("已下架");
    }
  } catch(error) {message(error.message);}
  finally {if(button.isConnected) button.disabled=false;}
});
window.addEventListener("hashchange",()=>{render();window.scrollTo(0,0);main.focus({preventScroll:true});});
