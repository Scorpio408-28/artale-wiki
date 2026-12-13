import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const pages = ['index', 'guide', 'systems', 'equipment', 'scrolls', 'materials', 'shops', 'maps', 'monsters', 'bosses', 'jobs', 'skillbooks', 'endgame', 'gacha', 'roadmap', 'changelog'];
// 轉蛋機頁是遊戲 scripts/gacha-site.mjs 直接寫好的靜態頁，不載入 app.js。
const staticPages = new Set(['gacha']);
for (const page of pages) {
  const html = readFileSync(new URL(`./docs/${page}.html`, import.meta.url), 'utf8');
  assert.ok(html.includes(`data-page="${page}"`));
  if (!staticPages.has(page)) assert.ok(html.includes('app.js'));
  for (const target of pages) assert.ok(html.includes(`href="${target}.html"`), `${page} missing ${target}`);
}
const catalog = JSON.parse(readFileSync(new URL('./docs/catalog.json', import.meta.url)));
const world = JSON.parse(readFileSync(new URL('./docs/world.json', import.meta.url)));
assert.equal(catalog.equipment.length, 1840);
assert.equal(catalog.scrolls.length, 274);
assert.equal(catalog.shops.length, 47);
assert.ok(Object.keys(world.maps).length >= 360, '0.7 起含天空之城、冰原雪域、玩具城一帶');
assert.ok(world.regions?.some(region => region.id === 'ossyria') && world.regions.some(region => region.id === 'ludus'));
assert.ok(world.featuredRoute?.length > 3, '地圖頁要有楓之島到天空之城的原作路線');
assert.ok(world.ships?.some(ship => ship.price === 5000));
assert.ok(Object.keys(world.monsters).length >= 113);
// 圖鑑沒有列掉落的任務怪（例如變身小鬼怪）只掉楓幣，其餘怪物都要有掉落。
assert.ok(Object.values(world.monsters).filter(monster => !monster.drops?.length).length <= 2);
assert.ok(world.monsters.snail.drops.some(drop => drop.id === 'eq_b14c71893bc3'));
assert.ok(world.skills.length >= 90, '一轉加十二條二轉技能');
for (const id of ['fighter', 'page', 'spearman', 'fire_poison', 'ice_lightning', 'cleric', 'hunter', 'crossbowman', 'assassin', 'bandit', 'brawler', 'gunslinger'])
  assert.ok(world.jobs[id]?.tier === 2 && world.skills.some(skill => skill.jobs?.includes(id)), `missing second job ${id}`);
for (const name of ['激勵', '神聖之火', '火焰箭', '雷閃電鳴', '神聖之箭', '炸彈箭', '穿透之箭', '狂暴衝擊', '散射'])
  assert.ok(world.skills.some(skill => skill.name === name), `missing ${name}`);
for (const name of ['極限迴避', '衝擊拳', '旋風斬', '雙子星攻擊', '衝鋒'])
  assert.ok(world.skills.some(skill => skill.job === 'pirate' && skill.name === name), `missing pirate ${name}`);
for (const name of ['魔力恢復', '魔力擴展', '魔心防禦', '魔力之盾', '魔靈彈', '魔力爪'])
  assert.ok(world.skills.some(skill => skill.job === 'magician' && skill.name === name), `missing magician ${name}`);
for (const name of ['精準強化', '百步穿楊', '霸王箭', '集中術', '斷魂箭', '二連箭'])
  assert.ok(world.skills.some(skill => skill.job === 'bowman' && skill.name === name), `missing bowman ${name}`);
assert.equal(world.jobs.assassin.parent, 'thief');
assert.equal(world.jobs.bandit.parent, 'thief');
for (const name of ['精準暗器', '強力投擲', '吸血術', '精準之刀', '妙手術', '迴旋斬', '恢復術', '速度激發'])
  assert.ok(world.skills.some(skill => skill.name === name), `missing ${name}`);
for (const name of ['生命淨化', '生命擴展', '生命恢復', '自身強化', '魔天一擊', '劍氣縱橫'])
  assert.ok(world.skills.some(skill => skill.job === 'warrior' && skill.name === name), `missing warrior ${name}`);
const ids = new Set([...catalog.equipment, ...catalog.scrolls].map(item => item.id));
assert.equal(ids.size, 2114);
for (const shop of catalog.shops) for (const offer of shop.offers) assert.ok(ids.has(offer.itemId));
for (const asset of ['app.js', 'styles.css', 'avatar.png', 'city-cover.png']) assert.ok(existsSync(new URL(`./docs/${asset}`, import.meta.url)));
// 畢業裝備：跟遊戲同一版、12 個四轉職業都有武器，實際渲染每個職業的表格。
const endgame = JSON.parse(readFileSync(new URL('./docs/endgame.json', import.meta.url)));
assert.equal(endgame.version, world.version, '畢業裝備必須同步目前遊戲版本');
// 2026-12-13 起 18 個職業：冒險家 12 個四轉＋騎士團 5 個四轉＋影舞者（副手雙刀放盾牌欄）。
assert.equal(endgame.jobs.length, 18);
for (const name of ['聖魂劍士', '烈焰巫師', '破風使者', '暗夜行者', '閃雷悍將', '影舞者'])
  assert.ok(endgame.jobs.some(job => job.name.startsWith(name)), `畢業裝備缺少${name}`);
assert.ok(endgame.jobs.find(job => job.name === '影舞者')?.slots.find(slot => slot.slot === 'shield')?.pick?.id.startsWith('katara_'), '影舞者副手要是雙刀');
for (const job of endgame.jobs) assert.ok(job.slots.find(slot => slot.slot === 'weapon')?.pick, `${job.name} 沒有畢業武器`);
{
  const nodes = new Map(), node = selector => { if (!nodes.has(selector)) nodes.set(selector, { value: '', innerHTML: '' }); return nodes.get(selector); };
  const rendered = { innerHTML: '', querySelector: node };
  const document = { body: { dataset: { page: 'endgame' } }, baseURI: 'https://example.test/wiki/endgame.html',
    querySelector: selector => selector === '#app' ? rendered : selector === 'meta[name="game-version"]' ? { content: world.version } : null };
  await runInNewContext(readFileSync(new URL('./docs/app.js', import.meta.url), 'utf8'), {
    document, URL, URLSearchParams, console, location: { search: '' }, history: { replaceState() {} },
    fetch: async () => ({ ok: true, json: async () => endgame })
  });
  for (const job of endgame.jobs) {
    node('#endgame-job').value = job.job;
    node('#endgame-job').onchange();
    const html = node('#endgame-table').innerHTML;
    assert.ok(html.includes(job.name) && html.includes(job.slots[0].pick.name), `畢業裝備頁沒顯示${job.name}`);
    assert.ok(html.includes(job.body.useOverall ? '穿套服' : '上下分開'), `${job.name} 沒比套服與上衣下衣`);
  }
  assert.ok(rendered.innerHTML.includes('目前拿不到的裝備'), '畢業裝備頁缺少拿不到的裝備');
}
const roadmap = JSON.parse(readFileSync(new URL('./docs/roadmap.json', import.meta.url)));
assert.equal(roadmap.version, world.version, '開發路線必須同步目前遊戲版本');
assert.equal(new Set(roadmap.phases.map(phase => phase.id)).size, roadmap.phases.length);
assert.ok(roadmap.current.some(line => line.includes(`${Object.keys(world.maps).length} 張地圖`)));
assert.ok(roadmap.current.some(line => line.includes(`${world.skills.filter(skill => skill.inert).length} 個技能項目`)));
for (const phase of roadmap.phases) {
  assert.ok(phase.features.length >= 2, `${phase.id} missing features`);
  assert.ok(phase.acceptance.length >= 1, `${phase.id} missing acceptance`);
}
for (const phrase of ['自動配點', '掉落', '野王', '二轉', '三轉', '四轉'])
  assert.ok(JSON.stringify(roadmap).includes(phrase), `roadmap missing ${phrase}`);
// 遊戲同步資料：版本、雜物收購價、裝備價格與遊戲更新紀錄。
assert.match(world.version, /^\d+\.\d+\.\d+$/);
const materials = Object.values(world.items).filter(item => item.slot === 'material');
assert.ok(materials.length >= 100, 'missing materials');
assert.ok(materials.every(item => Number.isFinite(item.sellPrice) && item.priceSource), 'material without price');
assert.equal(world.items.snail_shell.sellPrice, 2);
assert.ok(Object.values(world.gearPrices).every(([price, sell]) => sell === Math.floor(price / 2)), 'gear sell price is not half');
// 技能書：來源與掉率從遊戲帶出來，化石龍長老要掉書。
if (world.skillBooks?.sources) {
  assert.ok(Object.keys(world.skillBooks.sources).length >= 90, 'skill book sources missing');
  assert.ok(world.skillBooks.mobRate > 0 && world.skillBooks.bossRate > 0);
  assert.ok(Object.values(world.monsters).some(monster => monster.name === '化石龍長老' && monster.drops.some(drop => drop.id.startsWith('book_'))));
}
const gameChangelog = JSON.parse(readFileSync(new URL('./docs/game-changelog.json', import.meta.url)));
assert.equal(gameChangelog[0].version, world.version);
for (const page of pages) {
  const html = readFileSync(new URL(`./docs/${page}.html`, import.meta.url), 'utf8');
  assert.ok(html.includes(`<meta name="game-version" content="${world.version}">`), `${page} 版本標記過期`);
  if (!staticPages.has(page)) assert.ok(html.includes(`src="app.js?v=${world.version}-`), `${page} 缺少程式快取版本`);
  assert.ok(html.includes(`href="styles.css?v=${world.version}-`), `${page} 缺少樣式快取版本`);
}
// 執行實際前端的資料載入及渲染，確認更新頁／路線頁要求最新資料並顯示目前版本。
for (const page of ['changelog', 'roadmap']) {
  const rendered = { innerHTML: '' }, requests = [];
  const document = {
    body: { dataset: { page } }, baseURI: `https://example.test/wiki/${page}.html`,
    querySelector: selector => selector === '#app' ? rendered : selector === 'meta[name="game-version"]' ? { content: world.version } : null
  };
  await runInNewContext(readFileSync(new URL('./docs/app.js', import.meta.url), 'utf8'), {
    document, URL, console,
    fetch: async (url, options) => {
      requests.push({ url, options });
      return { ok: true, json: async () => url.pathname.endsWith('/roadmap.json') ? roadmap : gameChangelog };
    }
  });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url.searchParams.get('v'), world.version);
  assert.equal(requests[0].options.cache, 'no-store');
  assert.ok(rendered.innerHTML.includes(`v${world.version}`), `${page} 未顯示目前版本`);
}
// 自訂高等區須在實際地圖／怪物頁標明來源並顯示刷寶資訊。
for (const page of ['maps', 'monsters']) {
  const nodes = new Map();
  const node = selector => {
    if (!nodes.has(selector)) nodes.set(selector, { value: '', innerHTML: '', selectedOptions: [] });
    return nodes.get(selector);
  };
  const rendered = { innerHTML: '', querySelector: node };
  const document = { body: { dataset: { page } }, baseURI: `https://example.test/wiki/${page}.html`,
    querySelector: selector => selector === '#app' ? rendered : selector === 'meta[name="game-version"]' ? { content: world.version } : null };
  await runInNewContext(readFileSync(new URL('./docs/app.js', import.meta.url), 'utf8'), {
    document, URL, console, fetch: async () => ({ ok: true, json: async () => world })
  });
  const content = rendered.innerHTML + [...nodes.values()].map(n => n.innerHTML).join('');
  assert.ok(content.includes('文字版自訂'), `${page} missing custom provenance`);
  assert.ok(content.includes(page === 'maps' ? '補給線' : '邊境斥候'), `${page} missing frontier data`);
  assert.ok(content.includes(page === 'maps' ? '武器攻擊／魔力60%' : '拳套攻擊力卷軸60%'), `${page} missing loot`);
  if (page === 'maps') assert.ok(content.includes('文字版路線'), 'custom route mislabeled');
}
// 系統說明、王兩頁（遊戲 scripts/site-pages.mjs 產生）：跟遊戲同一版、王要齊、實際渲染不能有 undefined／NaN。
const systems = JSON.parse(readFileSync(new URL('./docs/systems.json', import.meta.url)));
const bosses = JSON.parse(readFileSync(new URL('./docs/bosses.json', import.meta.url)));
assert.equal(systems.version, world.version, '系統說明必須同步目前遊戲版本');
assert.equal(bosses.version, world.version, '王頁必須同步目前遊戲版本');
assert.equal(bosses.bosses.length, Object.keys(world.fieldBosses).length, '王頁要列出全部的王');
for (const title of ['分身', '突襲隊', '碎片兌換', '武陵道場', '潛能', '黃金鐵鎚', '星力強化', '高階卷軸', '每週挑戰', '滿等點數', '轉蛋機', '精靈的祝福'])
  assert.ok(systems.sections.some(section => section.title.includes(title)), `系統說明缺少${title}`);
assert.ok(systems.specialItems.some(item => item.id === 'dark_crystal') && systems.specialItems.some(item => item.id === 'empress_frag_armor'), '特殊道具缺少黑暗水晶或碎片');
for (const id of ['sc_katara_60', 'high_red_weapon', 'chaos_scroll_60', 'white_scroll_10', 'potential_ticket_3'])
  assert.ok(world.customScrolls.some(scroll => scroll.id === id), `卷軸頁缺少 ${id}`);
for (const page of ['systems', 'bosses', 'jobs', 'materials', 'skillbooks', 'index', 'guide']) {
  const nodes = new Map(), node = selector => { if (!nodes.has(selector)) nodes.set(selector, { value: '', innerHTML: '', selectedOptions: [], querySelector: () => null }); return nodes.get(selector); };
  const rendered = { innerHTML: '', querySelector: node, querySelectorAll: () => [] };
  const document = { body: { dataset: { page } }, baseURI: `https://example.test/wiki/${page}.html`,
    querySelector: selector => selector === '#app' ? rendered : selector === 'meta[name="game-version"]' ? { content: world.version } : null };
  const files = { 'world.json': world, 'systems.json': systems, 'bosses.json': bosses };
  await runInNewContext(readFileSync(new URL('./docs/app.js', import.meta.url), 'utf8'), {
    document, URL, URLSearchParams, console, location: { search: '' }, history: { replaceState() {} },
    fetch: async url => ({ ok: true, json: async () => files[url.pathname.split('/').pop()] })
  });
  await new Promise(done => setTimeout(done, 0));
  const content = rendered.innerHTML + [...nodes.values()].map(n => n.innerHTML).join('');
  for (const bad of ['undefined', 'NaN', '[object Object]']) assert.ok(!content.includes(bad), `${page} 頁出現 ${bad}`);
  if (page === 'systems') assert.ok(content.includes('星力強化') && content.includes('挑戰幣商店'), 'systems 頁沒畫出內容');
  if (page === 'bosses') assert.ok(content.includes('西格諾斯') && content.includes('紅寶王'), 'bosses 頁沒畫出內容');
  if (page === 'jobs') assert.ok(content.includes('bosses.html'), '職業頁要連到王頁');
  if (page === 'materials') assert.ok(content.includes('特殊道具') && content.includes('黑暗水晶'), '雜物頁缺少特殊道具');
  if (page === 'skillbooks') assert.ok(content.includes('狂刃風暴'), '技能書頁缺少影舞者四轉前的書');
}
console.log(`${pages.length} 頁、2,114 件道具、${materials.length} 種雜物、47 間 NPC 商店、${Object.keys(world.maps).length} 張地圖、遊戲 v${world.version} 及完整路線圖檢查通過。`);
