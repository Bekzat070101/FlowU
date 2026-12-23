const demoKinds = {sell:"出售",gift:"赠送",want:"求购",rent:"短租",lend:"出借",borrow:"求借",lost:"寻物",found:"招领",team:"组队",help:"校园互助"};
// Category and condition labels from the original demo, keyed by the published example IDs.
const demoAttributes = {
  "FU-004":["电子数码","支架底座有划痕"],
  "demo-statistics":["教材","少量笔记"],
  "demo-lamp":["生活用品与小家电","八成新"],
  "demo-luggage":["服饰鞋包","八成新"],
  "demo-charger":["电子数码","九成新"],
  "demo-python":["教材","少量笔记"],
  "demo-gift":["生活用品与小家电","八成新"],
  "demo-want-book":["教材","少量笔记可以接受"],
  "demo-want-screen":["电子数码","能点亮、无明显亮点"],
  "demo-want-rack":["生活用品与小家电"],
  "FU-019":["电子数码","机身、套头、电池与存储卡"],
  "demo-rent-bag":["服饰鞋包"],
  "demo-borrow":["电子数码"],
  "demo-borrow-adapter":["电子数码"],
};
const demoCategory = post => demoAttributes[post.demo_key]?.[0] || "其他闲置";
const searchAliases={
  team:["组队","搭子","学习搭子","复习搭子","自习搭子"],
  lost:["寻物","失物招领","丢失","找东西"],
  found:["招领","失物招领","捡到","拾获"],
  sell:["闲置","二手","出售"],
  rent:["短租","租借","出租"],
  lend:["出借","借用","租借"],
  borrow:["求借","借物","租借"],
  gift:["赠送","免费","领取"],
  want:["求购","收购"],
};
const searchText=value=>String(value??"").normalize("NFKC").toLowerCase().replace(/[\p{P}\p{Z}\p{S}\s]+/gu,"");

function searchCatalog(posts,query) {
  const words=query.normalize("NFKC").split(/\s+/).map(searchText).filter(Boolean);
  if (!words.length) return [];
  return posts.filter(post=>{
    const fields=[post.title,post.description,demoCategory(post),demoKinds[post.kind],post.campus,
      post.demo_schedule,post.item_name,post.event_place,post.event_time,demoAttributes[post.demo_key]?.[1],post.demo_key,
      ...(searchAliases[post.kind]||[])].map(searchText);
    return words.every(word=>fields.some(field=>field.includes(word)));
  });
}
