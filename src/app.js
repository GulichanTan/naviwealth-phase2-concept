import {
  loadState,
  saveState,
  resetState,
  createItem,
  updateItem,
  deleteItem,
  login,
  loginPlayer,
  logout,
  createNormalAdmin,
  addCreditsToNormalAdmin,
  deductCreditsForRoom,
  switchSessionRole,
  recordGameCreate,
  setAdminGameConfig,
  readyAdminGame,
  startAdminGame,
  endAdminGame,
  setAdminTab,
  simulatePlayerJoin,
  tickStocks,
  togglePackageStatus,
  updatePackage,
  updatePlayer,
} from "./store.js";

let state = loadState();

let stocksTimer = null;

function getSessionRole() {
  return state.session.user?.role || null;
}

function getSessionPlayer() {
  return state.session.user?.role === "player" ? state.session.user : null;
}

function getNormalAdmin() {
  const adminId = state.session.user?.adminId;
  if (!adminId) return null;
  return state.platform.normalAdmins.find((a) => a.id === adminId) || null;
}

function setState(next) {
  state = next;
  saveState(state);
  render();
}

function pageAdminHome() {
  if (!requireNormalOrCoreAdmin()) return "";

  const g = state.admin.game;
  const players = Array.isArray(state.admin.players) ? state.admin.players : [];
  const content = `
    <div class="grid gap-4">
      <div class="rounded-2xl border border-white/10 bg-white/5 p-6">
        <div class="text-2xl font-extrabold tracking-tight">Admin Overview</div>
        <div class="mt-1 text-sm text-slate-300">Quick access to the live room and configuration.</div>
        <div class="mt-4 grid gap-3 sm:grid-cols-3">
          <div class="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
            <div class="text-xs font-semibold text-slate-300">Game status</div>
            <div class="mt-2 text-lg font-extrabold text-white">${escapeHtml(g.status)}</div>
          </div>
          <div class="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
            <div class="text-xs font-semibold text-slate-300">Game code</div>
            <div class="mt-2 text-lg font-extrabold tracking-wider text-white">${escapeHtml(g.code || "—")}</div>
          </div>
          <div class="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
            <div class="text-xs font-semibold text-slate-300">Players joined</div>
            <div class="mt-2 text-lg font-extrabold text-white">${escapeHtml(String(players.length))}</div>
          </div>
        </div>
        <div class="mt-5 flex flex-wrap gap-2">
          <button class="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500" data-action="go" data-path="/admin/setup">Setup Current Game</button>
          <button class="rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/10" data-action="go" data-path="/admin/live">Open Live</button>
          <button class="rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/10" data-action="go" data-path="/admin/rank">View Rankings</button>
        </div>
      </div>
    </div>
  `;

  return adminShell({ title: "Overview", content, active: "" });
}

function pageAdminEvent(params) {
  if (!requireNormalOrCoreAdmin()) return "";

  const id = params.get("id") || "evt_a";
  const events = Array.isArray(state.admin.events) ? state.admin.events : [];
  const evt = events.find((e) => e.id === id) || events[0];

  if (!evt) {
    const content = `<div class="rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-slate-200">No event configured.</div>`;
    return adminShell({ title: "Event", content, active: "live" });
  }

  const k = evt.kpis || {};

  const row = (l, r, highlight = false) => {
    const bgClass = highlight ? "bg-gradient-to-r from-indigo-500/20 to-purple-500/20" : "bg-white/5";
    return `
    <div class="grid grid-cols-2 border-t border-white/10 ${bgClass}">
      <div class="px-5 py-3 text-xs font-semibold text-slate-200">${escapeHtml(l)}</div>
      <div class="px-5 py-3 text-sm font-bold text-slate-100">${escapeHtml(r)}</div>
    </div>
  `;
  };

  // Generate a 3-digit code for players (based on event ID or random)
  const generateEventCode = (eventId) => {
    if (!eventId) return "123";
    let hash = 0;
    for (let i = 0; i < eventId.length; i++) {
      hash = ((hash << 5) - hash) + eventId.charCodeAt(i);
      hash = hash & hash;
    }
    return String(Math.abs(hash) % 900 + 100); // 100-999
  };
  const eventCode = generateEventCode(evt.id);
  
  // Get current age from game config
  const currentAge = state.admin?.game?.config?.startingAge || 35;
  const countdownValue = evt.countdownSeconds ?? 45;
  const countdownFrom = 60;
  
  const content = `
    <div class="grid gap-4">
      <div class="grid gap-0 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-slate-950 to-slate-900 md:grid-cols-2 shadow-xl">
        <div class="relative flex min-h-[500px] flex-col justify-center gap-6 px-10 py-12 bg-gradient-to-br from-indigo-900/30 to-purple-900/30">
          <div class="absolute left-6 top-6 rounded-lg bg-white/10 backdrop-blur-sm px-3 py-1.5">
            <div class="text-xs font-semibold text-slate-300">Age</div>
            <div class="text-lg font-extrabold text-white">${escapeHtml(String(currentAge))}</div>
          </div>
          <div class="text-5xl font-extrabold tracking-tight text-white">${escapeHtml(evt.title)}</div>
          <div class="max-w-xl text-base leading-7 text-slate-200">${escapeHtml(evt.description)}</div>
          <div class="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2">
            <div class="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></div>
            <span class="text-sm font-semibold text-slate-200">Event Active</span>
          </div>
        </div>

        <div class="bg-white/5 p-0">
          <div class="grid grid-cols-2 gap-0">
            ${row("主动收入 (Active Income)", String(k.activeIncome ?? "0"), true)}
            ${row("回收率 (ROI)", `${String(k.roiPct ?? 0)} %`)}
            ${row("被动收入 (Passive Income)", String(k.passiveIncome ?? "0"), true)}
            ${row("现金流 (Cash flow)", String(k.cashFlow ?? "0"))}
            ${row("支出 (Expense)", String(k.expense ?? "-"))}
            ${row("付款 (Payment)", String(k.payment ?? "0"))}
            ${row("资产价值 (Asset value)", String(k.assetValue ?? "0"), true)}
            ${row("贷款负债 (LIABILITY | LOAN)", String(k.liabilityLoan ?? "0"))}
            ${row("幸福值", String(k.happiness ?? "0"))}
            <div class="border-t border-white/10 px-5 py-3 bg-white/5">
              <div class="text-xs font-semibold text-slate-200">&nbsp;</div>
              <div class="text-sm font-bold text-slate-100">&nbsp;</div>
            </div>
          </div>

          <div class="relative mt-0 grid place-items-center border-t border-white/10 bg-gradient-to-br from-slate-900/50 to-slate-800/50 px-6 py-8">
            <div class="absolute right-6 top-6 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 px-4 py-2.5 text-xl font-extrabold text-white shadow-lg">
              ${escapeHtml(String(countdownValue))}
            </div>
            <div class="grid place-items-center rounded-xl bg-white p-8 shadow-lg">
              <div class="text-center">
                <div class="text-xs font-semibold text-slate-500 mb-2">Event Code</div>
                <div class="text-6xl font-extrabold tracking-wider text-slate-900">${escapeHtml(eventCode)}</div>
                <div class="mt-3 text-xs text-slate-400">Enter this code to join</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="flex gap-2">
        <button class="rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors" data-action="go" data-path="/admin/live">← Back</button>
      </div>
    </div>
  `;

  return adminShell({ title: "Event", content, active: "live" });
}

function formatClock(iso) {
  try {
    const d = new Date(iso);
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    return `${hh}:${mm}:${ss}`;
  } catch {
    return "--:--:--";
  }
}

function leaderboardTable({ title, accent, columns, rows }) {
  const ths = columns.map((c) => `<th class="px-4 py-3 text-left text-xs font-semibold text-slate-600">${escapeHtml(c)}</th>`).join("");
  const trs = rows
    .map(
      (r) => `
        <tr class="border-t border-slate-200">
          ${r.map((cell) => `<td class="px-4 py-3 text-sm text-slate-800">${escapeHtml(cell)}</td>`).join("")}
        </tr>
      `,
    )
    .join("\n");

  return `
    <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div class="px-4 py-3 text-sm font-bold text-white" style="background:${escapeHtml(accent)}">${escapeHtml(title)}</div>
      <div class="overflow-x-auto">
        <table class="w-full">
          <thead class="bg-slate-50">
            <tr>${ths}</tr>
          </thead>
          <tbody>${trs}</tbody>
        </table>
      </div>
    </section>
  `;
}

function getPlayerPhoneContext(params) {
  const u = getSessionPlayer();
  if (!u) return null;
  const phone = String(params?.get("phone") || u.phone || "").trim();
  const games = Array.isArray(state.platform?.games) ? state.platform.games : [];
  const matches = games
    .flatMap((g) => (Array.isArray(g.players) ? g.players.map((p) => ({ ...p, _game: g })) : []))
    .filter((p) => String(p.phone || "").trim() === phone);
  const latest = matches[0] || {};
  const displayName = String(latest.name || u.name || "姓名");
  const age = String(state.admin?.game?.config?.startingAge || 35);
  const playerId = String(latest.id || u.playerId || "");
  const gameName = String(latest._game?.name || latest._game?.code || "—");
  return { phone, displayName, age, playerId, gameName };
}

function renderPlayerActivityLogOverlay(params) {
  const isActivityLog = String(params?.get("al") || "") === "1";
  if (!isActivityLog) return "";
  const ctx = getPlayerPhoneContext(params);
  if (!ctx) return "";
  
  // Get current age and calculate progress (25-40)
  const currentAge = Number(ctx.age || 35);
  const startAge = 25;
  const endAge = 40;
  const ageRange = endAge - startAge;
  const currentProgress = Math.max(0, Math.min(100, ((currentAge - startAge) / ageRange) * 100));
  
  // Comprehensive ledger entries
  const ledgerEntries = [
    { age: 25, action: "购买市中心公寓", amount: -50000, type: "房地产/生意", detail: "首付 RM 50,000" },
    { age: 26, action: "买入股票 - Maybank", amount: -8400, type: "股票交易", detail: "100 股 @ RM 8.40" },
    { age: 27, action: "市场波动 - Bitcoin", amount: 1200, type: "市场影响", detail: "价格上涨 +15%" },
    { age: 28, action: "租金收入", amount: 3400, type: "被动收入", detail: "市中心公寓月租" },
    { age: 29, action: "定期存款 (FD)", amount: -20000, type: "投资", detail: "RM 20,000 @ 4.5%" },
    { age: 30, action: "卖出股票 - Maybank", amount: 8950, type: "股票交易", detail: "100 股 @ RM 8.95" },
    { age: 31, action: "买入股票 - Nvidia", amount: -4950, type: "股票交易", detail: "100 股 @ RM 4.95" },
    { age: 32, action: "市场波动 - Gold", amount: -240, type: "市场影响", detail: "价格下跌 -2%" },
    { age: 33, action: "信用卡贷款", amount: 15000, type: "借贷", detail: "利率 12%" },
    { age: 34, action: "共同基金投资", amount: -10000, type: "投资", detail: "RM 10,000 @ 6.5%" },
    { age: 35, action: "租金收入", amount: 4000, type: "被动收入", detail: "商业地产月租" },
  ];
  
  // Filter entries up to current age and sort by age descending
  const filteredEntries = ledgerEntries
    .filter((e) => e.age <= currentAge)
    .sort((a, b) => b.age - a.age);
  
  const formatMoney = (amount) => {
    const abs = Math.abs(amount);
    const sign = amount >= 0 ? "+" : "-";
    return `${sign}RM ${abs.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };
  
  const entryCard = (entry) => {
    const isPositive = entry.amount >= 0;
    const amountColor = isPositive ? "text-emerald-600" : "text-rose-600";
    const typeColors = {
      "股票交易": "bg-blue-50 text-blue-700 border-blue-200",
      "市场影响": "bg-purple-50 text-purple-700 border-purple-200",
      "被动收入": "bg-emerald-50 text-emerald-700 border-emerald-200",
      "投资": "bg-indigo-50 text-indigo-700 border-indigo-200",
      "借贷": "bg-amber-50 text-amber-700 border-amber-200",
      "房地产/生意": "bg-slate-50 text-slate-700 border-slate-200",
    };
    const typeColor = typeColors[entry.type] || "bg-slate-50 text-slate-700 border-slate-200";
    
    return `
      <div class="rounded-xl border border-slate-200 bg-white p-3">
        <div class="flex items-start justify-between gap-2">
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2 mb-1">
              <span class="text-[10px] font-semibold text-slate-500">年龄：${escapeHtml(String(entry.age))}</span>
              <span class="inline-flex rounded-full border ${typeColor} px-2 py-0.5 text-[10px] font-semibold">${escapeHtml(entry.type)}</span>
            </div>
            <div class="text-sm font-extrabold text-slate-900 truncate">${escapeHtml(entry.action)}</div>
            <div class="text-[10px] font-semibold text-slate-400 mt-0.5">${escapeHtml(entry.detail)}</div>
          </div>
          <div class="text-sm font-extrabold ${amountColor} whitespace-nowrap">${escapeHtml(formatMoney(entry.amount))}</div>
        </div>
      </div>
    `;
  };
  
  return `
    <div class="fixed inset-0 z-50 bg-white">
      <div class="mx-auto max-w-md">
        <div class="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
          <div class="flex items-center justify-between px-5 py-4">
            <div class="text-base font-extrabold text-slate-900">${escapeHtml(t("activityLog"))}</div>
            <button class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors" data-action="closeActivityLog">${escapeHtml(t("close"))}</button>
          </div>
        </div>
        <div class="px-5 pb-10 pt-4">
          <div class="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-4 mb-4">
            <div class="flex items-center justify-between mb-2">
              <div class="text-xs font-semibold text-slate-500">游戏进度</div>
              <div class="text-xs font-extrabold text-slate-900">年龄 ${escapeHtml(String(currentAge))} / ${escapeHtml(String(endAge))}</div>
            </div>
            <div class="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
              <div class="h-full bg-gradient-to-r from-emerald-500 to-emerald-600 rounded-full transition-all duration-300" style="width: ${currentProgress}%"></div>
            </div>
            <div class="mt-2 flex items-center justify-between text-[10px] font-semibold text-slate-400">
              <span>${escapeHtml(String(startAge))}</span>
              <span>${escapeHtml(String(endAge))}</span>
            </div>
          </div>
          <div class="grid gap-2">
            ${filteredEntries.length > 0 ? filteredEntries.map(entryCard).join("") : `
              <div class="rounded-xl border border-slate-200 bg-white p-4 text-center">
                <div class="text-sm font-semibold text-slate-400">暂无活动记录</div>
              </div>
            `}
          </div>
        </div>
      </div>
    </div>
  `;
}

function getCurrency() {
  try {
    return localStorage.getItem("currency") || "RM";
  } catch {
    return "RM";
  }
}

function setCurrency(currency) {
  try {
    localStorage.setItem("currency", currency);
  } catch {}
}

function renderPlayerProfileOverlay(params) {
  const isProfile = String(params?.get("pf") || "") === "1";
  if (!isProfile) return "";
  const ctx = getPlayerPhoneContext(params);
  if (!ctx) return "";
  const currentCurrency = getCurrency();
  const currencies = [
    { code: "RM", name: "MYR (RM)" },
    { code: "USD", name: "USD ($)" },
    { code: "EUR", name: "EUR (€)" },
    { code: "SGD", name: "SGD (S$)" },
  ];
  const nextCurrency = currencies.findIndex((c) => c.code === currentCurrency) + 1;
  const nextCurrencyCode = currencies[nextCurrency % currencies.length]?.code || "RM";
  
  return `
    <div class="fixed inset-0 z-50 bg-white">
      <div class="mx-auto max-w-md">
        <div class="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
          <div class="flex items-center justify-between px-5 py-4">
            <div class="text-base font-extrabold text-slate-900">${escapeHtml(t("profile"))}</div>
            <button class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors" data-action="closePlayerProfile">${escapeHtml(t("close"))}</button>
          </div>
        </div>
        <div class="px-5 pb-10 pt-6">
          <div class="flex items-center gap-4 mb-6">
            <div class="h-16 w-16 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center text-white text-xl font-extrabold">
              ${escapeHtml(ctx.displayName.charAt(0).toUpperCase())}
            </div>
            <div class="flex-1">
              <div class="text-xl font-extrabold text-slate-900">${escapeHtml(ctx.displayName)}</div>
              <div class="mt-1 text-sm font-semibold text-slate-500">年龄：${escapeHtml(ctx.age)}</div>
            </div>
          </div>
          <div class="grid gap-3">
            <div class="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-4 shadow-sm">
              <div class="text-xs font-semibold text-slate-500 mb-3">Player ID</div>
              <div class="text-base font-extrabold text-slate-900 mb-2">${escapeHtml(ctx.playerId)}</div>
              <div class="text-xs font-semibold text-slate-500 mt-3 pt-3 border-t border-slate-200">游戏名称</div>
              <div class="text-sm font-extrabold text-slate-700 mt-1">${escapeHtml(ctx.gameName)}</div>
              <div class="text-xs font-semibold text-slate-500 mt-3 pt-3 border-t border-slate-200">电话号码</div>
              <div class="text-sm font-extrabold text-slate-700 mt-1">${escapeHtml(ctx.phone)}</div>
            </div>
            <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-md transition-shadow">
              <button class="inline-flex w-full items-center gap-3 text-sm font-semibold text-slate-700 hover:text-slate-900 transition-colors" type="button" data-action="openActivityLogFromProfile">
                <span class="grid h-9 w-9 place-items-center rounded-full bg-emerald-100 text-emerald-700">⏱</span>
                <span class="flex-1 text-left">${escapeHtml(t("activityLog"))}</span>
                <span class="text-slate-400">›</span>
              </button>
            </div>
            <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-md transition-shadow">
              <button class="inline-flex w-full items-center justify-between text-sm font-semibold text-slate-700 hover:text-slate-900 transition-colors" type="button" data-action="toggleLang">
                <div class="flex items-center gap-3">
                  <span class="grid h-9 w-9 place-items-center rounded-full bg-indigo-100 text-indigo-700">🌐</span>
                  <span>${getLang() === "en" ? "Language" : "语言"}</span>
                </div>
                <span class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold">${getLang() === "en" ? "中文" : "EN"}</span>
              </button>
            </div>
            <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div class="inline-flex w-full items-center justify-between text-sm font-semibold text-slate-700">
                <div class="flex items-center gap-3">
                  <span class="grid h-9 w-9 place-items-center rounded-full bg-amber-100 text-amber-700">💰</span>
                  <span>${getLang() === "en" ? "Currency" : "货币"}</span>
                </div>
                <span class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold">${escapeHtml(currentCurrency)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderPlayerOverlays(params) {
  return `${renderPlayerActivityLogOverlay(params)}${renderPlayerProfileOverlay(params)}`;
}

function renderPhoneFrame(content) {
  const style = getPhoneStyle();
  const isAndroid = style === "android";
  const deviceCls = isAndroid ? "md:rounded-[32px]" : "md:rounded-[44px]";
  const browser = getBrowserChrome();
  const notch = isAndroid
    ? `<div class="hidden md:block absolute left-1/2 top-5 h-3 w-3 -translate-x-1/2 rounded-full bg-black/80"></div>`
    : `<div class="hidden md:block absolute left-1/2 top-3 h-7 w-40 -translate-x-1/2 rounded-full bg-black/85"></div>`;

  const styleBtn = (id, label) => {
    const active = style === id;
    const cls = active
      ? "bg-slate-900 text-white"
      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50";
    return `<button class="w-full rounded-xl px-3 py-2 text-xs font-semibold ${cls}" data-action="setPhoneStyle" data-style="${escapeHtml(id)}">${escapeHtml(label)}</button>`;
  };

  const browserBtn = (id, label) => {
    const active = browser === id;
    const cls = active
      ? "bg-slate-900 text-white"
      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50";
    return `<button class="w-full rounded-xl px-3 py-2 text-xs font-semibold ${cls}" data-action="setBrowserChrome" data-browser="${escapeHtml(id)}">${escapeHtml(label)}</button>`;
  };

  const chromeTopPx = browser === "none" ? 0 : browser === "chrome" ? 56 : 50;
  const chromeBottomPx = browser === "none" ? 0 : browser === "chrome" ? 64 : 56;
  const browserTop =
    browser === "none"
      ? ""
      : browser === "chrome"
        ? `
          <div class="hidden md:block absolute inset-x-0 top-0 z-40 h-14 bg-slate-50/95 backdrop-blur ring-1 ring-black/5">
            <div class="flex h-full items-center gap-2 px-3">
              <div class="h-9 flex-1 rounded-2xl border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-600 grid place-items-center">chrome://demo</div>
              <div class="grid h-9 w-9 place-items-center rounded-2xl border border-slate-200 bg-white text-slate-600 text-xs font-extrabold">⋮</div>
            </div>
          </div>
        `
        : `
          <div class="hidden md:block absolute inset-x-0 top-0 z-40 h-[50px] bg-slate-50/95 backdrop-blur ring-1 ring-black/5">
            <div class="flex h-full items-center gap-2 px-3">
              <div class="grid h-9 w-9 place-items-center rounded-2xl border border-slate-200 bg-white text-slate-600 text-xs font-extrabold">aA</div>
              <div class="h-9 flex-1 rounded-2xl border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-600 grid place-items-center">safari://demo</div>
              <div class="grid h-9 w-9 place-items-center rounded-2xl border border-slate-200 bg-white text-slate-600 text-xs font-extrabold">⤴︎</div>
            </div>
          </div>
        `;

  const browserBottom =
    browser === "none"
      ? ""
      : browser === "chrome"
        ? `
          <div class="hidden md:block absolute inset-x-0 bottom-0 z-40 h-16 bg-slate-50/95 backdrop-blur ring-1 ring-black/5">
            <div class="flex h-full items-center justify-around px-4 text-slate-600">
              <div class="text-xl">‹</div>
              <div class="text-xl">›</div>
              <div class="text-xl">⌂</div>
              <div class="text-xl">⟳</div>
            </div>
          </div>
        `
        : `
          <div class="hidden md:block absolute inset-x-0 bottom-0 z-40 h-14 bg-slate-50/95 backdrop-blur ring-1 ring-black/5">
            <div class="flex h-full items-center justify-around px-4 text-slate-600">
              <div class="text-xl">‹</div>
              <div class="text-xl">›</div>
              <div class="text-xl">⇪</div>
              <div class="text-xl">📖</div>
              <div class="text-xl">▢</div>
            </div>
          </div>
        `;

  return `
    <div class="min-h-screen bg-white md:bg-slate-200 md:flex md:items-center md:justify-center md:gap-6 md:p-8">
      <div class="hidden md:block w-44 shrink-0">
        <div class="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <button class="mb-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50" data-action="go" data-path="/player/login">Back to Login</button>
          <button class="mb-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50" data-action="go" data-path="/dashboard">Back to Dashboard</button>
          <div class="px-1 pb-2 text-xs font-extrabold text-slate-700">Phone style</div>
          <div class="grid gap-2">
            ${styleBtn("iphone", "iPhone")}
            ${styleBtn("android", "Android")}
          </div>
          <div class="mt-4 px-1 pb-2 text-xs font-extrabold text-slate-700">Browser</div>
          <div class="grid gap-2">
            ${browserBtn("none", "None")}
            ${browserBtn("safari", "Safari")}
            ${browserBtn("chrome", "Chrome")}
          </div>
        </div>
      </div>

      <div class="relative min-h-screen bg-white md:min-h-0 md:h-[760px] md:w-[360px] ${deviceCls} md:shadow-2xl md:ring-1 md:ring-black/10 md:overflow-hidden md:scale-90 md:origin-center">
        ${notch}
        <div class="hidden md:flex absolute left-8 top-4 items-center gap-2 text-[11px] font-semibold text-white/90">
          <span>9:41</span>
        </div>
        <div class="hidden md:flex absolute right-8 top-4 items-center gap-2 text-[11px] font-semibold text-white/90">
          <span>▮▮▮</span>
          <span>⌁</span>
          <span>▭</span>
        </div>
        ${browserTop}
        <div class="h-full overflow-hidden" style="padding-top:${chromeTopPx}px;padding-bottom:${chromeBottomPx}px;">${content}</div>
        ${browserBottom}
      </div>
    </div>
  `;
}

function playerPhoneShell(params, { title, body, activeNav, additionalOverlays = "" }) {
  const u = getSessionPlayer();
  if (!u) {
    navigate("/player/login");
    return "";
  }

  const phone = String(params?.get("phone") || u.phone || "").trim();
  const displayName = String(u.name || "姓名");
  const age = String(state.admin?.game?.config?.startingAge || 35);
  const quickBuyModal = renderQuickBuyModal(params);
  const overlays = renderPlayerOverlays(params);

  const icons = {
    home: `<svg viewBox="0 0 24 24" class="h-5 w-5"><path fill="currentColor" d="M12 3l9 8h-3v9h-5v-6H11v6H6v-9H3l9-8z"/></svg>`,
    assets: `<svg viewBox="0 0 24 24" class="h-5 w-5"><path fill="currentColor" d="M4 6h16v12H4V6zm2 2v8h12V8H6z"/></svg>`,
    invest: `<svg viewBox="0 0 24 24" class="h-5 w-5"><path fill="currentColor" d="M4 19h16v2H4v-2zm2-2V3h2v14H6zm5 0V7h2v10h-2zm5 0V11h2v6h-2z"/></svg>`,
    stocks: `<svg viewBox="0 0 24 24" class="h-5 w-5"><path fill="currentColor" d="M4 17l5-5 4 4 7-8 2 2-9 10-4-4-3 3-2-2z"/></svg>`,
    scan: `<svg viewBox="0 0 24 24" class="h-6 w-6"><path fill="currentColor" d="M7 3H3v4h2V5h2V3zm14 0h-4v2h2v2h2V3zM5 19v-2H3v4h4v-2H5zm16-2h-2v2h-2v2h4v-4zm-6-9H9v2h6V8zm2 4H7v2h10v-2z"/></svg>`,
  };

  const navBtn = (label, iconSvg, path, isActive) => {
    const cls = isActive ? "text-emerald-700" : "text-slate-400";
    return `
      <button class="grid place-items-center gap-1" data-action="go" data-path="${escapeHtml(path)}">
        <span class="${cls}">${iconSvg}</span>
        <span class="text-[11px] font-semibold ${cls}">${escapeHtml(label)}</span>
      </button>
    `;
  };

  return renderPhoneFrame(`
    <div class="relative h-full">
      <div class="h-full overflow-y-auto">
        <div class="mx-auto max-w-md">
          <div class="px-5 pt-8 md:pt-12">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                ${title ? `<div class="truncate text-3xl font-extrabold tracking-tight text-slate-900">${escapeHtml(title)}</div>` : ""}
              </div>
              <button class="flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity" type="button" data-action="openPlayerProfile">
                <div class="h-10 w-10 rounded-full bg-slate-200"></div>
                <div class="text-right">
                  <div class="text-sm font-bold text-slate-900">${escapeHtml(displayName)}</div>
                  <div class="text-xs text-slate-500">年龄：${escapeHtml(age)}</div>
                </div>
              </button>
            </div>
          </div>

          <div class="px-5 pb-32 pt-4">
            ${body}
          </div>
        </div>
      </div>

      <div class="absolute inset-x-0 bottom-0">
        <div class="mx-auto max-w-md px-5 pb-5">
          <div class="relative rounded-[28px] bg-white/85 px-4 py-3 shadow-[0_-12px_30px_rgba(0,0,0,0.10)] ring-1 ring-black/5 backdrop-blur-xl">
            <div class="grid grid-cols-5 items-end text-center">
              ${navBtn(t("home"), icons.home, `/player/home?phone=${encodeURIComponent(phone)}`, activeNav === "home")}
              ${navBtn(t("assets"), icons.assets, `/player/assets?phone=${encodeURIComponent(phone)}`, activeNav === "assets")}
              <button class="-mt-10 grid place-items-center" type="button" data-action="openQuickBuy">
                <div class="grid h-16 w-16 place-items-center rounded-full bg-emerald-700 text-white shadow-[0_16px_30px_rgba(5,150,105,0.45)] ring-8 ring-white/80">
                  ${icons.scan}
                </div>
              </button>
              ${navBtn(t("invest"), icons.invest, `/player/invest?phone=${encodeURIComponent(phone)}`, activeNav === "invest")}
              ${navBtn(t("stocks"), icons.stocks, `/player/stocks?phone=${encodeURIComponent(phone)}`, activeNav === "stocks")}
            </div>
          </div>
        </div>
      </div>

        ${quickBuyModal}
        ${overlays}
        ${additionalOverlays}
      </div>
    `);
}

function pageAdminRank(params) {
  if (!requireNormalOrCoreAdmin()) return "";

  const updatedAt = new Date().toISOString();
  const players = Array.isArray(state.admin.players) ? state.admin.players.slice() : [];

  const passiveRank = players
    .slice()
    .sort((a, b) => Number(b.passiveIncomeRatio || 0) - Number(a.passiveIncomeRatio || 0))
    .map((p, idx) => [String(idx + 1), String(p.name || ""), `${Number(p.passiveIncomeRatio || 0).toFixed(2)}%`, String(p.passiveIncome || 0)]);

  const happyRank = players
    .slice()
    .sort((a, b) => Number(b.happinessIndex || 0) - Number(a.happinessIndex || 0))
    .map((p, idx) => [String(idx + 1), String(p.name || ""), String(p.cash || 0), String(p.happinessIndex || 0)]);

  const content = `
    <div class="grid gap-6">
      <div class="flex items-center justify-between">
        <div>
          <div class="text-2xl font-extrabold text-white">Player Rankings</div>
          <div class="mt-1 text-xs text-slate-400">最后更新时间: ${escapeHtml(formatClock(updatedAt))}</div>
        </div>
        <div class="flex items-center gap-2">
          <div class="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></div>
          <span class="text-xs font-semibold text-slate-300">Live</span>
        </div>
      </div>
      <div class="grid gap-6 md:grid-cols-2">
        <div class="rounded-2xl border border-white/10 bg-gradient-to-br from-blue-900/30 to-indigo-900/30 p-6 shadow-xl">
          ${leaderboardTable({
            title: "被动收入比例排名",
            accent: "#3b82f6",
            columns: ["排名", "玩家", "被动收入比例", "被动收入"],
            rows: passiveRank,
          })}
        </div>
        <div class="rounded-2xl border border-white/10 bg-gradient-to-br from-emerald-900/30 to-teal-900/30 p-6 shadow-xl">
          ${leaderboardTable({
            title: "幸福指数排名",
            accent: "#22c55e",
            columns: ["排名", "玩家", "现金", "幸福指数"],
            rows: happyRank,
          })}
        </div>
      </div>
      <div>
        <button class="rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors" data-action="go" data-path="/admin/live">← Back</button>
      </div>
    </div>
  `;

  return adminShell({ title: "Rankings", content, active: "live" });
}

function pageAdminStock(params) {
  if (!requireNormalOrCoreAdmin()) return "";

  const symbol = String(params?.get("symbol") || "TECH").toUpperCase();
  const stockNames = {
    "TECH": "Technology Index",
    "REAL": "Real Estate Trust",
    "ENERGY": "Energy Sector Fund",
    "HEALTH": "Healthcare ETF",
    "FINANCE": "Financial Services",
    "COMMODITY": "Commodities Index",
    "GROWTH": "Growth Stock Fund",
    "DIVIDEND": "Dividend Yield Fund",
    "EMERGING": "Emerging Markets",
    "BLUE": "Blue Chip Index",
    // Legacy support
    "BTC": "Bitcoin",
    "KLSI": "KLSI",
    "GOLD": "Gold",
    "SNP500": "S&P 500",
  };
  const stockName = stockNames[symbol] || symbol;
  
  // Get stock data from state if available
  const stockFromState = state.admin?.stocks?.[symbol];
  let priceHistory = [];
  
  if (stockFromState && Array.isArray(stockFromState.series) && stockFromState.series.length > 0) {
    // Use actual stock data from state
    priceHistory = stockFromState.series.slice(-360); // Last 360 points
  } else {
    // Generate fallback data
    const basePrices = {
      "TECH": 150,
      "REAL": 85,
      "ENERGY": 120,
      "HEALTH": 200,
      "FINANCE": 75,
      "COMMODITY": 110,
      "GROWTH": 180,
      "DIVIDEND": 95,
      "EMERGING": 140,
      "BLUE": 250,
      // Legacy support
      "BTC": 1300,
      "KLSI": 109,
      "GOLD": 101,
      "SNP500": 1000,
    };
    const basePrice = basePrices[symbol] || 100;
    priceHistory = Array.from({ length: 360 }, (_, i) => {
      const trend = (i / 360) * 20; // Upward trend
      const variation = Math.sin(i / 15) * 5 + Math.cos(i / 25) * 3;
      const noise = (Math.random() - 0.5) * 3;
      return basePrice + trend + variation + noise;
    });
  }
  
  const currentPrice = Number(priceHistory[priceHistory.length - 1]);
  const previousPrice = Number(priceHistory[priceHistory.length - 50]);
  const change = currentPrice - previousPrice;
  const changePct = ((change / previousPrice) * 100).toFixed(2);
  const isPositive = change >= 0;
  
  // Normalize prices for graph (0-200 height)
  const minPrice = Math.min(...priceHistory);
  const maxPrice = Math.max(...priceHistory);
  const priceRange = maxPrice - minPrice || 1;
  const normalizedPoints = priceHistory.map((p, i) => {
    const y = 200 - ((p - minPrice) / priceRange) * 180 - 10; // Leave 10px margin
    return `${i},${y}`;
  }).join(" ");
  
  const areaPath = `M 0,200 L ${normalizedPoints.split(" ").map((p, i) => i === 0 ? p.split(",")[1] : p).join(" L ")} L ${priceHistory.length - 1},200 Z`;
  const lastPoint = normalizedPoints.split(" ").pop().split(",");

  const content = `
    <div class="grid gap-6">
      <div class="rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 p-8 shadow-2xl">
        <div class="mb-6 flex items-start justify-between">
          <div>
            <div class="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">${escapeHtml(symbol)}</div>
            <div class="text-2xl font-extrabold text-white">${escapeHtml(stockName)}</div>
          </div>
          <button class="rounded-xl border border-white/10 bg-white/5 p-2.5 hover:bg-white/10 transition-colors" data-action="go" data-path="/admin/live">
            <svg class="h-5 w-5 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
            </svg>
          </button>
        </div>
        
        <div class="mb-6">
          <div class="text-5xl font-extrabold text-white mb-2">RM ${escapeHtml(currentPrice.toFixed(2))}</div>
          <div class="flex items-center gap-2">
            <div class="flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${isPositive ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"}">
              <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="${isPositive ? "M5 15l7-7 7 7" : "M19 9l-7 7-7-7"}"></path>
              </svg>
              <span class="text-sm font-bold">${isPositive ? "+" : ""}${escapeHtml(changePct)}%</span>
            </div>
            <div class="text-xs text-slate-400">vs previous period</div>
          </div>
        </div>
        
        <div class="relative h-80 w-full rounded-xl border border-white/10 bg-slate-950/50 p-6 overflow-hidden">
          <div class="absolute inset-0 flex items-center justify-center">
            <div class="text-xs font-semibold text-slate-700">Stock Price</div>
          </div>
          <svg class="h-full w-full relative z-10" viewBox="0 0 360 200" preserveAspectRatio="none">
            <defs>
              <linearGradient id="gradient-${symbol}" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" style="stop-color:#22c55e;stop-opacity:0.4" />
                <stop offset="50%" style="stop-color:#22c55e;stop-opacity:0.2" />
                <stop offset="100%" style="stop-color:#22c55e;stop-opacity:0.05" />
              </linearGradient>
            </defs>
            <!-- Grid lines -->
            <g stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="2,2">
              ${Array.from({ length: 5 }).map((_, i) => {
                const y = (i + 1) * 40;
                return `<line x1="0" y1="${y}" x2="360" y2="${y}" />`;
              }).join("")}
            </g>
            <!-- Area fill -->
            <path
              d="${areaPath}"
              fill="url(#gradient-${symbol})"
            />
            <!-- Line -->
            <polyline
              points="${normalizedPoints}"
              fill="none"
              stroke="#22c55e"
              stroke-width="3"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <!-- Last point highlight -->
            <circle
              cx="${lastPoint[0]}"
              cy="${lastPoint[1]}"
              r="5"
              fill="#22c55e"
              stroke="#0f172a"
              stroke-width="3"
            />
            <circle
              cx="${lastPoint[0]}"
              cy="${lastPoint[1]}"
              r="8"
              fill="#22c55e"
              opacity="0.2"
            />
          </svg>
        </div>
        
        <div class="mt-6 grid grid-cols-3 gap-4">
          <div class="rounded-xl border border-white/10 bg-white/5 p-4">
            <div class="text-xs font-semibold text-slate-400 mb-1">24h High</div>
            <div class="text-lg font-extrabold text-white">RM ${escapeHtml(maxPrice.toFixed(2))}</div>
          </div>
          <div class="rounded-xl border border-white/10 bg-white/5 p-4">
            <div class="text-xs font-semibold text-slate-400 mb-1">24h Low</div>
            <div class="text-lg font-extrabold text-white">RM ${escapeHtml(minPrice.toFixed(2))}</div>
          </div>
          <div class="rounded-xl border border-white/10 bg-white/5 p-4">
            <div class="text-xs font-semibold text-slate-400 mb-1">Range</div>
            <div class="text-lg font-extrabold text-white">${escapeHtml(((maxPrice - minPrice) / minPrice * 100).toFixed(2))}%</div>
          </div>
        </div>
      </div>
    </div>
  `;

  return adminShell({ title: `${stockName} Price`, content, active: "live" });
}

function pageAdminAllStocks(params) {
  if (!requireNormalOrCoreAdmin()) return "";

  const stocks = ["BTC", "KLSI", "GOLD", "SNP500"];
  const stockNames = {
    "BTC": "Bitcoin",
    "KLSI": "KLSI",
    "GOLD": "Gold",
    "SNP500": "S&P 500",
  };

  const stockCard = (symbol) => {
    const basePrices = {
      "BTC": 1300,
      "KLSI": 109,
      "GOLD": 101,
      "SNP500": 1000,
    };
    const basePrice = basePrices[symbol] || 100;
    
    // Generate price history
    const priceHistory = Array.from({ length: 200 }, (_, i) => {
      const trend = (i / 200) * 10;
      const variation = Math.sin(i / 12) * 3 + Math.cos(i / 20) * 2;
      const noise = (Math.random() - 0.5) * 2;
      return basePrice + trend + variation + noise;
    });
    
    const currentPrice = Number(priceHistory[priceHistory.length - 1]);
    const previousPrice = Number(priceHistory[priceHistory.length - 30]);
    const change = currentPrice - previousPrice;
    const changePct = ((change / previousPrice) * 100).toFixed(2);
    const isPositive = change >= 0;
    
    // Normalize for graph
    const minPrice = Math.min(...priceHistory);
    const maxPrice = Math.max(...priceHistory);
    const priceRange = maxPrice - minPrice || 1;
    const normalizedPoints = priceHistory.map((p, i) => {
      const y = 100 - ((p - minPrice) / priceRange) * 80 - 10;
      return `${i},${y}`;
    }).join(" ");
    
    const areaPath = `M 0,100 L ${normalizedPoints.split(" ").map((p, i) => i === 0 ? p.split(",")[1] : p).join(" L ")} L ${priceHistory.length - 1},100 Z`;
    const lastPoint = normalizedPoints.split(" ").pop().split(",");
    
    return `
      <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div class="mb-3">
          <div class="text-sm font-semibold text-slate-500">${escapeHtml(symbol)} | ${escapeHtml(stockNames[symbol] || symbol)}</div>
        </div>
        <div class="mb-3">
          <div class="text-xl font-extrabold text-slate-900">RM ${escapeHtml(currentPrice.toFixed(2))}</div>
          <div class="text-sm font-semibold ${isPositive ? "text-emerald-600" : "text-rose-600"}">
            (${isPositive ? "+" : ""}${escapeHtml(changePct)}%)
          </div>
        </div>
        <div class="relative h-40 w-full rounded-lg bg-slate-50 p-3">
          <svg class="h-full w-full" viewBox="0 0 200 100" preserveAspectRatio="none">
            <defs>
              <linearGradient id="gradient-all-${symbol}" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" style="stop-color:#3b82f6;stop-opacity:0.3" />
                <stop offset="100%" style="stop-color:#3b82f6;stop-opacity:0.05" />
              </linearGradient>
            </defs>
            <path
              d="${areaPath}"
              fill="url(#gradient-all-${symbol})"
            />
            <polyline
              points="${normalizedPoints}"
              fill="none"
              stroke="#3b82f6"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <circle
              cx="${lastPoint[0]}"
              cy="${lastPoint[1]}"
              r="3"
              fill="#3b82f6"
              stroke="white"
              stroke-width="1.5"
            />
          </svg>
        </div>
        <div class="mt-2 text-xs font-semibold text-slate-400">Stock Price</div>
      </div>
    `;
  };

  const content = `
    <div class="grid gap-4 max-h-[calc(100vh-200px)] overflow-y-auto">
      <div class="text-center text-xs text-slate-400 mb-2">All Stock Prices</div>
      <div class="grid gap-4 md:grid-cols-2">
        ${stocks.map(stockCard).join("")}
      </div>
      <div>
        <button class="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10" data-action="go" data-path="/admin/live">Back</button>
      </div>
    </div>
  `;

  return adminShell({ title: "All Stock Prices", content, active: "live" });
}

function adminPlaceholderPage({ title, subtitle }) {
  return `
    <div class="grid gap-4">
      <div class="rounded-2xl border border-white/10 bg-white/5 p-6">
        <div class="text-xl font-bold">${escapeHtml(title)}</div>
        <div class="mt-2 text-sm text-slate-300">${escapeHtml(subtitle)}</div>
        <div class="mt-4 flex flex-wrap gap-2">
          <button class="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="go" data-path="/admin/live">Go Current Game</button>
          <button class="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500" data-action="go" data-path="/admin/setup">Setup Game</button>
        </div>
      </div>
    </div>
  `;
}

function pageAdminGames(params) {
  if (!requireNormalOrCoreAdmin()) return "";

  const role = getSessionRole();
  const normalAdmin = getNormalAdmin();
  const adminId = normalAdmin?.id || null;
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  const all = Array.isArray(state.platform.games) ? state.platform.games.slice() : [];
  const games =
    role === "core"
      ? all
      : all.filter((g) => (g.startedBy && g.startedBy.adminId ? g.startedBy.adminId === adminId : false));

  const thisYearGames = games.filter((g) => {
    try {
      return new Date(g.createdAt).getFullYear() === year;
    } catch {
      return false;
    }
  });

  const thisMonthGames = thisYearGames.filter((g) => {
    try {
      return new Date(g.createdAt).getMonth() === month;
    } catch {
      return false;
    }
  });

  const months = Array.from({ length: 12 }, (_, i) => i);
  const counts = months.map((m) => thisYearGames.filter((g) => new Date(g.createdAt).getMonth() === m).length);

  const max = Math.max(1, ...counts);
  const w = 720;
  const h = 180;
  const pad = 16;
  const points = counts
    .map((c, i) => {
      const x = pad + (i / 11) * (w - pad * 2);
      const y = pad + (1 - c / max) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const chart = `
    <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
      <div class="flex items-center justify-between gap-3">
        <div>
          <div class="text-sm font-extrabold">Game plays this year</div>
          <div class="mt-1 text-xs text-slate-300">Monthly count (Jan–Dec)</div>
        </div>
        <div class="rounded-xl border border-white/10 bg-slate-950/40 px-3 py-2 text-xs font-semibold text-slate-200">${escapeHtml(String(year))}</div>
      </div>
      <div class="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-slate-950/40 p-4">
        <svg viewBox="0 0 ${w} ${h}" class="h-44 w-full">
          <defs>
            <linearGradient id="lineFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stop-color="#6366f1" stop-opacity="0.28" />
              <stop offset="100%" stop-color="#6366f1" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path d="M ${points}" fill="none" stroke="#818cf8" stroke-width="3" />
          <path d="M ${points} L ${w - pad} ${h - pad} L ${pad} ${h - pad} Z" fill="url(#lineFill)" />
        </svg>
        <div class="mt-2 grid grid-cols-6 gap-2 text-[10px] font-semibold text-slate-400 md:grid-cols-12">
          ${months
            .map(
              (m) => `<div class="text-center">${escapeHtml(
                new Date(year, m, 1).toLocaleString(undefined, { month: "short" }),
              )}</div>`,
            )
            .join("")}
        </div>
      </div>
    </div>
  `;

  const kpis = `
    <div class="grid gap-3 sm:grid-cols-2">
      <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
        <div class="text-xs font-semibold text-slate-300">Games started this month</div>
        <div class="mt-2 text-3xl font-extrabold text-white">${escapeHtml(String(thisMonthGames.length))}</div>
      </div>
      <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
        <div class="text-xs font-semibold text-slate-300">Games started this year</div>
        <div class="mt-2 text-3xl font-extrabold text-white">${escapeHtml(String(thisYearGames.length))}</div>
      </div>
    </div>
  `;

  const sorted = games
    .slice()
    .sort((a, b) => {
      try {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      } catch {
        return 0;
      }
    });

  const selectedGameId = params?.get("game") || "";
  const selectedPlayerId = params?.get("player") || "";
  const selectedPlayerTab = params?.get("ptab") || "actions";
  const selectedPlayerAge = params?.get("age") || "35";
  const selectedGame = selectedGameId ? sorted.find((g) => g.id === selectedGameId) || null : null;
  const selectedPlayer =
    selectedGame && selectedPlayerId
      ? (Array.isArray(selectedGame.players) ? selectedGame.players : []).find((p) => p.id === selectedPlayerId) || null
      : null;

  const head = `
    <tr>
      <th class="px-4 py-3">Created</th>
      <th class="px-4 py-3">Game Code</th>
      <th class="px-4 py-3">Max Players</th>
      ${role === "core" ? `<th class="px-4 py-3">Started By</th>` : ""}
    </tr>
  `;

  const rows = sorted
    .map((g) => {
      const startedBy = g.startedBy?.adminName || "—";
      const cols = role === "core" ? 4 : 3;
      const cellBtn = (inner) =>
        `<button class="flex w-full items-center gap-3 text-left" data-action="openGame" data-id="${escapeHtml(g.id)}">${inner}</button>`;
      return `
        <tr class="border-t border-white/10 hover:bg-white/5">
          <td class="px-4 py-3 text-sm text-slate-100">${cellBtn(
            `<div class=\"grid gap-0.5\"><div>${escapeHtml(formatDate(g.createdAt))}</div><div class=\"text-xs text-slate-400\">${escapeHtml(g.name || "Game")}</div></div>`,
          )}</td>
          <td class="px-4 py-3 text-sm font-extrabold tracking-wider text-slate-100">${cellBtn(escapeHtml(g.code))}</td>
          <td class="px-4 py-3 text-sm text-slate-100">${cellBtn(escapeHtml(String(g.maxPlayers || 0)))}</td>
          ${
            cols === 4
              ? `<td class="px-4 py-3 text-sm text-slate-200">${cellBtn(escapeHtml(startedBy))}</td>`
              : ""
          }
        </tr>
      `;
    })
    .join("\n");

  const table = `
    <div class="overflow-hidden rounded-2xl border border-white/10 bg-white/5">
      <div class="flex items-center justify-between gap-3 px-5 py-4">
        <div>
          <div class="text-lg font-extrabold tracking-tight">Game List</div>
          <div class="mt-1 text-xs text-slate-300">${escapeHtml(String(sorted.length))} games</div>
        </div>
        <button class="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500" data-action="go" data-path="/admin/setup">Create Room</button>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left">
          <thead class="bg-white/5 text-xs font-semibold text-slate-300">
            ${head}
          </thead>
          <tbody>
            ${rows || ""}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const resolveLabel = (list, id) => (Array.isArray(list) ? list.find((x) => x.id === id)?.label || id : id);

  const gameModal = selectedGame
    ? (() => {
        const cfg = selectedGame.config || {};
        const players = Array.isArray(selectedGame.players) ? selectedGame.players : [];
        const maxPlayers = Math.max(0, Number(selectedGame.maxPlayers || 0));
        const targetCount = Math.max(players.length, maxPlayers);
        const filledPlayers = players.slice();
        for (let i = filledPlayers.length; i < targetCount; i += 1) {
          const idx = i + 1;
          filledPlayers.push({
            id: `dmy_${selectedGame.id}_${idx}`,
            name: `Player ${idx}`,
            cash: 8000 + idx * 350,
            passiveIncome: 400 + idx * 120,
            passiveIncomeRatio: Math.round((8 + idx * 1.6) * 100) / 100,
            happinessIndex: 45 + (idx * 7) % 55,
            assetsValue: 3000 + idx * 520,
            totalValue: 11000 + idx * 870,
            joinedAt: selectedGame.createdAt,
          });
        }
        const eventLabel = resolveLabel(state.admin.game.options?.eventSets, cfg.eventSetId);
        const stockLabel = resolveLabel(state.admin.game.options?.stockSets, cfg.stockSetId);
        const startedBy = selectedGame.startedBy?.adminName || "—";

        const playerRows = filledPlayers
          .map(
            (p, index) => {
              const playerId = p.id || `player_${index}`;
              return `
              <button class="flex w-full items-center justify-between rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-left hover:bg-white/5" data-action="openPlayerDetails" data-player-id="${escapeHtml(playerId)}" data-game-id="${escapeHtml(selectedGame.id)}">
                <div>
                  <div class="text-sm font-semibold text-slate-100">${escapeHtml(p.name || p.id)}</div>
                  <div class="mt-1 text-xs text-slate-400">Joined: ${escapeHtml(formatDate(p.joinedAt))}</div>
                </div>
                <div class="text-xs font-semibold text-slate-300">View Details</div>
              </button>
            `;
            }
          )
          .join("");

        return `
          <div class="fixed inset-0 z-50">
            <div class="absolute inset-0 bg-black/60" data-action="closeGame"></div>
            <div class="absolute inset-0 grid place-items-center p-4 pointer-events-none">
              <div class="h-[80vh] w-[80vw] max-w-6xl overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-2xl pointer-events-auto">
                <div class="flex items-center justify-between gap-3 border-b border-white/10 bg-white/5 px-5 py-4">
                  <div>
                    <div class="text-lg font-extrabold">Game Details</div>
                    <div class="mt-1 text-xs text-slate-300">${escapeHtml(selectedGame.code)} • ${escapeHtml(formatDate(selectedGame.createdAt))}</div>
                  </div>
                  <button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="closeGame">Close</button>
                </div>

                <div class="grid h-[calc(80vh-64px)] gap-4 overflow-y-auto p-5">
                  <div class="grid gap-3 sm:grid-cols-2">
                    <div class="rounded-2xl border border-white/10 bg-white/5 p-4">
                      <div class="text-xs font-semibold text-slate-300">Started By</div>
                      <div class="mt-2 text-sm font-bold text-slate-100">${escapeHtml(startedBy)}</div>
                    </div>
                    <div class="rounded-2xl border border-white/10 bg-white/5 p-4">
                      <div class="text-xs font-semibold text-slate-300">Max Players</div>
                      <div class="mt-2 text-sm font-bold text-slate-100">${escapeHtml(String(selectedGame.maxPlayers || 0))}</div>
                    </div>
                    <div class="rounded-2xl border border-white/10 bg-white/5 p-4">
                      <div class="text-xs font-semibold text-slate-300">Event Set</div>
                      <div class="mt-2 text-sm font-bold text-slate-100">${escapeHtml(eventLabel || "—")}</div>
                    </div>
                    <div class="rounded-2xl border border-white/10 bg-white/5 p-4">
                      <div class="text-xs font-semibold text-slate-300">Stock Set</div>
                      <div class="mt-2 text-sm font-bold text-slate-100">${escapeHtml(stockLabel || "—")}</div>
                    </div>
                  </div>

                  <div>
                    <div class="mb-2 flex items-end justify-between">
                      <div>
                        <div class="text-sm font-extrabold">Players</div>
                        <div class="mt-1 text-xs text-slate-300">${escapeHtml(String(filledPlayers.length))} players</div>
                      </div>
                    </div>
                    <div class="grid max-h-[38vh] gap-2 overflow-y-auto pr-1">
                      ${playerRows || `<div class="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-slate-200">No players recorded yet.</div>`}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        `;
      })()
    : "";

  // Get players from selected game if available
  let gamePlayers = [];
  if (selectedGameId) {
    const game = sorted.find((g) => String(g.id || "") === selectedGameId);
    if (game) {
      gamePlayers = Array.isArray(game.players) ? game.players : [];
    }
  }
  
  // Use the same player details modal
  const playerDetailsModal = renderPlayerDetailsModal(selectedPlayerId, gamePlayers.length > 0 ? gamePlayers : state.admin.players || []);
  
  const playerModal = ""; // Keep for backward compatibility but not used

  const content = `
    <div class="grid gap-4">
      ${kpis}
      ${chart}
      ${table}
    </div>
    ${gameModal}
    ${playerModal}
  `;

  return adminShell({ title: "Game List", content, active: "games", additionalOverlays: playerDetailsModal });
}

function pageAdminPackages(params) {
  if (!requireNormalOrCoreAdmin()) return "";

  const selectedPkgId = params?.get("pkg") || "";
  const selectedBand = params?.get("band") || "25-40";
  const selectType = params?.get("select") || ""; // "event" or "stock"
  const peek = params?.get("peek") || "";
  const eventSets = Array.isArray(state.admin.game.options?.eventSets) ? state.admin.game.options.eventSets : [];
  const stockSets = Array.isArray(state.admin.game.options?.stockSets) ? state.admin.game.options.stockSets : [];

  const getLabel = (list, id) => (Array.isArray(list) ? list.find((x) => x.id === id)?.label || id : id);
  const fmtMoney = (n) => {
    const v = Number(n || 0);
    return `RM ${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Use stored packages or generate default ones
  let packages = Array.isArray(state.admin?.packages) && state.admin.packages.length > 0
    ? state.admin.packages
    : Array.from({ length: 20 }).map((_, i) => {
        const idx = i + 1;
        const eventSetId = eventSets[idx % Math.max(1, eventSets.length)]?.id || (eventSets[0]?.id || "evt_default");
        const stockSetId = stockSets[idx % Math.max(1, stockSets.length)]?.id || (stockSets[0]?.id || "stk_default");
        return {
          id: `pkg_${idx}`,
          name: `Package ${idx}`,
          eventSetId,
          stockSetId,
        };
      });

  const selectedPkg = selectedPkgId ? packages.find((p) => p.id === selectedPkgId) || null : null;

  const card = (p) => {
    const statusMap = state.admin?.packageStatus && typeof state.admin.packageStatus === "object" ? state.admin.packageStatus : {};
    const isLive = statusMap[p.id] === undefined ? true : Boolean(statusMap[p.id]);
    const eventLabel = getLabel(eventSets, p.eventSetId);
    // Handle both old format (single stockSetId) and new format (array of stockSetIds)
    const currentStockSetIds = Array.isArray(p.stockSetIds) ? p.stockSetIds : (p.stockSetId ? [p.stockSetId] : []);
    const stockLabels = currentStockSetIds.map(id => getLabel(stockSets, id)).filter(Boolean);
    const stockLabel = stockLabels.length > 0 ? stockLabels.join(", ") : (getLabel(stockSets, p.stockSetId) || "—");
    const pillBase = "rounded-xl border px-3 py-2 text-[10px] font-extrabold uppercase tracking-wide";
    const pillCls = isLive
      ? `${pillBase} border-emerald-500/30 bg-emerald-500/15 text-emerald-200`
      : `${pillBase} border-white/10 bg-white/5 text-slate-300`;
    const pill = `<div class="${pillCls}">${isLive ? "Live" : "Disabled"}</div>`;
    const cardCls = isLive
      ? "group rounded-2xl border border-white/10 bg-white/5 p-5 text-left hover:bg-white/10 cursor-pointer"
      : "group rounded-2xl border border-white/10 bg-white/5 p-5 text-left opacity-60 cursor-pointer";
    return `
      <button class="${cardCls} w-full text-left" data-action="openPackagePopup" data-id="${escapeHtml(p.id)}">
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="text-lg font-extrabold tracking-tight text-white">${escapeHtml(p.name)}</div>
            <div class="mt-1 text-xs text-slate-300">ID: ${escapeHtml(p.id)}</div>
          </div>
          ${pill}
        </div>
        <div class="mt-4 grid gap-2">
          <div class="rounded-xl border border-white/10 bg-slate-950/40 p-3" onclick="event.stopPropagation()">
            <div class="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Event Set</div>
            <div class="mt-1 text-sm font-semibold text-slate-100">
              <span>${escapeHtml(eventLabel || "—")}</span>
            </div>
          </div>
          <div class="rounded-xl border border-white/10 bg-slate-950/40 p-3" onclick="event.stopPropagation()">
            <div class="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Stock Set</div>
            <div class="mt-1 text-sm font-semibold text-slate-100">
              <span>${escapeHtml(stockLabel || "—")}</span>
            </div>
          </div>
        </div>
        <div class="mt-4 text-xs font-semibold text-slate-300 group-hover:text-slate-100 transition-colors">View details →</div>
      </button>
    `;
  };

  const bandBtn = (label, band) => {
    const active = band === selectedBand;
    const cls = active
      ? "rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
      : "rounded-xl border border-white/10 bg-slate-950/40 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/5";
    return `<button class="${cls}" data-action="packageBand" data-band="${escapeHtml(band)}">${escapeHtml(label)}</button>`;
  };

  const role = getSessionRole();
  const isCore = role === "core";
  const modal = selectedPkg
    ? (() => {
        const statusMap = state.admin?.packageStatus && typeof state.admin.packageStatus === "object" ? state.admin.packageStatus : {};
        const isLive = statusMap[selectedPkg.id] === undefined ? true : Boolean(statusMap[selectedPkg.id]);
        const eventLabel = getLabel(eventSets, selectedPkg.eventSetId);
        // Handle both old format (single stockSetId) and new format (array of stockSetIds)
        const currentStockSetIds = Array.isArray(selectedPkg.stockSetIds) ? selectedPkg.stockSetIds : (selectedPkg.stockSetId ? [selectedPkg.stockSetId] : []);
        const stockLabels = currentStockSetIds.map(id => getLabel(stockSets, id)).filter(Boolean);
        const stockLabel = stockLabels.length > 0 ? stockLabels.join(", ") : (getLabel(stockSets, selectedPkg.stockSetId) || "—");
        return `
          <div class="fixed inset-0 z-50">
            <div class="absolute inset-0 bg-black/60" data-action="closePackage"></div>
            <div class="absolute inset-0 grid place-items-center p-4 pointer-events-none">
              <div class="h-[90vh] w-[90vw] max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 shadow-2xl pointer-events-auto">
                <div class="flex items-center justify-between gap-3 border-b border-white/10 bg-white/5 px-6 py-5">
                  <div>
                    <div class="text-xl font-extrabold text-white">${escapeHtml(selectedPkg.name)}</div>
                    <div class="mt-1 text-xs font-medium text-slate-400">${isCore ? "Edit package configuration" : "View package details"}</div>
                  </div>
                  <button class="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10 transition-colors" data-action="closePackage">Close</button>
                </div>

                <div class="h-[calc(90vh-80px)] overflow-y-auto p-6">
                  ${isCore ? `
                    <form class="grid gap-6" data-form="updatePackage" data-pkg-id="${escapeHtml(selectedPkg.id)}">
                      <div class="grid gap-5">
                        <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
                          <div class="flex items-center justify-between mb-3">
                            <div class="text-sm font-semibold text-slate-200">Event Set</div>
                            <button type="button" class="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-200 hover:bg-white/10 transition-colors" data-action="packagePeekEvent" data-pkg-id="${escapeHtml(selectedPkg.id)}">Preview</button>
                          </div>
                          <select name="eventSetId" class="w-full rounded-xl border border-white/20 bg-slate-950/60 px-4 py-3.5 text-sm font-medium text-slate-100 outline-none transition-all focus:border-indigo-500 focus:bg-slate-950/80 hover:border-white/30">
                            ${eventSets.map((es) => `<option value="${escapeHtml(es.id)}" ${es.id === selectedPkg.eventSetId ? "selected" : ""}>${escapeHtml(es.label)}</option>`).join("")}
                          </select>
                        </div>

                        <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
                          <div class="flex items-center justify-between mb-3">
                            <div class="text-sm font-semibold text-slate-200">Stock Set</div>
                            <button type="button" class="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-200 hover:bg-white/10 transition-colors" data-action="packagePeekStock" data-pkg-id="${escapeHtml(selectedPkg.id)}">Preview</button>
                          </div>
                          <div class="text-xs text-slate-400 mb-3">Select up to 4 stock sets</div>
                          <div class="grid gap-2">
                            ${stockSets.map((ss) => {
                              const isSelected = currentStockSetIds.includes(ss.id);
                              return `
                                <label class="flex items-center gap-3 rounded-xl border ${isSelected ? "border-indigo-500/50 bg-indigo-500/10" : "border-white/10 bg-slate-950/40"} p-3 cursor-pointer hover:bg-white/5 transition-colors">
                                  <input type="checkbox" name="stockSetIds" value="${escapeHtml(ss.id)}" ${isSelected ? "checked" : ""} class="h-4 w-4 rounded border-white/20 bg-slate-950/60 text-indigo-600 focus:ring-indigo-500" ${currentStockSetIds.length >= 4 && !isSelected ? "disabled" : ""}>
                                  <span class="text-sm font-medium text-slate-100 flex-1">${escapeHtml(ss.label)}</span>
                                </label>
                              `;
                            }).join("")}
                          </div>
                          <div class="mt-2 text-xs text-slate-400">Selected: ${currentStockSetIds.length}/4</div>
                        </div>

                        <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
                          <div class="flex items-center justify-between">
                            <div class="text-sm font-semibold text-slate-200">Status</div>
                            <div class="flex items-center gap-2 rounded-lg px-3 py-1.5 ${isLive ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-700/50 text-slate-400"}">
                              <div class="h-2 w-2 rounded-full ${isLive ? "bg-emerald-400" : "bg-slate-500"}"></div>
                              <span class="text-xs font-semibold">${isLive ? "Live" : "Disabled"}</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div class="flex flex-wrap gap-3 pt-2">
                        <button class="flex-1 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-500 hover:to-indigo-600 transition-all hover:shadow-indigo-500/40" type="submit">Save Changes</button>
                        <button class="rounded-xl border border-white/10 bg-white/5 px-6 py-3.5 text-sm font-semibold text-slate-100 hover:bg-white/10 transition-colors" type="button" data-action="closePackage">Cancel</button>
                      </div>
                    </form>
                  ` : `
                    <div class="grid gap-6">
                      <div class="grid gap-5">
                        <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
                          <div class="flex items-center justify-between mb-3">
                            <div class="text-sm font-semibold text-slate-200">Event Set</div>
                            <button type="button" class="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-200 hover:bg-white/10 transition-colors" data-action="packagePeekEvent" data-pkg-id="${escapeHtml(selectedPkg.id)}">Preview</button>
                          </div>
                          <div class="w-full rounded-xl border border-white/20 bg-slate-950/40 px-4 py-3.5 text-sm font-medium text-slate-300">
                            ${escapeHtml(eventLabel || "—")}
                          </div>
                        </div>

                        <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
                          <div class="flex items-center justify-between mb-3">
                            <div class="text-sm font-semibold text-slate-200">Stock Set</div>
                            <button type="button" class="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-200 hover:bg-white/10 transition-colors" data-action="packagePeekStock" data-pkg-id="${escapeHtml(selectedPkg.id)}">Preview</button>
                          </div>
                          <div class="grid gap-2">
                            ${stockLabels.length > 0 ? stockLabels.map(label => `
                              <div class="rounded-xl border border-white/10 bg-slate-950/40 px-4 py-2.5 text-sm font-medium text-slate-300">
                                ${escapeHtml(label)}
                              </div>
                            `).join("") : `
                              <div class="rounded-xl border border-white/10 bg-slate-950/40 px-4 py-2.5 text-sm font-medium text-slate-300">
                                ${escapeHtml(stockLabel || "—")}
                              </div>
                            `}
                          </div>
                        </div>

                        <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
                          <div class="flex items-center justify-between">
                            <div class="text-sm font-semibold text-slate-200">Status</div>
                            <div class="flex items-center gap-2 rounded-lg px-3 py-1.5 ${isLive ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-700/50 text-slate-400"}">
                              <div class="h-2 w-2 rounded-full ${isLive ? "bg-emerald-400" : "bg-slate-500"}"></div>
                              <span class="text-xs font-semibold">${isLive ? "Live" : "Disabled"}</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div class="flex flex-wrap gap-3 pt-2">
                        <button class="rounded-xl border border-white/10 bg-white/5 px-6 py-3.5 text-sm font-semibold text-slate-100 hover:bg-white/10 transition-colors" type="button" data-action="closePackage">Close</button>
                      </div>
                    </div>
                  `}
                </div>
              </div>
            </div>
          </div>
        `;
      })()
    : "";

  // Preview modal for Event/Stock sets
  const selectedEventAge = String(params?.get("eage") || "");
  const selectedStockAge = String(params?.get("sage") || "");
  const packagePeekModal = selectedPkg && peek && (peek === "event" || peek === "stock")
    ? (() => {
        if (peek === "event") {
          const setId = String(selectedPkg.eventSetId || "");
          const label = getLabel(eventSets, setId) || setId || "—";
          const baseAge = Math.max(0, Number(state.admin?.game?.config?.startingAge || 35));
          const ages = Array.from({ length: 15 }).map((_, i) => String(baseAge + i));
          const activeAge = ages.includes(selectedEventAge) ? selectedEventAge : ages[0];

          const ageTabs = `
            <div class="flex flex-wrap gap-2">
              ${ages
                .map((a) => {
                  const cls =
                    a === activeAge
                      ? "bg-indigo-600 text-white"
                      : "border border-white/10 bg-slate-950/40 text-slate-200 hover:bg-white/5";
                  return `<button class="rounded-xl px-3 py-2 text-xs font-semibold ${cls}" data-action="packageEventAgeTab" data-age="${escapeHtml(a)}" data-pkg-id="${escapeHtml(selectedPkg.id)}">Age ${escapeHtml(a)}</button>`;
                })
                .join("")}
            </div>
          `;

          const eventCards = Array.from({ length: 6 }).map((_, i) => {
            const idx = i + 1;
            const ageN = Number(activeAge || baseAge);
            const activeIncome = Math.max(0, Math.round(3000 + idx * 250 + (ageN - baseAge) * 40));
            const passiveIncome = Math.max(0, Math.round(800 + idx * 180 + (ageN - baseAge) * 25));
            const cashFlow = Math.max(0, Math.round(passiveIncome + idx * 40));
            const expense = Math.max(0, Math.round(1200 + idx * 120 + (ageN - baseAge) * 20));
            const downpayment = Math.max(0, Math.round(20000 + idx * 8000));
            const assetValue = Math.max(0, Math.round(80000 + idx * 120000));
            const liability = Math.max(0, Math.round(10000 + idx * 70000));
            const roi = Math.max(0, Math.round(1 + (idx % 4)));
            const happiness = Math.round((idx % 2 === 0 ? 1 : -1) * (idx % 3));
            const title = idx % 2 === 0 ? `Property Set ${idx}` : `Lifestyle Set ${idx}`;
            const description = `Age ${escapeHtml(activeAge)} • Demo event card`;

            const row = (l, lv, r, rv) => `
              <div class="grid grid-cols-2 gap-0 border-t border-white/10">
                <div class="border-r border-white/10 px-4 py-3">
                  <div class="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">${escapeHtml(l)}</div>
                  <div class="mt-1 text-sm font-extrabold text-slate-100">${escapeHtml(String(lv))}</div>
                </div>
                <div class="px-4 py-3">
                  <div class="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">${escapeHtml(r)}</div>
                  <div class="mt-1 text-sm font-extrabold text-slate-100">${escapeHtml(String(rv))}</div>
                </div>
              </div>
            `;

            return `
              <div class="overflow-hidden rounded-2xl border border-white/10 bg-slate-950/40 shadow">
                <div class="bg-gradient-to-b from-white/10 to-transparent px-5 py-6 text-center">
                  <div class="text-lg font-extrabold tracking-tight text-white">${escapeHtml(title)}</div>
                  <div class="mt-2 text-xs text-slate-300">${escapeHtml(description)}</div>
                </div>
                <div class="grid">
                  ${row("Active Income", activeIncome, "ROI", `${roi}%`)}
                  ${row("Passive Income", passiveIncome, "Cash flow", cashFlow)}
                  ${row("Expense", expense, "Downpayment", downpayment)}
                  ${row("Asset value", assetValue, "Liability (Loan)", liability)}
                  <div class="grid grid-cols-1 border-t border-white/10 px-4 py-3">
                    <div class="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Happiness</div>
                    <div class="mt-1 text-sm font-extrabold text-slate-100">${escapeHtml(String(happiness))}</div>
                  </div>
                </div>
              </div>
            `;
          });

          return `
            <div class="fixed inset-0 z-[60]">
              <div class="absolute inset-0 bg-black/60" data-action="closePackagePeek"></div>
              <div class="absolute inset-0 grid place-items-center p-4">
                <div class="h-[90vh] w-[90vw] max-w-6xl overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-2xl">
                  <div class="flex items-center justify-between gap-3 border-b border-white/10 bg-white/5 px-5 py-4">
                    <div>
                      <div class="text-lg font-extrabold">Event Set</div>
                      <div class="mt-1 text-xs text-slate-300">${escapeHtml(label)}</div>
                    </div>
                    <button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="closePackagePeek">Close</button>
                  </div>
                  <div class="h-[calc(90vh-64px)] overflow-y-auto p-5">
                    <div class="grid gap-3">
                      <div class="rounded-2xl border border-white/10 bg-white/5 p-3">${ageTabs}</div>
                      <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">${eventCards.join("")}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          `;
        }

        // Stock preview
        const currentStockSetIds = Array.isArray(selectedPkg.stockSetIds) ? selectedPkg.stockSetIds : (selectedPkg.stockSetId ? [selectedPkg.stockSetId] : []);
        const firstStockSetId = currentStockSetIds[0] || selectedPkg.stockSetId || "";
        const setId = String(firstStockSetId || "");
        const label = getLabel(stockSets, setId) || setId || "—";
        const baseAge = Math.max(0, Number(state.admin?.game?.config?.startingAge || 35));
        const ages = Array.from({ length: 15 }).map((_, i) => String(baseAge + i));
        const activeAge = ages.includes(selectedStockAge) ? selectedStockAge : ages[0];

        const ageTabs = `
          <div class="flex flex-wrap gap-2">
            ${ages
              .map((a) => {
                const cls =
                  a === activeAge
                    ? "bg-indigo-600 text-white"
                    : "border border-white/10 bg-slate-950/40 text-slate-200 hover:bg-white/5";
                return `<button type="button" class="rounded-xl px-3 py-2 text-xs font-semibold ${cls}" data-action="packageStockAgeTab" data-age="${escapeHtml(a)}" data-pkg-id="${escapeHtml(selectedPkg.id)}">Age ${escapeHtml(a)}</button>`;
              })
              .join("")}
          </div>
        `;

        const stockCards = Array.from({ length: 24 }).map((_, i) => {
          const idx = i + 1;
          const symbol = `STK${String(idx).padStart(2, "0")}`;
          const sliceSize = 24;
          const ageIndex = Math.max(0, ages.indexOf(activeAge));
          const sliceStart = ageIndex * sliceSize;
          const sliceEnd = sliceStart + sliceSize;

          const storedAny = state.admin?.stockData?.[symbol];
          let series360 = null;
          if (Array.isArray(storedAny) && storedAny.length === 360) series360 = storedAny;
          if (!series360) series360 = generateSeries(`stock:${symbol}|total360|set:${setId}`, 360, 100 + idx * 3);
          const series = series360.slice(sliceStart, sliceEnd);

          const lastPrice = last(series, 0);
          const pct = percentChange(series);
          const pctLabel = `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;
          const pctCls = pct >= 0 ? "text-emerald-300" : "text-rose-300";
          return `
            <div class="overflow-hidden rounded-2xl border border-white/10 bg-slate-950/40 p-4">
              <div class="flex items-start justify-between gap-3">
                <div>
                  <div class="text-sm font-extrabold text-slate-100">${escapeHtml(symbol)}</div>
                  <div class="mt-1 text-xs text-slate-400">Age ${escapeHtml(activeAge)} • 24 pts</div>
                </div>
                <div class="text-right">
                  <div class="text-sm font-extrabold text-slate-100">${fmtMoney(lastPrice)}</div>
                  <div class="mt-1 text-xs font-semibold ${pctCls}">${escapeHtml(pctLabel)}</div>
                </div>
              </div>
              <div class="mt-3 overflow-hidden rounded-xl border border-white/10 bg-slate-950/40 p-2">
                ${lineChartSvg(series, { w: 560, h: 120 })}
              </div>
            </div>
          `;
        });

        return `
          <div class="fixed inset-0 z-[60]">
            <div class="absolute inset-0 bg-black/60" data-action="closePackagePeek"></div>
            <div class="absolute inset-0 grid place-items-center p-4">
              <div class="h-[90vh] w-[90vw] max-w-6xl overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-2xl">
                <div class="flex items-center justify-between gap-3 border-b border-white/10 bg-white/5 px-5 py-4">
                  <div>
                    <div class="text-lg font-extrabold">Stock Set</div>
                    <div class="mt-1 text-xs text-slate-300">${escapeHtml(label)}</div>
                  </div>
                  <button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="closePackagePeek">Close</button>
                </div>
                <div class="h-[calc(90vh-64px)] overflow-y-auto p-5">
                  <div class="grid gap-3">
                    <div class="rounded-2xl border border-white/10 bg-white/5 p-3">${ageTabs}</div>
                    <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">${stockCards.join("")}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        `;
      })()
    : "";

  const selectModal = selectedPkgId && selectType
    ? (() => {
        const pkg = packages.find(p => p.id === selectedPkgId);
        if (!pkg) return "";
        
        const isEvent = selectType === "event";
        const options = isEvent ? eventSets : stockSets;
        let currentId = "";
        if (isEvent) {
          currentId = pkg.eventSetId || "";
        } else {
          const currentStockSetIds = Array.isArray(pkg.stockSetIds) ? pkg.stockSetIds : (pkg.stockSetId ? [pkg.stockSetId] : []);
          currentId = currentStockSetIds.length > 0 ? currentStockSetIds[0] : "";
        }
        
        return `
          <div class="fixed inset-0 z-50">
            <div class="absolute inset-0 bg-black/60" data-action="closeSelectModal"></div>
            <div class="absolute inset-0 grid place-items-center p-4">
              <div class="w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-2xl">
                <div class="flex items-center justify-between gap-3 border-b border-white/10 bg-white/5 px-5 py-4">
                  <div>
                    <div class="text-lg font-extrabold">Select ${isEvent ? "Event" : "Stock"} Set</div>
                    <div class="mt-1 text-xs text-slate-300">${escapeHtml(pkg.name)}</div>
                  </div>
                  <button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="closeSelectModal">Close</button>
                </div>
                <div class="max-h-[60vh] overflow-y-auto p-5">
                  <div class="grid gap-2">
                    ${options.map((opt) => {
                      const isSelected = opt.id === currentId;
                      return `
                        <button class="rounded-xl border ${isSelected ? "border-indigo-500 bg-indigo-500/20" : "border-white/10 bg-slate-950/40 hover:bg-white/5"} p-4 text-left transition-all" data-action="confirmSelect" data-pkg-id="${escapeHtml(pkg.id)}" data-type="${escapeHtml(selectType)}" data-id="${escapeHtml(opt.id)}">
                          <div class="flex items-center justify-between">
                            <div class="text-sm font-semibold text-slate-100">${escapeHtml(opt.label || opt.id)}</div>
                            ${isSelected ? `<span class="text-xs text-indigo-400">Current</span>` : ""}
                          </div>
                        </button>
                      `;
                    }).join("")}
                  </div>
                </div>
              </div>
            </div>
          </div>
        `;
      })()
    : "";

  const content = `
    <div class="grid gap-4">
      <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
        <div class="text-lg font-extrabold tracking-tight">Package List</div>
        <div class="mt-1 text-sm text-slate-300">Gallery view. Each package combines an Event Set + Stock Set.</div>
      </div>

      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        ${packages.map(card).join("\n")}
      </div>
    </div>
    ${modal}
    ${packagePeekModal}
    ${selectModal}
  `;

  return adminShell({ title: "Package List", content, active: "packages" });
}

function pageAdminPlayerSettings(params) {
  if (!requireCoreForSettings()) return "";

  const cfg = state.admin.game.config || {};
  const isEdit = params?.get("edit") === "1";

  const fixedDepositRate = Number(cfg.fixedDepositRate ?? 3);
  const fundRate = Number(cfg.fundRate ?? 6);
  const bondRate = Number(cfg.bondRate ?? 8);

  const creditCardLoanApr = Number(cfg.creditCardLoanApr ?? 24);
  const personalLoanApr = Number(cfg.personalLoanApr ?? 12);

  const valuePill = (v) => `<span class="rounded-lg border border-white/10 bg-slate-950/40 px-3 py-2 text-xs font-semibold text-slate-100">${escapeHtml(String(v))}%</span>`;

  const content = `
    <div class="grid gap-4">
      <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
        <div class="text-lg font-extrabold tracking-tight">Player Settings</div>
        <div class="mt-1 text-sm text-slate-300">Configure player fund + debt defaults used when players join games.</div>
      </div>

      <form class="grid gap-4" data-form="playerSettings">
        <div class="grid gap-4 rounded-2xl border border-white/10 bg-white/5 p-5">
          <div class="text-sm font-extrabold">Fund Setup</div>
          <div class="grid gap-4 md:grid-cols-3">
            ${
              isEdit
                ? inputRow({ label: "Fixed Deposit (%)", name: "fixedDepositRate", value: fixedDepositRate })
                : `<div class="grid gap-1"><div class="text-sm font-semibold text-slate-200">Fixed Deposit (%)</div>${valuePill(fixedDepositRate)}</div>`
            }
            ${
              isEdit
                ? inputRow({ label: "Fund (%)", name: "fundRate", value: fundRate })
                : `<div class="grid gap-1"><div class="text-sm font-semibold text-slate-200">Fund (%)</div>${valuePill(fundRate)}</div>`
            }
            ${
              isEdit
                ? inputRow({ label: "Bond (%)", name: "bondRate", value: bondRate })
                : `<div class="grid gap-1"><div class="text-sm font-semibold text-slate-200">Bond (%)</div>${valuePill(bondRate)}</div>`
            }
          </div>
        </div>

        <div class="grid gap-4 rounded-2xl border border-white/10 bg-white/5 p-5">
          <div class="text-sm font-extrabold">Loan Setup</div>
          <div class="grid gap-4 md:grid-cols-3">
            ${
              isEdit
                ? inputRow({ label: "Credit Card Loan (APR %)", name: "creditCardLoanApr", value: creditCardLoanApr })
                : `<div class="grid gap-1"><div class="text-sm font-semibold text-slate-200">Credit Card Loan (APR %)</div>${valuePill(creditCardLoanApr)}</div>`
            }
            ${
              isEdit
                ? inputRow({ label: "Personal Loan (APR %)", name: "personalLoanApr", value: personalLoanApr })
                : `<div class="grid gap-1"><div class="text-sm font-semibold text-slate-200">Personal Loan (APR %)</div>${valuePill(personalLoanApr)}</div>`
            }
          </div>
        </div>

        <div class="flex flex-wrap gap-2">
          ${
            isEdit
              ? `
                <button class="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500" type="submit">Save</button>
                <button class="rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/10" type="button" data-action="playerSettingsCancel">Cancel</button>
              `
              : `<button class="rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/10" type="button" data-action="playerSettingsEdit">Edit</button>`
          }
        </div>
      </form>
    </div>
  `;

  return adminShell({ title: "Player Settings", content, active: "player" });
}

function pageAdminEventSetups(params) {
  if (!requireCoreForSettings()) return "";
  const selectedId = params?.get("set") || "";
  const isEdit = params?.get("edit") === "1";
  const selectedAge = String(params?.get("eage") || "");
  const selectedEventKey = String(params?.get("ev") || "");
  const sets = Array.isArray(state.admin.game.options?.eventSets) ? state.admin.game.options.eventSets : [];
  const selected = selectedId ? sets.find((s) => s.id === selectedId) || null : null;

  // Age set selector
  const ageSets = [
    { label: "25-40", start: 25, end: 40 },
    { label: "35-50", start: 35, end: 50 },
    { label: "45-60", start: 45, end: 60 },
    { label: "55-70", start: 55, end: 70 },
  ];
  const selectedAgeSet = String(params?.get("ageSet") || "25-40");
  const currentAgeSet = ageSets.find((s) => s.label === selectedAgeSet) || ageSets[0];
  const ages = Array.from({ length: currentAgeSet.end - currentAgeSet.start + 1 }).map((_, i) => String(currentAgeSet.start + i));
  
  // Group ages into 3 tabs with 5 ages each
  const ageGroups = [];
  for (let i = 0; i < ages.length; i += 5) {
    ageGroups.push(ages.slice(i, i + 5));
  }
  const selectedAgeGroup = String(params?.get("ageGroup") || "0");
  const activeGroup = ageGroups[Number(selectedAgeGroup)] || ageGroups[0] || [];
  const activeAge = activeGroup.length > 0 && activeGroup.includes(selectedAge) ? selectedAge : (activeGroup[0] || ages[0] || String(currentAgeSet.start));

  const ageSetSelector = `
    <div class="mt-3 flex flex-wrap gap-2">
      ${ageSets.map((set) => {
        const isActive = set.label === selectedAgeSet;
        const cls = isActive
          ? "bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-500/20"
          : "border border-white/10 bg-slate-950/40 text-slate-200 hover:bg-white/10 hover:border-white/20 transition-all";
        return `<button class="rounded-lg px-4 py-2.5 text-xs font-semibold ${cls} transition-all" data-action="selectAgeSet" data-age-set="${escapeHtml(set.label)}">${escapeHtml(set.label)}</button>`;
      }).join("")}
    </div>
  `;

  const ageGroupTabs = `
    <div class="space-y-3">
      <div class="flex flex-wrap gap-2">
        ${ageGroups.map((group, idx) => {
          const isActive = String(idx) === selectedAgeGroup;
          const cls = isActive
            ? "bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-500/20"
            : "border border-white/10 bg-slate-950/40 text-slate-200 hover:bg-white/10 hover:border-white/20 transition-all";
          const range = `${group[0]}-${group[group.length - 1]}`;
          return `<button class="rounded-lg px-4 py-2.5 text-xs font-semibold ${cls} transition-all" data-action="selectAgeGroup" data-group="${escapeHtml(String(idx))}">Ages ${escapeHtml(range)}</button>`;
        }).join("")}
      </div>
      <div class="flex flex-wrap gap-2">
        ${activeGroup
          .map((a) => {
            const cls =
              a === activeAge
                ? "bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-500/20"
                : "border border-white/10 bg-slate-950/40 text-slate-200 hover:bg-white/10 hover:border-white/20 transition-all";
            return `<button class="rounded-lg px-3.5 py-2 text-xs font-semibold ${cls} transition-all" data-action="eventAgeTab" data-age="${escapeHtml(a)}" data-context="events">Age ${escapeHtml(a)}</button>`;
          })
          .join("")}
      </div>
    </div>
  `;

  // Get stored events for current age
  const storedEvents = state.admin?.eventData?.[selectedId] || {};
  const ageEvents = Object.entries(storedEvents)
    .filter(([key]) => key.startsWith(`age_${activeAge}_`))
    .map(([key, data]) => ({ key, ...data }));
  
  // Require 4 rows for age 25 (minimum 4 events, maximum 8 events)
  // Calculate rows: Math.ceil(eventCount / 2) since max 2 per row
  const currentEventCount = ageEvents.length;
  const currentRows = Math.ceil(currentEventCount / 2);
  const requiredRows = 4;
  const showError = Number(activeAge) === 25 && currentRows !== requiredRows;
  
  // Generate event cards for existing events only
  // The grid will automatically arrange them in rows (max 2 per row)
  const eventCards = ageEvents.map((event, i) => {
    const idx = i + 1;
    const stored = event;
    const eventKey = event.key;
    
    const ageN = Number(activeAge || currentAgeSet.start);
    const activeIncome = Math.max(0, Math.round(3000 + idx * 250 + (ageN - currentAgeSet.start) * 40));
    const passiveIncome = Math.max(0, Math.round(800 + idx * 180 + (ageN - currentAgeSet.start) * 25));
    const cashFlow = Math.max(0, Math.round(passiveIncome + idx * 40));
    const expense = Math.max(0, Math.round(1200 + idx * 120 + (ageN - currentAgeSet.start) * 20));
    const downpayment = Math.max(0, Math.round(20000 + idx * 8000));
    const assetValue = Math.max(0, Math.round(80000 + idx * 120000));
    const liability = Math.max(0, Math.round(10000 + idx * 70000));
    const roi = Math.max(0, Math.round(1 + (idx % 4)));
    const happiness = Math.round((idx % 2 === 0 ? 1 : -1) * (idx % 3));
    const title = idx % 2 === 0 ? `Property Set ${idx}` : `Lifestyle Set ${idx}`;
    const description = `Age ${escapeHtml(activeAge)} • Demo event card`;

    const data = stored || {
      id: `${selectedId}_${eventKey}`,
      key: eventKey,
      age: Number(activeAge),
      title,
      description,
      type: idx % 2 === 0 ? "Property" : idx % 3 === 0 ? "Income" : idx % 3 === 1 ? "Expense" : "Business",
      expenseRecurring: false,
      logic: {
        isProperty: idx % 2 === 0,
        isLifestyle: idx % 2 !== 0,
        isIncome: idx % 3 === 0,
        isExpense: idx % 3 === 1,
        isBusiness: idx % 3 === 2,
      },
      metrics: {
        activeIncome,
        passiveIncome,
        cashFlow,
        expense,
        downpayment,
        assetValue,
        liability,
        roi,
        happiness,
      },
      notes: "",
    };

    const row = (l, lv, r, rv) => `
      <div class="grid grid-cols-2 gap-0 border-t border-white/10">
        <div class="border-r border-white/10 px-4 py-3">
          <div class="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">${escapeHtml(l)}</div>
          <div class="mt-1 text-sm font-extrabold text-slate-100">${escapeHtml(String(lv))}</div>
        </div>
        <div class="px-4 py-3">
          <div class="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">${escapeHtml(r)}</div>
          <div class="mt-1 text-sm font-extrabold text-slate-100">${escapeHtml(String(rv))}</div>
        </div>
      </div>
    `;

    const isEditMode = isEdit;
    const editableRow = (l, lv, r, rv, lKey, rKey) => {
      if (isEditMode) {
        return `
          <div class="grid grid-cols-2 gap-0 border-t border-white/10">
            <div class="border-r border-white/10 px-4 py-2">
              <div class="text-[10px] font-extrabold uppercase tracking-wide text-slate-400 mb-1">${escapeHtml(l)}</div>
              <input type="number" class="w-full rounded-lg border border-white/10 bg-slate-950/60 px-2 py-1 text-xs text-slate-100 outline-none focus:border-indigo-400" value="${escapeHtml(String(lv))}" data-metric-key="${escapeHtml(lKey)}" data-event-key="${escapeHtml(eventKey)}" />
            </div>
            <div class="px-4 py-2">
              <div class="text-[10px] font-extrabold uppercase tracking-wide text-slate-400 mb-1">${escapeHtml(r)}</div>
              <input type="number" class="w-full rounded-lg border border-white/10 bg-slate-950/60 px-2 py-1 text-xs text-slate-100 outline-none focus:border-indigo-400" value="${escapeHtml(String(rv))}" data-metric-key="${escapeHtml(rKey)}" data-event-key="${escapeHtml(eventKey)}" />
            </div>
          </div>
        `;
      }
      return row(l, lv, r, rv);
    };
    
    // Check if type is "Expenses" or "Market" - these should span full width
    const eventType = data.type || "";
    const isFullWidth = eventType === "Expenses" || eventType === "Market";
    const colSpan = isFullWidth ? "md:col-span-2" : "";
    
    return `
      <div class="group relative overflow-hidden rounded-2xl border border-white/10 bg-slate-950/40 text-left shadow hover:bg-white/5 ${colSpan}">
        <div class="absolute right-2 top-2 z-10">
          ${isEditMode ? `
            <select class="rounded-lg border border-white/10 bg-slate-950/80 px-2 py-1 text-[10px] font-semibold text-slate-100 outline-none focus:border-indigo-400" data-action="updateEventType" data-set-id="${escapeHtml(selectedId)}" data-ev="${escapeHtml(eventKey)}" onclick="event.stopPropagation()">
              <option value="">Select type...</option>
              <option value="Property" ${eventType === "Property" ? "selected" : ""}>Property</option>
              <option value="Lifestyle" ${eventType === "Lifestyle" ? "selected" : ""}>Lifestyle</option>
              <option value="Income" ${eventType === "Income" ? "selected" : ""}>Income</option>
              <option value="Expenses" ${eventType === "Expenses" ? "selected" : ""}>Expenses</option>
              <option value="Business" ${eventType === "Business" ? "selected" : ""}>Business</option>
              <option value="Market" ${eventType === "Market" ? "selected" : ""}>Market</option>
            </select>
          ` : `
            <div class="rounded-lg border border-white/10 bg-slate-950/80 px-2 py-1 text-[10px] font-semibold text-slate-100">
              ${escapeHtml(eventType || "—")}
            </div>
          `}
        </div>
        <button type="button" class="w-full text-left" data-action="openEventDetail" data-set="${escapeHtml(selectedId)}" data-ev="${escapeHtml(eventKey)}">
          <div class="bg-gradient-to-b from-white/10 to-transparent px-5 py-6 text-center">
            <div class="text-lg font-extrabold tracking-tight text-white">${escapeHtml(data.title || title)}</div>
            <div class="mt-2 text-xs text-slate-300">${escapeHtml(data.description || description)}</div>
          </div>
          <div class="grid">
            ${editableRow("Active Income", data.metrics?.activeIncome ?? activeIncome, "ROI", `${data.metrics?.roi ?? roi}%`, "activeIncome", "roi")}
            ${editableRow("Passive Income", data.metrics?.passiveIncome ?? passiveIncome, "Cash flow", data.metrics?.cashFlow ?? cashFlow, "passiveIncome", "cashFlow")}
            ${editableRow("Expense", data.metrics?.expense ?? expense, "Downpayment", data.metrics?.downpayment ?? (data.metrics?.payment ?? downpayment), "expense", "downpayment")}
            ${editableRow("Asset value", data.metrics?.assetValue ?? assetValue, "Liability (Loan)", data.metrics?.liability ?? liability, "assetValue", "liability")}
            <div class="grid grid-cols-1 border-t border-white/10 px-4 py-3">
              <div class="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Happiness</div>
              ${isEditMode ? `
                <input type="number" class="mt-1 w-full rounded-lg border border-white/10 bg-slate-950/60 px-2 py-1 text-xs text-slate-100 outline-none focus:border-indigo-400" value="${escapeHtml(String(data.metrics?.happiness ?? happiness))}" data-metric-key="happiness" data-event-key="${escapeHtml(eventKey)}" />
              ` : `
                <div class="mt-1 text-sm font-extrabold text-slate-100">${escapeHtml(String(data.metrics?.happiness ?? happiness))}</div>
              `}
            </div>
          </div>
        </button>
      </div>
    `;
  });

  const eventDetailModal =
    selected && selectedEventKey
      ? (() => {
          const eventKey = selectedEventKey;
          const fallbackTitle = "Event";
          const stored = state.admin?.eventData?.[selectedId]?.[eventKey] || null;
          const data = stored || {
            id: `${selectedId}_${eventKey}`,
            key: eventKey,
            age: Number(activeAge),
            title: fallbackTitle,
            description: `Age ${escapeHtml(activeAge)}`,
            type: "",
            expenseRecurring: false,
            logic: {
              isProperty: false,
              isLifestyle: false,
              isIncome: false,
              isExpense: false,
              isBusiness: false,
            },
            metrics: {
              activeIncome: 0,
              passiveIncome: 0,
              cashFlow: 0,
              expense: 0,
              downpayment: 0,
              assetValue: 0,
              liability: 0,
              roi: 0,
              happiness: 0,
            },
            notes: "",
          };

          const tick = (v) =>
            v
              ? `<span class="inline-flex items-center rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-extrabold text-emerald-200">✓</span>`
              : `<span class="inline-flex items-center rounded-full bg-white/5 px-2.5 py-1 text-[11px] font-extrabold text-slate-300">—</span>`;

          const logicRow = (label, name, value) => {
            return isEdit
              ? `
                  <label class="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3">
                    <div class="text-sm font-semibold text-slate-100">${escapeHtml(label)}</div>
                    <input type="checkbox" name="${escapeHtml(name)}" ${value ? "checked" : ""} />
                  </label>
                `
              : `
                  <div class="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3">
                    <div class="text-sm font-semibold text-slate-100">${escapeHtml(label)}</div>
                    ${tick(value)}
                  </div>
                `;
          };

          const metricInput = (label, name, value) =>
            isEdit
              ? `
                  <label class="grid gap-1">
                    <div class="text-xs font-semibold text-slate-300">${escapeHtml(label)}</div>
                    <input class="w-full rounded-xl border border-white/10 bg-slate-950/40 px-4 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-400" type="number" name="${escapeHtml(name)}" value="${escapeHtml(String(value ?? 0))}" />
                  </label>
                `
              : `
                  <div class="rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3">
                    <div class="text-xs font-semibold text-slate-300">${escapeHtml(label)}</div>
                    <div class="mt-1 text-sm font-extrabold text-slate-100">${escapeHtml(String(value ?? 0))}</div>
                  </div>
                `;

          return `
            <div class="fixed inset-0 z-[60]">
              <div class="absolute inset-0 bg-black/60" data-action="closeEventDetail"></div>
              <div class="absolute inset-0 grid place-items-center p-4">
                <div class="h-[90vh] w-[90vw] max-w-6xl overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-2xl">
                  <div class="flex items-center justify-between gap-3 border-b border-white/10 bg-white/5 px-5 py-4">
                    <div>
                      <div class="text-lg font-extrabold">Event Details</div>
                      <div class="mt-1 text-xs text-slate-300">${escapeHtml(selected.label || selected.id)} • ${escapeHtml(String(data.key || eventKey))}</div>
                    </div>
                    <div class="flex items-center gap-2">
                      ${
                        isEdit
                          ? `<button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" type="button" data-action="eventDetailCancel">Cancel</button>`
                          : `<button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" type="button" data-action="eventDetailEdit">Edit</button>`
                      }
                      <button class="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-500" type="button" data-action="deleteEventFromModal" data-set-id="${escapeHtml(selectedId)}" data-ev="${escapeHtml(eventKey)}">Delete</button>
                      <button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="closeEventDetail">Close</button>
                    </div>
                  </div>
                  <div class="h-[calc(90vh-64px)] overflow-y-auto p-5">
                    <form class="grid gap-4" data-form="eventDetailSave" data-set-id="${escapeHtml(selectedId)}" data-ev="${escapeHtml(eventKey)}">
                      <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
                        <div class="text-sm font-extrabold">Basic</div>
                        <div class="mt-4 grid gap-4 md:grid-cols-2">
                          ${
                            isEdit
                              ? `
                                  <label class="grid gap-1">
                                    <div class="text-xs font-semibold text-slate-300">Title</div>
                                    <input class="w-full rounded-xl border border-white/10 bg-slate-950/40 px-4 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-400" name="title" value="${escapeHtml(String(data.title || ""))}" />
                                  </label>
                                  <label class="grid gap-1">
                                    <div class="text-xs font-semibold text-slate-300">Age</div>
                                    <select class="w-full rounded-xl border border-white/10 bg-slate-950/40 px-4 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-400" name="age">
                                      ${ages.map(a => `<option value="${escapeHtml(a)}" ${a === String(data.age || activeAge) ? "selected" : ""}>Age ${escapeHtml(a)}</option>`).join("")}
                                    </select>
                                  </label>
                                  <label class="grid gap-1">
                                    <div class="text-xs font-semibold text-slate-300">Description</div>
                                    <input class="w-full rounded-xl border border-white/10 bg-slate-950/40 px-4 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-400" name="description" value="${escapeHtml(String(data.description || ""))}" />
                                  </label>
                                  <label class="grid gap-1">
                                    <div class="text-xs font-semibold text-slate-300">Type</div>
                                    <select class="w-full rounded-xl border border-white/10 bg-slate-950/40 px-4 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-400" name="type">
                                      <option value="">Select type...</option>
                                      <option value="Property" ${data.type === "Property" ? "selected" : ""}>Property</option>
                                      <option value="Lifestyle" ${data.type === "Lifestyle" ? "selected" : ""}>Lifestyle</option>
                                      <option value="Income" ${data.type === "Income" ? "selected" : ""}>Income</option>
                                      <option value="Expenses" ${data.type === "Expenses" ? "selected" : ""}>Expenses</option>
                                      <option value="Business" ${data.type === "Business" ? "selected" : ""}>Business</option>
                                      <option value="Market" ${data.type === "Market" ? "selected" : ""}>Market</option>
                                    </select>
                                  </label>
                                `
                              : `
                                  <div class="rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3">
                                    <div class="text-xs font-semibold text-slate-300">Title</div>
                                    <div class="mt-1 text-sm font-extrabold text-slate-100">${escapeHtml(String(data.title || "—"))}</div>
                                  </div>
                                  <div class="rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3">
                                    <div class="text-xs font-semibold text-slate-300">Age</div>
                                    <div class="mt-1 text-sm font-extrabold text-slate-100">${escapeHtml(String(data.age || activeAge))}</div>
                                  </div>
                                  <div class="rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3">
                                    <div class="text-xs font-semibold text-slate-300">Description</div>
                                    <div class="mt-1 text-sm font-extrabold text-slate-100">${escapeHtml(String(data.description || "—"))}</div>
                                  </div>
                                  <div class="rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3">
                                    <div class="text-xs font-semibold text-slate-300">Type</div>
                                    <div class="mt-1 text-sm font-extrabold text-slate-100">${escapeHtml(String(data.type || "—"))}</div>
                                  </div>
                                `
                          }
                        </div>
                      </div>

                      <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
                        <div class="text-sm font-extrabold">Event Data</div>
                        <div class="mt-4 grid gap-4 md:grid-cols-3">
                          ${metricInput("Active Income", "activeIncome", data.metrics?.activeIncome)}
                          ${metricInput("Passive Income", "passiveIncome", data.metrics?.passiveIncome)}
                          ${metricInput("Cash flow", "cashFlow", data.metrics?.cashFlow)}
                          <div class="grid gap-1">
                            <div class="flex items-center justify-between">
                              <div class="text-xs font-semibold text-slate-300">Expense</div>
                              ${
                                isEdit
                                  ? `<label class="flex items-center gap-2">
                                      <input type="checkbox" name="expenseRecurring" ${data.expenseRecurring ? "checked" : ""} class="rounded border-white/10" />
                                      <span class="text-[10px] text-slate-400">Recurring</span>
                                    </label>`
                                  : `<div class="text-[10px] text-slate-400">${data.expenseRecurring ? "Recurring" : "One Time"}</div>`
                              }
                            </div>
                            ${
                              isEdit
                                ? `<input class="w-full rounded-xl border border-white/10 bg-slate-950/40 px-4 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-400" type="number" name="expense" value="${escapeHtml(String(data.metrics?.expense ?? 0))}" />`
                                : `<div class="mt-1 text-sm font-extrabold text-slate-100">${escapeHtml(String(data.metrics?.expense ?? 0))}</div>`
                            }
                          </div>
                          ${metricInput("Downpayment", "downpayment", data.metrics?.downpayment || data.metrics?.payment || 0)}
                          ${metricInput("Asset value", "assetValue", data.metrics?.assetValue)}
                          ${metricInput("Liability (Loan)", "liability", data.metrics?.liability)}
                          ${metricInput("ROI (%)", "roi", data.metrics?.roi)}
                          ${metricInput("Happiness", "happiness", data.metrics?.happiness)}
                        </div>
                      </div>

                      <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
                        <div class="text-sm font-extrabold">Logic (ticks)</div>
                        <div class="mt-4 grid gap-2 md:grid-cols-2">
                          ${logicRow("Property logic", "isProperty", Boolean(data.logic?.isProperty))}
                          ${logicRow("Lifestyle logic", "isLifestyle", Boolean(data.logic?.isLifestyle))}
                          ${logicRow("Income logic", "isIncome", Boolean(data.logic?.isIncome))}
                          ${logicRow("Expense logic", "isExpense", Boolean(data.logic?.isExpense))}
                          ${logicRow("Business logic", "isBusiness", Boolean(data.logic?.isBusiness))}
                        </div>
                      </div>

                      <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
                        <div class="text-sm font-extrabold">Notes</div>
                        <div class="mt-4">
                          ${
                            isEdit
                              ? `<textarea name="notes" rows="4" class="w-full rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-sm text-slate-100 outline-none focus:border-indigo-400">${escapeHtml(String(data.notes || ""))}</textarea>`
                              : `<div class="rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-sm text-slate-100">${escapeHtml(String(data.notes || ""))}</div>`
                          }
                        </div>
                      </div>

                      <div class="flex flex-wrap gap-2">
                        <button class="rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/10" type="button" data-action="closeEventDetail">Close</button>
                        ${
                          isEdit
                            ? `<button class="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500" type="submit">Save</button>`
                            : ""
                        }
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          `;
        })()
      : "";

  const rows = sets
    .map(
      (s) => `
        <button class="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-5 py-4 text-left hover:bg-white/10 hover:border-indigo-500/30 transition-all group" data-action="openEventSetup" data-id="${escapeHtml(s.id)}">
          <div class="flex-1">
            <div class="text-base font-extrabold text-slate-100 group-hover:text-white transition-colors">${escapeHtml(s.label || s.id)}</div>
          </div>
          <div class="ml-4 flex items-center gap-2">
            <span class="text-xs font-semibold text-slate-400 group-hover:text-indigo-400 transition-colors">View details</span>
            <svg class="h-4 w-4 text-slate-400 group-hover:text-indigo-400 group-hover:translate-x-1 transition-all" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path>
            </svg>
          </div>
        </button>
      `,
    )
    .join("\n");

  const modal = selected
    ? `
      <div class="fixed inset-0 z-50">
        <div class="absolute inset-0 bg-black/60" data-action="closeEventSetup"></div>
        <div class="absolute inset-0 grid place-items-center p-4">
          <div class="h-[90vh] w-[90vw] max-w-6xl overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-2xl">
            <div class="flex items-center justify-between gap-3 border-b border-white/10 bg-white/5 px-5 py-4">
              <div>
                <div class="text-lg font-extrabold">Event Set Details</div>
                <div class="mt-1 text-xs text-slate-300">${escapeHtml(selected.label || selected.id)}</div>
              </div>
              <div class="flex items-center gap-2">
                ${
                  isEdit
                    ? `
                      <button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="eventSetupCancel">Cancel</button>
                    `
                    : `
                      <button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="eventSetupEdit">Edit</button>
                    `
                }
                <button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="closeEventSetup">Close</button>
              </div>
            </div>
            <div class="h-[calc(90vh-64px)] overflow-y-auto p-6">
              <div class="grid gap-5">
                <div class="rounded-2xl border border-white/10 bg-gradient-to-br from-white/5 to-white/[0.02] p-6 shadow-lg">
                  <div class="mb-4 flex items-center gap-2">
                    <div class="h-1 w-1 rounded-full bg-indigo-400"></div>
                    <div class="text-sm font-extrabold text-slate-200">Event Set Information</div>
                  </div>
                  <div class="grid gap-4">
                    <div class="grid gap-1.5">
                      <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">ID</div>
                      <div class="rounded-lg border border-white/10 bg-slate-950/40 px-3 py-2">
                        <div class="font-mono text-sm font-semibold text-slate-100">${escapeHtml(selected.id)}</div>
                      </div>
                    </div>
                    <div class="grid gap-1.5">
                      <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Name</div>
                      ${
                        isEdit
                          ? `
                            <form class="flex items-center gap-2" data-form="eventSetRename" data-set-id="${escapeHtml(selected.id)}">
                              <input name="label" class="flex-1 rounded-lg border border-white/10 bg-slate-950/40 px-4 py-2.5 text-sm text-slate-100 outline-none transition-all focus:border-indigo-400 focus:bg-slate-950/60" value="${escapeHtml(selected.label || "")}" placeholder="Enter event set name" />
                              <button class="rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/20 hover:from-indigo-500 hover:to-indigo-400 transition-all" type="submit">Save</button>
                            </form>
                          `
                          : `<div class="rounded-lg border border-white/10 bg-slate-950/40 px-3 py-2.5">
                              <div class="text-sm font-semibold text-slate-100">${escapeHtml(selected.label || "—")}</div>
                            </div>`
                      }
                    </div>
                    <div class="grid gap-1.5">
                      <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Age Range</div>
                      ${ageSetSelector}
                    </div>
                  </div>
                </div>
                <div class="rounded-2xl border border-white/10 bg-gradient-to-br from-white/5 to-white/[0.02] p-6 shadow-lg">
                  <div class="mb-4 flex items-center gap-2">
                    <div class="h-1 w-1 rounded-full bg-indigo-400"></div>
                    <div class="text-sm font-extrabold text-slate-200">Age Selection</div>
                  </div>
                  ${ageGroupTabs}
                </div>
                <div class="flex items-center justify-between mb-2">
                  <div class="text-sm font-semibold text-slate-200">Events</div>
                  ${isEdit ? `<button class="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500" data-action="addEvent" data-set-id="${escapeHtml(selectedId)}" data-age="${escapeHtml(activeAge)}">+ Add Event</button>` : ""}
                </div>
                ${
                  showError
                    ? `<div class="mb-4 rounded-xl border border-rose-500/50 bg-rose-500/10 p-4">
                        <div class="flex items-center gap-2">
                          <span class="text-rose-400">⚠</span>
                          <div class="text-sm font-semibold text-rose-300">Age 25 requires exactly ${requiredRows} rows. Currently has ${currentRows} row${currentRows !== 1 ? "s" : ""} (${currentEventCount} event${currentEventCount !== 1 ? "s" : ""}).</div>
                        </div>
                      </div>`
                    : ""
                }
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                  ${eventCards.join("")}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `
    : "";

  return adminShell({
    title: "Event Setups",
    content: `
      <div class="grid gap-4">
        <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
          <div class="text-lg font-extrabold tracking-tight">Event Setups</div>
          <div class="mt-1 text-sm text-slate-300">List view. Click an item to view details.</div>
        </div>
        <div class="grid gap-2">${rows || `<div class="rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-slate-300">No event sets.</div>`}</div>
      </div>
      ${modal}
      ${eventDetailModal}
    `,
    active: "eventSetups",
  });
}

function pageAdminStockSettings(params) {
  if (!requireCoreForSettings()) return "";
  const selectedKey = params?.get("sym") || "";
  const selectedAge = String(params?.get("sage") || "");
  const isEdit = params?.get("edit") === "1";
  const stocks = state.admin.stocks || {};
  const keys = Object.keys(stocks);
  const selected = selectedKey && stocks[selectedKey] ? stocks[selectedKey] : null;

  const baseAge = Math.max(0, Number(state.admin.game.config?.startingAge || 25));
  const ages = Array.from({ length: 15 }).map((_, i) => String(baseAge + i));
  const activeAge = ages.includes(selectedAge) ? selectedAge : ages[0];

  // Generate overall line graph for selected stock (shown outside modal)
  const overallGraph = selected
    ? (() => {
        const base = last(selected.series || [], 100) || 100;
        const fallback360 = generateSeries(`${selectedKey}|total360`, 360, base);
        const storedAny = state.admin?.stockData?.[selectedKey];

        let series360 = null;
        if (Array.isArray(storedAny) && storedAny.length === 360) {
          series360 = storedAny;
        } else if (storedAny && typeof storedAny === "object") {
          const stitched = [];
          for (const a of ages) {
            const v = storedAny[a];
            if (Array.isArray(v) && v.length) {
              stitched.push(...v.slice(0, 24));
            }
          }
          if (stitched.length === 360) series360 = stitched;
        }
        if (!series360) series360 = fallback360;

        const full = series360.map((v) => (Number.isFinite(v) ? v : 0));

        return `
          <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
            <div class="mb-4 flex items-center justify-between">
              <div>
                <div class="text-sm font-extrabold text-slate-200">Overall Price Line (360 points)</div>
                <div class="mt-1 text-xs text-slate-300">${escapeHtml(selected.symbol || selectedKey)} • ${escapeHtml(selected.name || "—")}</div>
              </div>
            </div>
            <div class="overflow-hidden rounded-xl border border-white/10 bg-slate-950/40 p-4">
              ${lineChartSvg(full, {
                w: 1200,
                h: 300,
              })}
            </div>
          </div>
        `;
      })()
    : "";

  const cards = keys
    .map((k) => {
      const s = stocks[k] || {};
      const isSelected = k === selectedKey;
      const cardCls = isSelected
        ? "rounded-2xl border-2 border-indigo-500 bg-white/5 p-5 text-left hover:bg-white/10"
        : "rounded-2xl border border-white/10 bg-white/5 p-5 text-left hover:bg-white/10";
      
      // Generate 360-point series for this stock
      const base = last(s.series || [], 100) || 100;
      const fallback360 = generateSeries(`${k}|total360`, 360, base);
      const storedAny = state.admin?.stockData?.[k];

      let series360 = null;
      if (Array.isArray(storedAny) && storedAny.length === 360) {
        series360 = storedAny;
      } else if (storedAny && typeof storedAny === "object") {
        const stitched = [];
        for (const a of ages) {
          const v = storedAny[a];
          if (Array.isArray(v) && v.length) {
            stitched.push(...v.slice(0, 24));
          }
        }
        if (stitched.length === 360) series360 = stitched;
      }
      if (!series360) series360 = fallback360;

      const full = series360.map((v) => (Number.isFinite(v) ? v : 0));
      
      return `
        <button class="${cardCls}" data-action="openStockSetting" data-id="${escapeHtml(k)}">
          <div class="flex items-start justify-between gap-3 mb-4">
            <div class="flex-1">
              <div class="text-lg font-extrabold tracking-tight text-white">${escapeHtml(s.symbol || k)}</div>
              <div class="mt-1 text-sm text-slate-300">${escapeHtml(s.name || "—")}</div>
              <div class="mt-2 text-xs text-slate-400">Currency: ${escapeHtml(s.currency || "—")}</div>
            </div>
            ${isSelected ? `<div class="rounded-full bg-indigo-500 px-2 py-1 text-[10px] font-semibold text-white">Selected</div>` : ""}
          </div>
          <div class="mt-4 overflow-hidden rounded-xl border border-white/10 bg-slate-950/40 p-3">
            ${lineChartSvg(full, {
              w: 400,
              h: 120,
            })}
          </div>
          <div class="mt-4 text-xs font-semibold text-slate-300">View details →</div>
        </button>
      `;
    })
    .join("\n");

  const modal = selected
    ? `
      <div class="fixed inset-0 z-50">
        <div class="absolute inset-0 bg-black/60" data-action="closeStockSetting"></div>
        <div class="absolute inset-0 grid place-items-center p-4">
          <div class="h-[90vh] w-[90vw] max-w-6xl overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-2xl">
            <div class="flex items-center justify-between gap-3 border-b border-white/10 bg-white/5 px-5 py-4">
              <div>
                <div class="text-lg font-extrabold">Stock Details</div>
                <div class="mt-1 text-xs text-slate-300">${escapeHtml(selected.symbol || selectedKey)} • ${escapeHtml(selected.name || "—")}</div>
              </div>
              <div class="flex items-center gap-2">
                ${
                  isEdit
                    ? `<button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="stockSettingCancel">Cancel</button>`
                    : `<button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="stockSettingEdit">Edit</button>`
                }
                <button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="closeStockSetting">Close</button>
              </div>
            </div>
            <div class="h-[calc(90vh-64px)] overflow-y-auto p-5">
              <div class="grid gap-4">
                <div class="rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-slate-100">
                  ${
                    isEdit
                      ? `
                        <form class="grid gap-4" data-form="stockMetaSave" data-sym="${escapeHtml(selectedKey)}">
                          <div class="grid gap-3 md:grid-cols-2">
                            <div>
                              <div class="text-xs font-semibold text-slate-300">Key</div>
                              <div class="mt-1 rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-sm font-semibold text-slate-100">${escapeHtml(selectedKey)}</div>
                            </div>
                            <div>
                              <div class="text-xs font-semibold text-slate-300">Symbol</div>
                              <input name="symbol" class="mt-1 w-full rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-sm font-semibold text-slate-100 outline-none focus:border-indigo-400" value="${escapeHtml(selected.symbol || "")}" />
                            </div>
                            <div>
                              <div class="text-xs font-semibold text-slate-300">Name</div>
                              <input name="name" class="mt-1 w-full rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-sm font-semibold text-slate-100 outline-none focus:border-indigo-400" value="${escapeHtml(selected.name || "")}" />
                            </div>
                            <div>
                              <div class="text-xs font-semibold text-slate-300">Currency</div>
                              <input name="currency" class="mt-1 w-full rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-sm font-semibold text-slate-100 outline-none focus:border-indigo-400" value="${escapeHtml(selected.currency || "")}" />
                            </div>
                          </div>
                          <div>
                            <button class="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500" type="submit">Save details</button>
                          </div>
                        </form>
                      `
                      : `
                        <div class="grid gap-3 md:grid-cols-2">
                          <div><span class="text-slate-300">Key:</span> <span class="font-semibold">${escapeHtml(selectedKey)}</span></div>
                          <div><span class="text-slate-300">Symbol:</span> <span class="font-semibold">${escapeHtml(selected.symbol || "—")}</span></div>
                          <div><span class="text-slate-300">Name:</span> <span class="font-semibold">${escapeHtml(selected.name || "—")}</span></div>
                          <div><span class="text-slate-300">Currency:</span> <span class="font-semibold">${escapeHtml(selected.currency || "—")}</span></div>
                        </div>
                      `
                  }
                </div>

                <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
                  <div class="mb-6">
                    <div class="mb-3 flex items-center justify-between">
                      <div>
                        <div class="text-sm font-extrabold">Overall Price Line (360 points)</div>
                        <div class="mt-1 text-xs text-slate-300">Complete 15-year series preview</div>
                      </div>
                    </div>
                    ${(() => {
                      const base = last(selected.series || [], 100) || 100;
                      const fallback360 = generateSeries(`${selectedKey}|total360`, 360, base);
                      const storedAny = state.admin?.stockData?.[selectedKey];

                      let series360 = null;
                      if (Array.isArray(storedAny) && storedAny.length === 360) {
                        series360 = storedAny;
                      } else if (storedAny && typeof storedAny === "object") {
                        const stitched = [];
                        for (const a of ages) {
                          const v = storedAny[a];
                          if (Array.isArray(v) && v.length) {
                            stitched.push(...v.slice(0, 24));
                          }
                        }
                        if (stitched.length === 360) series360 = stitched;
                      }
                      if (!series360) series360 = fallback360;

                      const full = series360.map((v) => (Number.isFinite(v) ? v : 0));

                      return `
                        <div class="overflow-hidden rounded-xl border border-white/10 bg-slate-950/40 p-4">
                          ${lineChartSvg(full, {
                            w: 960,
                            h: 240,
                          })}
                        </div>
                      `;
                    })()}
                  </div>
                  
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div class="text-sm font-extrabold">Period Slice Editor</div>
                      <div class="mt-1 text-xs text-slate-300">Edit period slices (24 points each)${isEdit ? " • Edit mode" : ""}</div>
                    </div>
                  </div>
                  <div class="mt-4 flex flex-wrap gap-2">
                    ${[
                      { label: "Year 1-5", start: 0, end: 4 },
                      { label: "Year 6-10", start: 5, end: 9 },
                      { label: "Year 11-15", start: 10, end: 14 },
                    ]
                      .map((period) => {
                        const ageIndex = Math.max(0, ages.indexOf(activeAge));
                        const isActive = ageIndex >= period.start && ageIndex <= period.end;
                        const cls = isActive
                          ? "bg-indigo-600 text-white"
                          : "border border-white/10 bg-slate-950/40 text-slate-200 hover:bg-white/5";
                        return `<button type="button" class="rounded-xl px-4 py-2 text-xs font-semibold ${cls}" data-action="stockPeriodTab" data-start="${period.start}" data-end="${period.end}">${escapeHtml(period.label)}</button>`;
                      })
                      .join("")}
                  </div>
                  <div class="mt-4 flex flex-wrap gap-2">
                    ${ages
                      .slice(
                        (() => {
                          const ageIndex = Math.max(0, ages.indexOf(activeAge));
                          if (ageIndex >= 0 && ageIndex <= 4) return 0;
                          if (ageIndex >= 5 && ageIndex <= 9) return 5;
                          return 10;
                        })(),
                        (() => {
                          const ageIndex = Math.max(0, ages.indexOf(activeAge));
                          if (ageIndex >= 0 && ageIndex <= 4) return 5;
                          if (ageIndex >= 5 && ageIndex <= 9) return 10;
                          return 15;
                        })(),
                      )
                      .map((a, i) => {
                        const ageIndex = ages.indexOf(a);
                        const cls =
                          a === activeAge
                            ? "bg-indigo-600 text-white"
                            : "border border-white/10 bg-slate-950/40 text-slate-200 hover:bg-white/5";
                        return `<button type="button" class="rounded-xl px-3 py-2 text-xs font-semibold ${cls}" data-action="stockAgeTab" data-age="${escapeHtml(a)}">Year ${escapeHtml(String(ageIndex + 1))}</button>`;
                      })
                      .join("")}
                  </div>
                  ${(() => {
                    const sliceSize = 24;
                    const ageIndex = Math.max(0, ages.indexOf(activeAge));
                    const sliceStart = ageIndex * sliceSize;
                    const sliceEnd = sliceStart + sliceSize;

                    const base = last(selected.series || [], 100) || 100;
                    const fallback360 = generateSeries(`${selectedKey}|total360`, 360, base);
                    const storedAny = state.admin?.stockData?.[selectedKey];

                    // Backward compat: older shape might be { [age]: number[] }.
                    let series360 = null;
                    if (Array.isArray(storedAny) && storedAny.length === 360) {
                      series360 = storedAny;
                    } else if (storedAny && typeof storedAny === "object") {
                      const stitched = [];
                      for (const a of ages) {
                        const v = storedAny[a];
                        if (Array.isArray(v) && v.length) {
                          stitched.push(...v.slice(0, sliceSize));
                        }
                      }
                      if (stitched.length === 360) series360 = stitched;
                    }
                    if (!series360) series360 = fallback360;

                    const full = series360.map((v) => (Number.isFinite(v) ? v : 0));
                    const points = full.slice(sliceStart, sliceEnd);
                    const yearLabel = `Year ${ageIndex + 1}`;

                    return `
                      <div class="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-slate-950/40 p-4">
                        ${lineChartSvg(points, {
                          w: 960,
                          h: 240,
                          tooltipSliceLabel: yearLabel,
                        })}
                      </div>
                      ${
                        isEdit
                          ? `
                            <form class="mt-4 grid gap-3" data-form="stockSeriesSave" data-sym="${escapeHtml(selectedKey)}" data-age="${escapeHtml(activeAge)}">
                              <div class="text-xs font-semibold text-slate-300">Edit this period slice (24 points) - Enter values separated by commas</div>
                              <div class="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
                                <textarea
                                  class="w-full rounded-lg border border-white/10 bg-slate-950/60 px-4 py-3 text-sm font-mono text-slate-100 outline-none focus:border-indigo-400"
                                  rows="3"
                                  name="points"
                                  placeholder="e.g., 106.39, 106.31, 106.19, 106.3, 106.03, 106.19, 106.37, 106.66, 106.31, 105.87, 106.21, 105.74, 105.45, 105.85, 105.98, 106.24, 106.56, 106.2, 105.89, 105.98, 105.63, 105.16, 104.96, 105.37"
                                >${points.map(v => escapeHtml(String(v))).join(", ")}</textarea>
                                <div class="mt-2 text-[10px] text-slate-400">Enter 24 values separated by commas. Each value represents one point in the period.</div>
                              </div>
                              <div class="flex flex-wrap gap-2">
                                <button class="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500" type="submit">Save series</button>
                                <button class="rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/10" type="button" data-action="stockSeriesReset" data-sym="${escapeHtml(selectedKey)}" data-age="${escapeHtml(activeAge)}">Reset (regen)</button>
                              </div>
                            </form>
                          `
                          : ""
                      }
                    `;
                  })()}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `
    : "";

  return adminShell({
    title: "Stock Settings",
    content: `
      <div class="grid gap-4">
        <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
          <div class="text-lg font-extrabold tracking-tight">Stock Settings</div>
          <div class="mt-1 text-sm text-slate-300">Gallery view. Click a stock to view details.</div>
        </div>
        ${overallGraph}
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          ${cards || `<div class="rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-slate-300">No stocks.</div>`}
        </div>
      </div>
      ${modal}
    `,
    active: "stockSettings",
  });
}

function adminShell({ title, content, active }) {
  if (!requireNormalOrCoreAdmin()) return "";

  const user = state.session.user;
  const role = getSessionRole();
  const normalAdmin = getNormalAdmin();

  const sideLink = (label, path, isActive) => {
    const base = "group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold";
    const cls = isActive
      ? `${base} bg-white/10 text-white`
      : `${base} text-slate-300 hover:bg-white/5 hover:text-white`;
    return `
      <button type="button" class="${cls}" data-action="go" data-path="${path}">
        <span>${escapeHtml(label)}</span>
        ${isActive ? `<span class="h-2 w-2 rounded-full bg-indigo-400"></span>` : `<span class="h-2 w-2 rounded-full bg-transparent group-hover:bg-white/10"></span>`}
      </button>
    `;
  };

  return `
    <div class="min-h-screen bg-gradient-to-b from-slate-950 via-slate-950 to-black text-slate-100">
      <header class="sticky top-0 z-10 border-b border-white/10 bg-slate-950/70 backdrop-blur">
        <div class="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <div class="flex items-center gap-3">
            <button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-extrabold tracking-tight text-white" data-action="go" data-path="/admin/setup">
              ${escapeHtml(role === "core" ? "Core Admin" : "Normal Admin")}
            </button>
            <div class="hidden items-center gap-2 text-sm text-slate-400 md:flex">
              <span class="text-slate-500">/</span>
              <span class="font-semibold text-slate-200">${escapeHtml(title)}</span>
            </div>
          </div>

          <div class="flex items-center gap-3">
            <div class="hidden text-xs text-slate-300 sm:block">Hi, ${escapeHtml(user?.name || "User")}</div>
            <button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="switchRole">
              ${escapeHtml(role === "core" ? "Switch to Normal Admin" : "Switch to Core Admin")}
            </button>
          </div>
        </div>
      </header>

      <div class="mx-auto grid max-w-7xl grid-cols-12 items-start gap-4 px-4 py-6">
        <aside class="col-span-12 md:col-span-3 md:sticky md:top-[88px]">
          <div class="h-full min-h-[calc(100vh-88px)] rounded-2xl border border-white/10 bg-white/5 p-3">
            <div class="flex h-full flex-col gap-1">
              <div class="grid gap-3">
                <div class="grid gap-1">
                  <div class="px-3 pt-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Dashboard</div>
                  ${sideLink("Dashboard", "/dashboard", active === "dashboard")}
                </div>

                <div class="grid gap-1">
                  <div class="px-3 pt-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Game Management</div>
                  ${sideLink("Game List", "/admin/games", active === "games")}
                  ${sideLink("Current Game", "/admin/setup", active === "setup" || active === "live")}
                </div>

                <div class="grid gap-1">
                  <div class="px-3 pt-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Game Settings</div>
                  ${sideLink("Package List", "/admin/packages", active === "packages")}
                  ${role === "core" ? sideLink("Player Settings", "/admin/player", active === "player") : ""}
                  ${role === "core" ? sideLink("Event Setups", "/admin/events", active === "eventSetups") : ""}
                  ${role === "core" ? sideLink("Stock Settings", "/admin/stocks", active === "stockSettings") : ""}
                </div>

                <div class="grid gap-1">
                  <div class="px-3 pt-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Account Management</div>
                  ${role === "core" ? sideLink("Player Management", "/admin/player-management", active === "playerManagement") : ""}
                  ${role === "normal" ? sideLink(`Credits (${escapeHtml(String(normalAdmin?.credits ?? 0))})`, "/credits", active === "credits") : ""}
                  ${role === "core" ? sideLink("Core Console", "/core", active === "core") : ""}
                </div>
              </div>

              <div class="mt-auto"></div>
            </div>
          </div>
        </aside>

        <main class="col-span-12 md:col-span-9">
          ${content}
        </main>
      </div>
    </div>
  `;
}

function navigate(path) {
  window.location.hash = path;
}

function getRoute() {
  const raw = window.location.hash || "#/";
  const hash = raw.startsWith("#") ? raw.slice(1) : raw;
  const [path, queryString] = hash.split("?");
  const params = new URLSearchParams(queryString || "");
  return { path: path || "/", params };
}

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return "";
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getLang() {
  const raw = localStorage.getItem("stage2_lang");
  return raw === "en" ? "en" : "zh";
}

function getPhoneStyle() {
  const raw = localStorage.getItem("stage2_phone_style");
  return raw === "android" ? "android" : "iphone";
}

function getBrowserChrome() {
  const raw = localStorage.getItem("stage2_browser_chrome");
  if (raw === "safari") return "safari";
  if (raw === "chrome") return "chrome";
  return "none";
}

function t(key) {
  const lang = getLang();
  const dict = {
    home: { zh: "首页", en: "Home" },
    assets: { zh: "资产", en: "Assets" },
    invest: { zh: "投资", en: "Invest" },
    stocks: { zh: "股票", en: "Stocks" },
    activityLog: { zh: "活动日志", en: "Activity Log" },
    profile: { zh: "个人资料", en: "Profile" },
    close: { zh: "关闭", en: "Close" },
    quickBuyTitle: { zh: "输入三位数代码", en: "Enter 3-digit code" },
    quickBuyExample: { zh: "例如：123", en: "e.g. 123" },
    quickBuyError: { zh: "请输入 3 位数字代码", en: "Please enter 3 digits" },
    buy: { zh: "购买", en: "Buy" },
    cancel: { zh: "取消", en: "Cancel" },
    confirmYes: { zh: "是的", en: "Yes" },
    confirmTitle: { zh: "你确定要加入/购买：", en: "Confirm purchase:" },
    successTitle: { zh: "购买成功", en: "Purchase successful" },
  };
  const hit = dict[key];
  if (!hit) return key;
  return hit[lang] || hit.zh || key;
}

function layout({ title, content, active }) {
  const user = state.session.user;
  const role = getSessionRole();
  const playersPath = role === "player" ? "/player/home" : "/admin/player-management";
  const lang = getLang();

  return `
    <div class="min-h-screen">
      <header class="sticky top-0 z-10 border-b border-slate-200 bg-white/85 backdrop-blur">
        <div class="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div class="flex items-center gap-3">
            <button
              class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50"
              data-action="go" data-path="/"
            >Stage 2</button>
            <div class="hidden text-sm text-slate-500 sm:block">${escapeHtml(title)}</div>
          </div>

          <nav class="flex items-center gap-2">
            ${navLink("Dashboard", "/dashboard", active === "dashboard")}
            ${
              role === "player"
                ? navLink("Players", playersPath, active === "players")
                : `<button class="${
                    active === "players"
                      ? "rounded-lg px-3 py-2 text-sm font-semibold bg-slate-900 text-white"
                      : "rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                  }" data-action="demoPlayer">Players</button>`
            }
            ${navLink("Settings", "/settings", active === "settings")}
            ${navLink("Admin", "/admin/setup", active === "admin")}
          </nav>

          <div class="flex items-center gap-2">
            <div class="hidden text-sm text-slate-600 md:block">${user ? escapeHtml(user.email) : "Not signed in"}</div>
            <button class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50" data-action="toggleLang">${lang === "en" ? "中文" : "EN"}</button>
            ${state.session.isAuthed
              ? `<button class="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800" data-action="logout">Log out</button>`
              : `<button class="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800" data-action="go" data-path="/login">Log in</button>`}
          </div>
        </div>
      </header>

      <main class="mx-auto max-w-6xl px-4 py-6">
        ${content}
      </main>

      <footer class="border-t border-slate-200 bg-white">
        <div class="mx-auto max-w-6xl px-4 py-6 text-xs text-slate-500">
          Demo-only frontend. Data is mocked and stored in localStorage.
        </div>
      </footer>
    </div>
  `;
}

function navLink(label, path, isActive) {
  const base = "rounded-lg px-3 py-2 text-sm font-semibold";
  const cls = isActive
    ? `${base} bg-slate-900 text-white`
    : `${base} text-slate-700 hover:bg-slate-100`;

  return `<button class="${cls}" data-action="go" data-path="${path}">${escapeHtml(label)}</button>`;
}

function pageLogin() {
  const options = state.platform.normalAdmins
    .map((a) => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.name)} (${escapeHtml(a.email)}) — ${escapeHtml(String(a.credits))} credits</option>`)
    .join("\n");

  const content = `
    <div class="grid gap-6 md:grid-cols-2">
      <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 class="text-xl font-bold">Sign in (demo)</h1>
        <p class="mt-2 text-sm text-slate-600">Choose role. No password in this demo.</p>

        <form class="mt-5 grid gap-4" data-form="login">
          <div class="grid gap-2">
            <div class="text-sm font-semibold text-slate-700">Role</div>
            <div class="flex flex-wrap gap-3">
              <label class="flex items-center gap-2 text-sm">
                <input type="radio" name="role" value="normal" checked />
                <span>Normal Admin (needs credits)</span>
              </label>
              <label class="flex items-center gap-2 text-sm">
                <input type="radio" name="role" value="core" />
                <span>Core Admin</span>
              </label>
            </div>
          </div>

          <label class="grid gap-1" data-login-section="normal">
            <div class="text-sm font-semibold text-slate-700">Normal Admin account</div>
            <select name="adminId" class="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-slate-900">
              ${options}
            </select>
          </label>

          <label class="grid gap-1" data-login-section="email">
            <div class="text-sm font-semibold text-slate-700">Email</div>
            <input
              name="email"
              class="rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-slate-900"
              placeholder="coreadmin@demo.com"
              autocomplete="email"
            />
            <div class="text-xs text-slate-500">Normal admin email will be auto-filled from the selected account.</div>
          </label>

          <button class="rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800" type="submit">Continue</button>
        </form>
      </section>

      <section class="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 to-slate-700 p-6 text-white shadow-sm">
        <h2 class="text-lg font-bold">Stage 2 key rules</h2>
        <div class="mt-3 grid gap-2 text-sm text-white/90">
          <div class="rounded-xl bg-white/10 p-3">Core Admin can create Normal Admin accounts</div>
          <div class="rounded-xl bg-white/10 p-3">Normal Admin uses credits to create a room</div>
          <div class="rounded-xl bg-white/10 p-3">1 credit = 1 player slot (deducted on Create Room)</div>
        </div>
      </section>
    </div>
  `;

  return layout({ title: "Login", content, active: "" });
}

function requireAuth() {
  if (!state.session.isAuthed) {
    navigate("/login");
    return false;
  }
  return true;
}

function requireCoreAdmin() {
  if (!requireAuth()) return false;
  if (getSessionRole() !== "core") {
    navigate("/admin");
    return false;
  }
  return true;
}

function requireCoreForSettings() {
  if (!requireAuth()) return false;
  if (getSessionRole() !== "core") {
    navigate("/admin");
    return false;
  }
  return true;
}

function requireNormalOrCoreAdmin() {
  if (!requireAuth()) return false;
  const role = getSessionRole();
  if (role !== "core" && role !== "normal") {
    navigate("/login");
    return false;
  }
  return true;
}

function statCard(label, value) {
  return `
    <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">${escapeHtml(label)}</div>
      <div class="mt-2 text-2xl font-bold text-slate-900">${escapeHtml(value)}</div>
    </div>
  `;
}

function pageDashboard() {
  if (!requireAuth()) return "";

  const games = Array.isArray(state.platform?.games) ? state.platform.games : [];
  const players = games.flatMap((g) => (Array.isArray(g.players) ? g.players : []));
  const uniquePhones = new Set(players.map((p) => String(p?.phone || "").trim()).filter(Boolean));
  const total = uniquePhones.size;
  const active = players.length;
  const drafts = Math.max(0, total - active);

  const content = `
    <div class="grid gap-4">
      <section>
        <h1 class="text-2xl font-bold">Dashboard</h1>
        <p class="mt-1 text-sm text-slate-600">High-level overview (mock KPI cards). We’ll adapt these based on your Stage 1 screenshots.</p>
      </section>

      <section class="grid gap-3 sm:grid-cols-3">
        ${statCard("Total players", String(total))}
        ${statCard("Player records", String(active))}
        ${statCard("Other", String(drafts))}
      </section>

      <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div class="flex items-center justify-between gap-3">
          <div>
            <div class="text-lg font-bold">Quick actions</div>
            <div class="mt-1 text-sm text-slate-600">These are demo shortcuts; we can replace with Stage 2 core actions.</div>
          </div>
          <div class="flex gap-2">
            <button class="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800" data-action="go" data-path="/players">View players</button>
            <button class="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50" data-action="demoPlayer">Demo Player</button>
          </div>
        </div>
      </section>
    </div>
  `;

  return layout({ title: "Dashboard", content, active: "dashboard" });
}

function pagePlayers(params) {
  if (!requireAuth()) return "";

  const selectedPhone = String(params?.get("phone") || "").trim();
  const games = Array.isArray(state.platform?.games) ? state.platform.games : [];
  const entries = games.flatMap((g) => (Array.isArray(g.players) ? g.players.map((p) => ({ ...p, _game: g })) : []));

  const byPhone = new Map();
  for (const p of entries) {
    const phone = String(p.phone || "").trim();
    if (!phone) continue;
    const existing = byPhone.get(phone) || { phone, name: p.name || "Player", games: [] };
    existing.name = existing.name || p.name || "Player";
    existing.games.push({
      gameId: String(p._game?.id || ""),
      code: String(p._game?.code || ""),
      name: String(p._game?.name || ""),
      createdAt: String(p._game?.createdAt || ""),
      playerId: String(p.id || ""),
      cash: Number(p.cash || 0),
      assetsValue: Number(p.assetsValue || 0),
      totalValue: Number(p.totalValue || 0),
      passiveIncome: Number(p.passiveIncome || 0),
      passiveIncomeRatio: Number(p.passiveIncomeRatio || 0),
      happinessIndex: Number(p.happinessIndex || 0),
    });
    byPhone.set(phone, existing);
  }

  const list = Array.from(byPhone.values()).sort((a, b) => b.games.length - a.games.length);
  const selected = selectedPhone ? byPhone.get(selectedPhone) || null : null;

  const rows = list
    .map((p) => {
      const lastGame = p.games[0] || {};
      return `
        <tr class="border-t border-slate-200 hover:bg-slate-50">
          <td class="px-4 py-3">
            <button type="button" class="w-full text-left" data-action="openPlayer" data-phone="${escapeHtml(p.phone)}">
              <div class="text-sm font-semibold text-slate-900">${escapeHtml(String(p.name || "—"))}</div>
              <div class="mt-1 text-xs text-slate-500">${escapeHtml(p.phone)}</div>
            </button>
          </td>
          <td class="px-4 py-3 text-right text-xs font-semibold text-slate-700">${escapeHtml(String(p.games.length))}</td>
          <td class="px-4 py-3 text-xs text-slate-700">${escapeHtml(String(lastGame.code || ""))}</td>
          <td class="px-4 py-3 text-xs text-slate-700">${escapeHtml(String(lastGame.name || ""))}</td>
        </tr>
      `;
    })
    .join("");

  const content = `
    <div class="grid gap-4">
      <section>
        <h1 class="text-2xl font-bold">Players</h1>
        <p class="mt-1 text-sm text-slate-600">All players across games (grouped by phone).</p>
      </section>

      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div class="overflow-x-auto">
          <table class="w-full text-left">
            <thead class="bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th class="px-4 py-3">Player</th>
                <th class="px-4 py-3 text-right">Games</th>
                <th class="px-4 py-3">Last Game Code</th>
                <th class="px-4 py-3">Last Game</th>
              </tr>
            </thead>
            <tbody>
              ${rows || `<tr><td colspan="4" class="px-4 py-6 text-sm text-slate-600">No players.</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
    </div>
    ${
      selected
        ? (() => {
            const gamesRows = selected.games
              .slice()
              .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
              .map(
                (g) => `
                  <tr class="border-t border-slate-200">
                    <td class="px-4 py-3 text-sm font-semibold text-slate-900">${escapeHtml(String(g.code || ""))}</td>
                    <td class="px-4 py-3 text-sm text-slate-700">${escapeHtml(String(g.name || ""))}</td>
                    <td class="px-4 py-3 text-sm text-slate-700">${escapeHtml(String(g.playerId || ""))}</td>
                    <td class="px-4 py-3 text-sm text-slate-600">${escapeHtml(formatDate(g.createdAt || ""))}</td>
                  </tr>
                `,
              )
              .join("");

            const last = selected.games[0] || {};
            const kpi = (label, value) => `
              <div class="rounded-xl border border-slate-200 bg-white p-4">
                <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">${escapeHtml(label)}</div>
                <div class="mt-2 text-lg font-bold text-slate-900">${escapeHtml(String(value))}</div>
              </div>
            `;

            return `
              <div class="fixed inset-0 z-50">
                <div class="absolute inset-0 bg-black/40" data-action="closePlayerPanel"></div>
                <div class="absolute inset-0 grid place-items-center p-4">
                  <div class="h-[90vh] w-[90vw] max-w-5xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                    <div class="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4">
                      <div>
                        <div class="text-lg font-bold">Player Details</div>
                        <div class="mt-1 text-xs text-slate-500">${escapeHtml(String(selected.name || "—"))} • ${escapeHtml(String(selected.phone || ""))}</div>
                      </div>
                      <div class="flex items-center gap-2">
                        <button class="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800" data-action="go" data-path="/player/home?phone=${encodeURIComponent(selected.phone)}">Open phone view</button>
                        <button class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50" data-action="closePlayerPanel">Close</button>
                      </div>
                    </div>
                    <div class="h-[calc(90vh-64px)] overflow-y-auto p-5">
                      <div class="grid gap-4">
                        <div class="grid gap-3 md:grid-cols-4">
                          ${kpi("Games", selected.games.length)}
                          ${kpi("Cash", last.cash ?? 0)}
                          ${kpi("Assets", last.assetsValue ?? 0)}
                          ${kpi("Happiness", last.happinessIndex ?? 0)}
                        </div>

                        <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                          <div class="px-5 py-4 text-sm font-bold">Games</div>
                          <div class="overflow-x-auto">
                            <table class="w-full text-left">
                              <thead class="bg-slate-50 text-xs font-semibold text-slate-600">
                                <tr>
                                  <th class="px-4 py-3">Game Code</th>
                                  <th class="px-4 py-3">Game</th>
                                  <th class="px-4 py-3">Player ID</th>
                                  <th class="px-4 py-3">Created</th>
                                </tr>
                              </thead>
                              <tbody>
                                ${gamesRows || `<tr><td colspan="4" class="px-4 py-6 text-sm text-slate-600">No games.</td></tr>`}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            `;
          })()
        : ""
    }
  `;

  return layout({ title: "Players", content, active: "players" });
}

function renderInvestConfirmModal(params, investments = []) {
  const confirmInvId = String(params?.get("confirmInv") || "");
  const confirmAction = String(params?.get("confirmAction") || ""); // "buy" or "sell"
  const confirmAmount = String(params?.get("confirmAmount") || "");
  const isSuccess = String(params?.get("investSuccess") || "") === "1";
  const successAction = String(params?.get("successAction") || confirmAction); // Preserve action type for success message
  
  if (!confirmInvId && !isSuccess) return "";
  
  let investment = investments.find(inv => inv.id === confirmInvId);
  // If not found in investments array, create a default for credit card or portfolio sell
  if (!investment && !isSuccess) {
    if (confirmInvId === "creditcard") {
      investment = { id: "creditcard", name: "信用卡" };
    } else if (confirmAction === "sell" && String(params?.get("confirmName") || "")) {
      // Portfolio sell - use name from params
      investment = { id: confirmInvId, name: String(params?.get("confirmName") || confirmInvId) };
    } else {
      return "";
    }
  }

  if (isSuccess) {
    return `
      <div class="fixed inset-0 z-50">
        <style>
          @keyframes qb-pop {
            0% { transform: translateY(10px) scale(0.98); opacity: 0; }
            70% { transform: translateY(0) scale(1.02); opacity: 1; }
            100% { transform: translateY(0) scale(1); opacity: 1; }
          }
        </style>
        <div class="absolute inset-0 bg-black/20"></div>
        <div class="absolute inset-0 grid place-items-center p-5">
          <div class="w-full max-w-sm overflow-hidden rounded-[28px] bg-white shadow-2xl" style="animation: qb-pop 420ms ease-out;">
            <div class="p-6 text-center">
              <div class="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                <div class="text-3xl font-extrabold">✓</div>
              </div>
              <div class="mt-4 text-base font-extrabold text-slate-900">${
                successAction === "buy" ? "购买成功" :
                successAction === "sell" ? "出售成功" :
                successAction === "loan" ? "贷款成功" :
                successAction === "repay" ? "还款成功" :
                "操作成功"
              }</div>
              <div class="mt-2 text-sm font-semibold text-slate-600">操作已完成</div>
              <button class="mt-6 w-full rounded-2xl bg-slate-900 px-4 py-3 text-base font-extrabold text-white" data-action="closeInvestModal">返回</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  const getActionText = (action) => {
    if (action === "buy") return "购买";
    if (action === "sell") return "出售";
    if (action === "loan") return "贷款";
    if (action === "repay") return "还款";
    return "操作";
  };

  const actionText = getActionText(confirmAction);
  const amountNum = Number(confirmAmount || 0);
  const amountFormatted = amountNum.toLocaleString();
  const isCreditCard = confirmInvId === "creditcard";
  const isStock = ["MBB", "GOLD", "BTC", "1231"].includes(confirmInvId);
  const isPortfolioSell = confirmAction === "sell" && String(params?.get("confirmValue") || "");
  const stockPrice = 8.95; // Price per unit for stocks
  const cost = isStock ? (amountNum * stockPrice).toFixed(2) : amountFormatted;
  const portfolioValue = isPortfolioSell ? String(params?.get("confirmValue") || "0") : "";
  const questionText = isCreditCard 
    ? `确定要${escapeHtml(actionText)}吗？`
    : `确定要${escapeHtml(actionText)}此投资吗？`;

  return `
    <div class="fixed inset-0 z-50">
      <div class="absolute inset-0 bg-black/40" data-action="closeInvestModal"></div>
      <div class="absolute inset-0 grid place-items-center p-5">
        <div class="w-full max-w-sm overflow-hidden rounded-[28px] bg-white shadow-2xl">
          <div class="p-6 text-center">
            <div class="text-lg font-extrabold text-slate-900">确认${escapeHtml(actionText)}</div>
            <div class="mt-3 text-2xl font-extrabold text-slate-900">${escapeHtml(investment.name)}</div>
            ${isPortfolioSell ? `
              <div class="mt-4 text-base font-semibold text-slate-600">数额：${escapeHtml(amountFormatted)}</div>
              <div class="mt-2 text-base font-semibold text-slate-600">价值：RM ${escapeHtml(Number(portfolioValue).toLocaleString())}</div>
            ` : isStock ? `
              <div class="mt-4 text-base font-semibold text-slate-600">数额：${escapeHtml(amountFormatted)}</div>
              <div class="mt-2 text-base font-semibold text-slate-600">成本：RM ${escapeHtml(cost)}</div>
            ` : `
              <div class="mt-4 text-base font-semibold text-slate-600">金额：RM ${escapeHtml(cost)}</div>
            `}
            <div class="mt-2 text-sm font-semibold text-slate-400">${questionText}</div>
          </div>
          <div class="px-6 pb-6">
            <button class="w-full rounded-2xl ${confirmAction === "sell" ? "bg-rose-600" : "bg-emerald-700"} px-4 py-4 text-base font-extrabold text-white" data-action="confirmInvestAction" data-investment="${escapeHtml(confirmInvId)}" data-action-type="${escapeHtml(confirmAction)}">确认${escapeHtml(actionText)}</button>
            <button class="mt-4 w-full bg-transparent py-3 text-base font-extrabold text-slate-400" data-action="closeInvestModal">${escapeHtml(t("cancel"))}</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderSellModal(params, investments = []) {
  const sellIndex = String(params?.get("sell") || "");
  const isConfirm = String(params?.get("sellConfirm") || "") === "1";
  const isSuccess = String(params?.get("sellSuccess") || "") === "1";
  
  if (!sellIndex && !isSuccess) return "";
  
  const index = Number(sellIndex);
  const investment = investments && investments[index] ? investments[index] : null;
  if (!investment && !isSuccess) {
    // If investment not found but we have sellIndex, use default values
    if (sellIndex && !isSuccess) {
      const name = String(params?.get("name") || "投资");
      const valuation = String(params?.get("valuation") || "0");
      return `
        <div class="fixed inset-0 z-50">
          <div class="absolute inset-0 bg-black/40" data-action="closeSellModal"></div>
          <div class="absolute inset-0 grid place-items-center p-5">
            <div class="w-full max-w-sm overflow-hidden rounded-[28px] bg-white shadow-2xl">
              <div class="p-6 text-center">
                ${isConfirm
                  ? `
                    <div class="text-lg font-extrabold text-slate-900">确认卖出</div>
                    <div class="mt-3 text-2xl font-extrabold text-slate-900">${escapeHtml(name)}</div>
                    <div class="mt-4 text-base font-semibold text-slate-600">估值：RM ${escapeHtml(Number(valuation).toLocaleString())}</div>
                    <div class="mt-2 text-sm font-semibold text-slate-400">确定要卖出此投资吗？</div>
                  `
                  : `
                    <div class="text-lg font-extrabold text-slate-900">卖出投资</div>
                    <div class="mt-3 text-2xl font-extrabold text-slate-900">${escapeHtml(name)}</div>
                    <div class="mt-4 text-base font-semibold text-slate-600">估值：RM ${escapeHtml(Number(valuation).toLocaleString())}</div>
                  `}
              </div>
              ${isConfirm
                ? `
                  <div class="px-6 pb-6">
                    <button class="w-full rounded-2xl bg-rose-600 px-4 py-4 text-base font-extrabold text-white" data-action="confirmSell" data-investment="${escapeHtml(sellIndex)}">确认卖出</button>
                    <button class="mt-4 w-full bg-transparent py-3 text-base font-extrabold text-slate-400" data-action="closeSellModal">${escapeHtml(t("cancel"))}</button>
                  </div>
                `
                : `
                  <div class="px-6 pb-6">
                    <button class="w-full rounded-2xl bg-rose-600 px-4 py-4 text-base font-extrabold text-white" data-action="openSellConfirm" data-investment="${escapeHtml(sellIndex)}">卖出（100%）</button>
                    <button class="mt-4 w-full bg-transparent py-3 text-base font-extrabold text-slate-400" data-action="closeSellModal">${escapeHtml(t("cancel"))}</button>
                  </div>
                `}
            </div>
          </div>
        </div>
      `;
    }
    return "";
  }

  if (isSuccess) {
    return `
      <div class="fixed inset-0 z-50">
        <style>
          @keyframes qb-pop {
            0% { transform: translateY(10px) scale(0.98); opacity: 0; }
            70% { transform: translateY(0) scale(1.02); opacity: 1; }
            100% { transform: translateY(0) scale(1); opacity: 1; }
          }
        </style>
        <div class="absolute inset-0 bg-black/20"></div>
        <div class="absolute inset-0 grid place-items-center p-5">
          <div class="w-full max-w-sm overflow-hidden rounded-[28px] bg-white shadow-2xl" style="animation: qb-pop 420ms ease-out;">
            <div class="p-6 text-center">
              <div class="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                <div class="text-3xl font-extrabold">✓</div>
              </div>
              <div class="mt-4 text-base font-extrabold text-slate-900">卖出成功</div>
              <div class="mt-2 text-sm font-semibold text-slate-600">已成功卖出投资</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  const valuation = investment.valuation.toLocaleString();
  const name = investment.name;

  return `
    <div class="fixed inset-0 z-50">
      <div class="absolute inset-0 bg-black/40" data-action="closeSellModal"></div>
      <div class="absolute inset-0 grid place-items-center p-5">
        <div class="w-full max-w-sm overflow-hidden rounded-[28px] bg-white shadow-2xl">
          <div class="p-6 text-center">
            ${isConfirm
              ? `
                <div class="text-lg font-extrabold text-slate-900">确认卖出</div>
                <div class="mt-3 text-2xl font-extrabold text-slate-900">${escapeHtml(name)}</div>
                <div class="mt-4 text-base font-semibold text-slate-600">估值：RM ${escapeHtml(valuation)}</div>
                <div class="mt-2 text-sm font-semibold text-slate-400">确定要卖出此投资吗？</div>
              `
              : `
                <div class="text-lg font-extrabold text-slate-900">卖出投资</div>
                <div class="mt-3 text-2xl font-extrabold text-slate-900">${escapeHtml(name)}</div>
                <div class="mt-4 text-base font-semibold text-slate-600">估值：RM ${escapeHtml(valuation)}</div>
              `}
          </div>
          ${isConfirm
            ? `
              <div class="px-6 pb-6">
                <button class="w-full rounded-2xl bg-rose-600 px-4 py-4 text-base font-extrabold text-white" data-action="confirmSell" data-investment="${escapeHtml(index)}">确认卖出</button>
                <button class="mt-4 w-full bg-transparent py-3 text-base font-extrabold text-slate-400" data-action="closeSellModal">${escapeHtml(t("cancel"))}</button>
              </div>
            `
            : `
              <div class="px-6 pb-6">
                <button class="w-full rounded-2xl bg-rose-600 px-4 py-4 text-base font-extrabold text-white" data-action="openSellConfirm" data-investment="${escapeHtml(index)}">卖出（100%）</button>
                <button class="mt-4 w-full bg-transparent py-3 text-base font-extrabold text-slate-400" data-action="closeSellModal">${escapeHtml(t("cancel"))}</button>
              </div>
            `}
        </div>
      </div>
    </div>
  `;
}

function renderQuickBuyModal(params) {
  const isOpen = String(params?.get("qb") || "") === "1";
  const isConfirm = String(params?.get("qbc") || "") === "1";
  const isSuccess = String(params?.get("qbs") || "") === "1";
  if (!isOpen && !isConfirm && !isSuccess) return "";
  const code = String(params?.get("code") || "");
  const err = String(params?.get("qberr") || "");
  const required = "RM30,000";

  if (isSuccess) {
    const msg = `Purchased: 高级公寓（30%折扣）${code ? ` (code ${escapeHtml(code)})` : ""}`;
    return `
      <div class="fixed inset-0 z-50">
        <style>
          @keyframes qb-pop {
            0% { transform: translateY(10px) scale(0.98); opacity: 0; }
            70% { transform: translateY(0) scale(1.02); opacity: 1; }
            100% { transform: translateY(0) scale(1); opacity: 1; }
          }
        </style>
        <div class="absolute inset-0 bg-black/20"></div>
        <div class="absolute inset-0 grid place-items-center p-5">
          <div class="w-full max-w-sm overflow-hidden rounded-[28px] bg-white shadow-2xl" style="animation: qb-pop 420ms ease-out;">
            <div class="p-6 text-center">
              <div class="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                <div class="text-3xl font-extrabold">✓</div>
              </div>
              <div class="mt-4 text-base font-extrabold text-slate-900">${escapeHtml(t("successTitle"))}</div>
              <div class="mt-2 text-sm font-semibold text-slate-600">${msg}</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="fixed inset-0 z-50">
      <div class="absolute inset-0 bg-emerald-700/90" data-action="closeQuickBuy"></div>
      <div class="absolute inset-0 grid place-items-center p-5">
        <div class="w-full max-w-sm overflow-hidden rounded-[28px] bg-white shadow-2xl">
          <div class="p-6 text-center">
            ${isConfirm
              ? `
                <div class="text-lg font-extrabold text-slate-900">${escapeHtml(t("confirmTitle"))}</div>
                <div class="mt-3 text-3xl font-extrabold text-slate-900">高级公寓（30%折扣）</div>
                <div class="mt-4 text-lg font-extrabold text-slate-400">需要： <span class=\"text-slate-400\">${escapeHtml(required)}</span></div>
              `
              : `
                <div class="text-lg font-extrabold text-slate-900">${escapeHtml(t("quickBuyTitle"))}</div>
                <div class="mt-2 text-sm font-semibold text-slate-400">${escapeHtml(t("quickBuyExample"))}</div>
                ${
                  err
                    ? `<div class="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">${escapeHtml(t("quickBuyError"))}</div>`
                    : ""
                }
                <form class="mt-5 grid gap-3" data-form="quickBuy">
                  <input
                    name="code"
                    inputmode="numeric"
                    maxlength="3"
                    class="w-full rounded-2xl border ${
                      err ? "border-rose-300" : "border-slate-200"
                    } px-4 py-4 text-center text-2xl font-extrabold tracking-widest text-slate-900 outline-none focus:border-emerald-600"
                    value="${escapeHtml(code)}"
                    placeholder="000"
                    required
                  />
                  <button class="mt-1 w-full rounded-2xl bg-emerald-700 px-4 py-4 text-base font-extrabold text-white" type="submit">${escapeHtml(t("buy"))}</button>
                </form>
              `}
          </div>
          ${isConfirm
            ? `
              <div class="px-6 pb-6">
                <button class="w-full rounded-2xl bg-emerald-700 px-4 py-4 text-base font-extrabold text-white" data-action="quickBuyConfirmYes">${escapeHtml(t("confirmYes"))}</button>
                <button class="mt-4 w-full bg-transparent py-3 text-base font-extrabold text-slate-400" data-action="closeQuickBuy">${escapeHtml(t("cancel"))}</button>
              </div>
            `
            : `
              <div class="px-6 pb-6">
                <button class="w-full bg-transparent py-3 text-base font-extrabold text-slate-400" data-action="closeQuickBuy">${escapeHtml(t("cancel"))}</button>
              </div>
            `}
        </div>
      </div>
    </div>
  `;
}

function renderAssetDetailsModal(params, allInvestments = []) {
  const assetId = String(params?.get("asset") || "");
  if (!assetId) return "";
  
  const asset = allInvestments.find((inv) => inv.id === assetId);
  if (!asset) return "";
  
  const netValue = asset.valuation - asset.loan;
  const returnRate = asset.payment > 0 ? ((asset.cashFlow / asset.payment) * 100).toFixed(2) : "0.00";
  
  return `
    <div class="fixed inset-0 z-50">
      <div class="absolute inset-0 bg-black/60" data-action="closeAssetDetails"></div>
      <div class="absolute inset-0 grid place-items-center p-4 pointer-events-none">
        <div class="w-full max-w-sm rounded-[32px] bg-white shadow-2xl pointer-events-auto flex flex-col max-h-[70vh] overflow-hidden">
          <div class="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 flex-shrink-0 rounded-t-[32px]">
            <div>
              <div class="text-base font-extrabold text-slate-900">${escapeHtml(asset.name)}</div>
              <div class="mt-1">
                <span class="rounded-full border border-indigo-300 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-700">${escapeHtml(asset.tag)}</span>
              </div>
            </div>
            <button class="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50" data-action="closeAssetDetails">${escapeHtml(t("close"))}</button>
          </div>
          <div class="px-4 py-4 overflow-y-auto flex-1">
            <div class="grid gap-3">
              <div class="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <div class="text-[10px] font-semibold text-slate-500 mb-3">资产概览</div>
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <div class="text-[10px] font-semibold text-slate-400">估值</div>
                    <div class="mt-0.5 text-base font-extrabold text-slate-900">RM ${escapeHtml(asset.valuation.toLocaleString())}</div>
                  </div>
                  <div>
                    <div class="text-[10px] font-semibold text-slate-400">贷款</div>
                    <div class="mt-0.5 text-base font-extrabold text-slate-900">RM ${escapeHtml(asset.loan.toLocaleString())}</div>
                  </div>
                  <div>
                    <div class="text-[10px] font-semibold text-slate-400">净值</div>
                    <div class="mt-0.5 text-base font-extrabold text-emerald-600">RM ${escapeHtml(netValue.toLocaleString())}</div>
                  </div>
                  <div>
                    <div class="text-[10px] font-semibold text-slate-400">类别</div>
                    <div class="mt-0.5 text-xs font-extrabold text-slate-900">${escapeHtml(asset.category === "business" ? "Business" : asset.category === "asset" ? "Asset" : "Others")}</div>
                  </div>
                </div>
              </div>
              
              <div class="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <div class="text-[10px] font-semibold text-slate-500 mb-3">现金流信息</div>
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <div class="text-[10px] font-semibold text-slate-400">月现金流</div>
                    <div class="mt-0.5 text-base font-extrabold text-slate-900">RM ${escapeHtml(asset.cashFlow.toLocaleString())}</div>
                  </div>
                  <div>
                    <div class="text-[10px] font-semibold text-slate-400">初始付款</div>
                    <div class="mt-0.5 text-base font-extrabold text-slate-900">RM ${escapeHtml(asset.payment.toLocaleString())}</div>
                  </div>
                  ${asset.payment > 0 ? `
                    <div class="col-span-2">
                      <div class="text-[10px] font-semibold text-slate-400">回报率</div>
                      <div class="mt-0.5 text-base font-extrabold text-emerald-600">${escapeHtml(returnRate)}%</div>
                    </div>
                  ` : ""}
                </div>
              </div>
              
              <div class="rounded-2xl border border-slate-200 bg-white p-3">
                <div class="text-[10px] font-semibold text-slate-500 mb-3">详细信息</div>
                <div class="space-y-2 text-xs">
                  <div class="flex items-center justify-between">
                    <div class="font-semibold text-slate-600">购买日期</div>
                    <div class="font-extrabold text-slate-900">2024/01/15</div>
                  </div>
                  <div class="flex items-center justify-between">
                    <div class="font-semibold text-slate-600">持有期限</div>
                    <div class="font-extrabold text-slate-900">12 个月</div>
                  </div>
                  <div class="flex items-center justify-between">
                    <div class="font-semibold text-slate-600">状态</div>
                    <div class="font-extrabold text-emerald-600">持有中</div>
                  </div>
                </div>
              </div>
              
              <button class="w-full rounded-2xl bg-rose-100 px-4 py-3 text-sm font-extrabold text-rose-600" type="button" data-action="openSellModal" data-investment="${escapeHtml(allInvestments.findIndex((inv) => inv.id === assetId))}" data-name="${escapeHtml(asset.name)}" data-valuation="${escapeHtml(asset.valuation)}">卖出（100%）</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function pagePlayerHome(params) {
  const u = getSessionPlayer();
  if (!u) {
    navigate("/player/login");
    return "";
  }

  const phone = String(params?.get("phone") || u.phone || "").trim();
  const games = Array.isArray(state.platform?.games) ? state.platform.games : [];
  const matches = games
    .flatMap((g) => (Array.isArray(g.players) ? g.players.map((p) => ({ ...p, _game: g })) : []))
    .filter((p) => String(p.phone || "").trim() === phone);
  const latest = matches[0] || {};

  const activeIncome = Math.max(0, Number(state.admin?.game?.config?.startingIncome || 0));
  const passiveIncome = Math.max(0, Number(latest.passiveIncome || 0));
  const totalIncome = activeIncome + passiveIncome;
  const totalExpense = Math.max(0, Number(state.admin?.game?.config?.startingExpenses || 0));
  const cashFlow = totalIncome - totalExpense;
  const cash = Number(latest.cash || 0);
  const passiveRatio = Number(latest.passiveIncomeRatio || 0);
  const happiness = Number(latest.happinessIndex || 0);
  const playerId = String(latest.id || u.playerId || "");
  const age = String(state.admin?.game?.config?.startingAge || 35);

  const tab = String(params?.get("tab") || "income");
  const displayName = String(latest.name || u.name || "姓名");

  const tabBtn = (label, id) => {
    const active = tab === id;
    const cls = active
      ? "bg-white text-emerald-700 shadow"
      : "bg-transparent text-slate-400";
    return `<button class="w-full rounded-2xl px-4 py-3 text-sm font-semibold ${cls}" data-action="go" data-path="/player/home?phone=${encodeURIComponent(phone)}&tab=${encodeURIComponent(id)}">${escapeHtml(label)}</button>`;
  };

  const money = (n) => {
    const v = Number(n || 0);
    return `RM ${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const metric = (iconSvg, label, value) => `
    <div class="flex items-start gap-2">
      <div class="grid h-7 w-7 place-items-center rounded-full bg-slate-100 text-slate-700 flex-shrink-0">
        ${iconSvg}
      </div>
      <div class="min-w-0">
        <div class="text-[10px] font-semibold text-slate-500">${escapeHtml(label)}</div>
        <div class="mt-0.5 text-base font-extrabold text-slate-900">${escapeHtml(String(value))}</div>
      </div>
    </div>
  `;

  const actionLink = (label, type) => `
    <button class="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700" data-action="toggleDetails" data-type="${escapeHtml(type)}">
      <span class="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1">👁</span>
      <span>${escapeHtml(label)}</span>
    </button>
  `;

  const showIncomeDetails = String(params?.get("showIncomeDetails") || "") === "1";
  const showExpenseDetails = String(params?.get("showExpenseDetails") || "") === "1";

  const incomeDetailsDropdown = showIncomeDetails ? `
    <div class="mt-4 border-t border-white/20 pt-4">
      <div class="text-xs font-semibold text-white/80 mb-3">用户总收入明细</div>
      <div class="grid gap-3">
        <div class="flex items-center justify-between">
          <span class="text-sm text-white/90">生活费用</span>
          <span class="text-sm font-extrabold text-white">${escapeHtml(money(activeIncome))}</span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-sm text-white/90">信用卡债务</span>
          <span class="text-sm font-extrabold text-white">0.20</span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-sm text-white/90">个人贷款</span>
          <span class="text-sm font-extrabold text-white">0.40</span>
        </div>
      </div>
    </div>
  ` : "";

  const expenseDetailsDropdown = showExpenseDetails ? `
    <div class="mt-4 border-t border-slate-200 pt-4">
      <div class="text-xs font-semibold text-slate-500 mb-3">用户支出明细</div>
      <div class="grid gap-3">
        <div class="flex items-center justify-between">
          <span class="text-sm text-slate-700">生活费用</span>
          <span class="text-sm font-extrabold text-slate-900">${escapeHtml(money(totalExpense))}</span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-sm text-slate-700">信用卡债务</span>
          <span class="text-sm font-extrabold text-slate-900">0.20</span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-sm text-slate-700">个人贷款</span>
          <span class="text-sm font-extrabold text-slate-900">0.40</span>
        </div>
      </div>
    </div>
  ` : "";

  const incomeBody = `
    <div class="grid gap-3">
      <div class="rounded-3xl bg-gradient-to-br from-emerald-700 to-emerald-900 p-4 text-white">
        <div class="flex items-start justify-between gap-3">
          <div class="flex-1">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              <div class="text-xs font-semibold text-white/90">总收入</div>
            </div>
            <div class="mt-2 text-2xl font-extrabold tracking-tight">${escapeHtml(money(totalIncome))}</div>
          </div>
          <div>${actionLink("查看详情", "income")}</div>
        </div>
        ${incomeDetailsDropdown}
      </div>

      <div class="grid grid-cols-2 gap-3 px-1">
        ${metric(`<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>`, "主动收入", money(activeIncome).replace("RM ", ""))}
        ${metric(`<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z" /></svg>`, "被动收入", money(passiveIncome).replace("RM ", ""))}
      </div>

      <div class="rounded-3xl bg-slate-50 p-4">
        <div class="flex items-start justify-between gap-3">
          <div class="flex-1">
            <div class="flex items-center gap-2">
              <svg class="h-4 w-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              <div class="text-xs font-semibold text-slate-500">总支出</div>
            </div>
            <div class="mt-1.5 text-xl font-extrabold text-slate-900">${escapeHtml(money(totalExpense))}</div>
          </div>
          <div>${actionLink("查看详情", "expense")}</div>
        </div>
        ${expenseDetailsDropdown}
      </div>

      <div class="rounded-3xl border border-slate-200 bg-white p-3">
        <div class="flex items-center gap-3">
          <div class="text-xs font-semibold text-slate-500 whitespace-nowrap">被动收入比例</div>
          <div class="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
            <div class="h-full bg-gradient-to-r from-emerald-500 to-emerald-600 rounded-full transition-all duration-300" style="width: ${Math.min(100, Math.max(0, passiveRatio))}%"></div>
          </div>
          <div class="text-xs font-extrabold text-slate-900 whitespace-nowrap">${escapeHtml(String(Math.round(passiveRatio)))}%</div>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3 px-1">
        <div>
          <div class="text-[10px] font-semibold text-slate-500">现金流 (RM)</div>
          <div class="mt-0.5 text-lg font-extrabold text-slate-900">${escapeHtml(cashFlow.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}</div>
        </div>
        <div>
          <div class="text-[10px] font-semibold text-slate-500">幸福指数</div>
          <div class="mt-0.5 flex items-center gap-1.5 text-lg font-extrabold text-slate-900"><span>☺</span><span>${escapeHtml(String(happiness))}</span></div>
        </div>
        <div>
          <div class="text-[10px] font-semibold text-slate-500">现金 (RM)</div>
          <div class="mt-0.5 text-lg font-extrabold text-slate-900">${escapeHtml(cash.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}</div>
        </div>
        <div>
          <div class="text-[10px] font-semibold text-slate-500">保护指数</div>
          <div class="mt-0.5 flex items-center gap-1.5 text-lg font-extrabold text-slate-900"><span>🛡</span><span>${escapeHtml(String(Math.round((cash / Math.max(1, totalExpense * 6)) * 100)))}</span></div>
        </div>
      </div>
    </div>
  `;

  // Assets (from assets page)
  const assets = [
    {
      name: "迷你仓投资",
      tag: "投资",
      cashFlow: 500,
      payment: 0,
      valuation: 700000,
      loan: 700000,
    },
    {
      name: "市区公寓",
      tag: "房地产",
      cashFlow: 4000,
      payment: 100000,
      valuation: 900000,
      loan: 800000,
    },
  ];
  const assetsTotal = assets.reduce((sum, inv) => sum + inv.valuation, 0);

  // Stocks (from stock portfolio)
  const stockHoldings = [
    { name: "Maybank", sym: "MBB", value: 840 },
    { name: "Gold", sym: "GOLD", value: 240 },
    { name: "Bitcoin", sym: "BTC", value: 120 },
    { name: "Nvidia", sym: "1231", value: 495 },
  ];
  const stocksTotal = stockHoldings.reduce((sum, h) => sum + Number(h.value || 0), 0);

  // Investments (FD and Mutual Funds)
  const investments = [
    { id: "fd", name: "定期存款（FD）", owned: "RM20,000", annualReturn: "4.50%" },
    { id: "mutual", name: "共同基金", owned: "RM0", annualReturn: "6.50%" },
  ];
  const parseOwned = (str) => {
    const num = str.replace(/[RM,\s]/g, "");
    return Number(num) || 0;
  };
  const investmentsTotal = investments.reduce((sum, inv) => sum + parseOwned(inv.owned), 0);

  // Total value (including current cash)
  const totalValue = assetsTotal + stocksTotal + investmentsTotal + cash;
  const formattedTotal = totalValue.toLocaleString();
  const formattedCash = cash.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const assetCard = (inv, index, isLast) => `
    <div class="flex items-center justify-between gap-4 ${isLast ? '' : 'border-b border-slate-200'} py-3">
      <div class="flex-1">
        <div class="flex items-center gap-3 mb-1">
          <div class="text-base font-extrabold text-slate-900">${escapeHtml(inv.name)}</div>
          <span class="rounded-full border border-indigo-300 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">${escapeHtml(inv.tag)}</span>
        </div>
        <div class="flex items-center gap-4 text-sm">
          <div class="flex items-center gap-2">
            <span class="text-slate-400">估值</span>
            <span class="font-extrabold text-slate-900">RM ${escapeHtml(inv.valuation.toLocaleString())}</span>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-slate-400">贷款</span>
            <span class="font-extrabold text-slate-900">RM ${escapeHtml(inv.loan.toLocaleString())}</span>
          </div>
        </div>
      </div>
    </div>
  `;

  const stockCard = (holding) => `
    <div class="flex items-center justify-between gap-3">
      <div class="text-sm font-semibold text-slate-500">${escapeHtml(holding.name)}</div>
      <div class="text-sm font-extrabold text-slate-900">RM ${escapeHtml(String(holding.value))}</div>
    </div>
  `;

  const investmentCard = (inv) => `
    <div class="flex items-center justify-between gap-3">
      <div class="text-sm font-semibold text-slate-500">${escapeHtml(inv.name)}</div>
      <div class="text-sm font-extrabold text-slate-900">${escapeHtml(inv.owned)}</div>
    </div>
  `;

  const assetsOverviewBody = `
    <div class="grid gap-4">
      <div class="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="text-sm font-semibold text-slate-500">总价值</div>
        <div class="mt-2 text-3xl font-extrabold text-slate-900">RM ${escapeHtml(formattedTotal)}</div>
      </div>

      <div class="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="text-lg font-extrabold text-slate-900 mb-4">资产</div>
        ${assets.map((inv, index) => assetCard(inv, index, index === assets.length - 1)).join("")}
      </div>

      <div class="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="text-lg font-extrabold text-slate-900 mb-4">股票</div>
        <div class="grid gap-3">
          ${stockHoldings.map(stockCard).join("")}
        </div>
        <div class="mt-4 border-t border-slate-200 pt-4">
          <div class="flex items-center justify-between">
            <div class="text-sm font-extrabold text-slate-900">总计</div>
            <div class="text-lg font-extrabold text-slate-900">RM ${escapeHtml(String(stocksTotal))}</div>
          </div>
        </div>
      </div>

      <div class="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="text-lg font-extrabold text-slate-900 mb-4">投资</div>
        <div class="grid gap-3">
          ${investments.map(investmentCard).join("")}
        </div>
        <div class="mt-4 border-t border-slate-200 pt-4">
          <div class="flex items-center justify-between">
            <div class="text-sm font-extrabold text-slate-900">总计</div>
            <div class="text-lg font-extrabold text-slate-900">RM ${escapeHtml(investmentsTotal.toLocaleString())}</div>
          </div>
        </div>
      </div>

      <div class="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="text-sm font-semibold text-slate-500">当前现金</div>
        <div class="mt-2 text-3xl font-extrabold text-slate-900">RM ${escapeHtml(formattedCash)}</div>
      </div>
    </div>
  `;

  const homeBody = `
    <div class="grid gap-4">
      <div class="mt-1 rounded-3xl bg-slate-100 p-1">
        <div class="grid grid-cols-2 gap-1">
          ${tabBtn("我的收入", "income")}
          ${tabBtn("我的资产", "assets")}
        </div>
      </div>
      ${tab === "assets" ? assetsOverviewBody : incomeBody}
    </div>
  `;

  return playerPhoneShell(params, { title: t("home"), body: homeBody, activeNav: "home" });
}

function pagePlayerAssets(params) {
  const u = getSessionPlayer();
  if (!u) {
    navigate("/player/login");
    return "";
  }
  const phone = String(params?.get("phone") || u.phone || "").trim();

  // Get player data from games
  const games = Array.isArray(state.platform?.games) ? state.platform.games : [];
  const matches = games
    .flatMap((g) => (Array.isArray(g.players) ? g.players.map((p) => ({ ...p, _game: g })) : []))
    .filter((p) => String(p.phone || "").trim() === phone);
  const latest = matches[0] || {};
  const cash = Number(latest.cash || 0);

  const category = String(params?.get("category") || "asset");
  const selectedAssetId = String(params?.get("asset") || "");
  
  // Categorize investments
  const businessInvestments = [
    {
      id: "biz_1",
      name: "餐厅投资",
      tag: "生意",
      cashFlow: 3000,
      payment: 50000,
      valuation: 500000,
      loan: 400000,
      category: "business",
    },
    {
      id: "biz_2",
      name: "零售店",
      tag: "生意",
      cashFlow: 2500,
      payment: 30000,
      valuation: 350000,
      loan: 250000,
      category: "business",
    },
  ];
  
  const assetInvestments = [
    {
      id: "asset_1",
      name: "迷你仓投资",
      tag: "投资",
      cashFlow: 500,
      payment: 0,
      valuation: 700000,
      loan: 700000,
      category: "asset",
    },
    {
      id: "asset_2",
      name: "市区公寓",
      tag: "房地产",
      cashFlow: 4000,
      payment: 100000,
      valuation: 900000,
      loan: 800000,
      category: "asset",
    },
    {
      id: "asset_3",
      name: "商业地产",
      tag: "房地产",
      cashFlow: 6000,
      payment: 150000,
      valuation: 1200000,
      loan: 1000000,
      category: "asset",
    },
  ];
  
  const otherInvestments = [
    {
      id: "other_1",
      name: "股票投资组合",
      tag: "其他",
      cashFlow: 800,
      payment: 0,
      valuation: 200000,
      loan: 0,
      category: "others",
    },
    {
      id: "other_2",
      name: "基金投资",
      tag: "其他",
      cashFlow: 1200,
      payment: 0,
      valuation: 300000,
      loan: 0,
      category: "others",
    },
  ];
  
  const allInvestments = [...businessInvestments, ...assetInvestments, ...otherInvestments];
  const investments = category === "business" ? businessInvestments : category === "asset" ? assetInvestments : otherInvestments;
  
  const totalValue = allInvestments.reduce((sum, inv) => sum + inv.valuation, 0);
  const formattedTotal = totalValue.toLocaleString();
  const formattedCash = cash.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const tabBtn = (label, id) => {
    const active = category === id;
    const cls = active ? "bg-white text-emerald-700 shadow" : "bg-transparent text-slate-400";
    return `<button class="w-full rounded-2xl px-4 py-3 text-sm font-semibold ${cls}" data-action="go" data-path="/player/assets?phone=${encodeURIComponent(phone)}&category=${encodeURIComponent(id)}">${escapeHtml(label)}</button>`;
  };

  const investmentCard = (inv) => {
    const globalIndex = allInvestments.findIndex((a) => a.id === inv.id);
    return `
    <div class="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm cursor-pointer hover:shadow-md transition-shadow" data-action="openAssetDetails" data-asset-id="${escapeHtml(inv.id)}">
      <div class="flex items-start justify-between gap-3 mb-3">
        <div class="text-lg font-extrabold text-slate-900">${escapeHtml(inv.name)}</div>
        <button class="rounded-2xl bg-rose-100 px-4 py-2 text-xs font-extrabold text-rose-600 whitespace-nowrap" type="button" data-action="openSellModal" data-investment="${escapeHtml(globalIndex >= 0 ? globalIndex : "")}" data-name="${escapeHtml(inv.name)}" data-valuation="${escapeHtml(inv.valuation)}" onclick="event.stopPropagation()">卖出（100%）</button>
      </div>
      <div class="mb-3">
        <span class="rounded-full border border-indigo-300 bg-indigo-50 px-4 py-1.5 text-xs font-semibold text-indigo-700">${escapeHtml(inv.tag)}</span>
      </div>
      <div class="grid grid-cols-4 gap-4">
        <div>
          <div class="text-xs font-semibold text-slate-400">现金流</div>
          <div class="mt-1 text-sm font-extrabold text-slate-900">RM ${escapeHtml(inv.cashFlow.toLocaleString())}</div>
        </div>
        <div>
          <div class="text-xs font-semibold text-slate-400">付款</div>
          <div class="mt-1 text-sm font-extrabold text-slate-900">RM ${escapeHtml(inv.payment.toLocaleString())}</div>
        </div>
        <div>
          <div class="text-xs font-semibold text-slate-400">估值</div>
          <div class="mt-1 text-sm font-extrabold text-slate-900">RM ${escapeHtml(inv.valuation.toLocaleString())}</div>
        </div>
        <div>
          <div class="text-xs font-semibold text-slate-400">贷款</div>
          <div class="mt-1 text-sm font-extrabold text-slate-900">RM ${escapeHtml(inv.loan.toLocaleString())}</div>
        </div>
      </div>
    </div>
  `;
  };

  const body = `
    <div class="grid gap-4">
      <div class="rounded-3xl bg-slate-50 p-5">
        <div class="text-sm font-semibold text-slate-500">总价值</div>
        <div class="mt-2 text-3xl font-extrabold text-slate-900">RM ${escapeHtml(formattedTotal)}</div>
      </div>

      <div class="rounded-3xl bg-slate-100 p-1">
        <div class="grid grid-cols-3 gap-1">
          ${tabBtn("Business", "business")}
          ${tabBtn("Asset", "asset")}
          ${tabBtn("Others", "others")}
        </div>
      </div>

      ${investments.length > 0 ? investments.map((inv) => investmentCard(inv)).join("") : `
        <div class="rounded-3xl border border-slate-200 bg-white p-8 text-center">
          <div class="text-sm font-semibold text-slate-400">暂无${category === "business" ? "Business" : category === "asset" ? "Asset" : "Others"}资产</div>
        </div>
      `}
    </div>
  `;

  const sellModal = renderSellModal(params, investments);
  const assetDetailsModal = renderAssetDetailsModal(params, allInvestments);
  return playerPhoneShell(params, { title: t("assets"), body, activeNav: "assets", additionalOverlays: sellModal + assetDetailsModal });
}

function pagePlayerInvest(params) {
  const u = getSessionPlayer();
  if (!u) {
    navigate("/player/login");
    return "";
  }
  const phone = String(params?.get("phone") || u.phone || "").trim();
  const sub = String(params?.get("tab") || "invest");
  
  // Get player data for total income
  const games = Array.isArray(state.platform?.games) ? state.platform.games : [];
  const matches = games
    .flatMap((g) => (Array.isArray(g.players) ? g.players.map((p) => ({ ...p, _game: g })) : []))
    .filter((p) => String(p.phone || "").trim() === phone);
  const latest = matches[0] || {};
  const activeIncome = Math.max(0, Number(state.admin?.game?.config?.startingIncome || 0));
  const passiveIncome = Math.max(0, Number(latest.passiveIncome || 0));
  const totalIncome = activeIncome + passiveIncome;

  const segBtn = (label, id) => {
    const active = sub === id;
    const cls = active ? "bg-white text-emerald-700 shadow" : "bg-transparent text-slate-400";
    return `<button class="w-full rounded-2xl px-4 py-3 text-sm font-semibold ${cls}" data-action="go" data-path="/player/invest?phone=${encodeURIComponent(phone)}&tab=${encodeURIComponent(id)}">${escapeHtml(label)}</button>`;
  };

  const investments = [
    { id: "fd", name: "定期存款（FD）", recoveryRate: "100%", owned: "RM20,000", annualReturn: "4.50%" },
    { id: "mutual", name: "共同基金", recoveryRate: "85.00%", owned: "RM0", annualReturn: "6.50%" },
  ];

  const investmentCard = (inv) => {
    const expandBuy = String(params?.get(`expandBuy_${inv.id}`) || "") === "1";
    const expandSell = String(params?.get(`expandSell_${inv.id}`) || "") === "1";
    const amount = String(params?.get(`amount_${inv.id}`) || "");
    const showError = String(params?.get(`error_${inv.id}`) || "") === "1";

    return `
      <div class="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="text-lg font-extrabold text-slate-900">${escapeHtml(inv.name)}</div>
            <div class="mt-2 text-xs font-semibold text-slate-500">回收率</div>
            <div class="mt-1 text-2xl font-extrabold text-emerald-700">${escapeHtml(inv.recoveryRate)}</div>
          </div>
          <div class="text-right">
            <div class="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">自有：${escapeHtml(inv.owned)}</div>
            <div class="mt-3 text-xs font-semibold text-slate-500">年回报率</div>
            <div class="mt-1 text-xl font-extrabold text-emerald-700">${escapeHtml(inv.annualReturn)}</div>
          </div>
        </div>
        
        ${expandBuy || expandSell ? `
          <div class="mt-4 border-t border-slate-200 pt-4">
            <input
              type="text"
              inputmode="numeric"
              pattern="[0-9]*"
              placeholder="金额"
              value="${escapeHtml(amount)}"
              class="w-full rounded-2xl border-2 ${showError ? "border-rose-300 bg-rose-50" : "border-slate-700 bg-slate-100"} px-4 py-4 text-center text-lg font-extrabold text-slate-900 outline-none focus:border-emerald-600"
              data-action="updateInvestAmount"
              data-investment="${escapeHtml(inv.id)}"
            />
            ${showError ? `
              <div class="mt-2 text-center text-sm font-semibold text-rose-600">金额不能为0</div>
            ` : ""}
            <div class="mt-4 grid grid-cols-2 gap-3">
              <button class="rounded-2xl bg-emerald-100 px-4 py-3 text-sm font-extrabold text-emerald-700 flex items-center justify-center gap-2" type="button" data-action="investBuy" data-investment="${escapeHtml(inv.id)}">
                <span>↓</span>
                <span>购买</span>
              </button>
              <button class="rounded-2xl bg-rose-100 px-4 py-3 text-sm font-extrabold text-rose-600 flex items-center justify-center gap-2" type="button" data-action="investSell" data-investment="${escapeHtml(inv.id)}">
                <span>↑</span>
                <span>出售</span>
              </button>
            </div>
          </div>
        ` : `
          <div class="mt-4 grid grid-cols-2 gap-3">
            <button class="rounded-2xl bg-emerald-100 px-4 py-3 text-sm font-extrabold text-emerald-700" type="button" data-action="expandInvestBuy" data-investment="${escapeHtml(inv.id)}">购买</button>
            <button class="rounded-2xl bg-rose-100 px-4 py-3 text-sm font-extrabold text-rose-600" type="button" data-action="expandInvestSell" data-investment="${escapeHtml(inv.id)}">出售</button>
          </div>
        `}
      </div>
    `;
  };

  const investList = `
    <div class="grid gap-4">
      ${investments.map(investmentCard).join("")}
    </div>
  `;

  const formatMoney = (amount) => {
    return `RM ${Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Calculate max loan as 4x total income
  const maxLoanAmount = totalIncome * 4;

  const creditCard = {
    id: "creditcard",
    name: "信用卡",
    interestRate: "12%",
    currentLoan: 0,
    maxLoan: maxLoanAmount,
    availableBalance: maxLoanAmount,
  };

  const personalLoan = {
    id: "personalloan",
    name: "个人贷款",
    interestRate: "24%",
    currentLoan: 0,
    maxLoan: maxLoanAmount,
    availableBalance: maxLoanAmount,
  };

  const loanCard = (loan) => {
    const expandLoan = String(params?.get(`expandLoan_${loan.id}`) || "") === "1";
    const expandRepay = String(params?.get(`expandRepay_${loan.id}`) || "") === "1";
    const loanAmount = String(params?.get(`amount_${loan.id}`) || "");
    const showError = String(params?.get(`error_${loan.id}`) || "") === "1";
    
    return `
      <div class="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex items-start justify-between gap-3 mb-4">
          <div>
            <div class="text-lg font-extrabold text-slate-900">${escapeHtml(loan.name)}</div>
          </div>
          <div>
            <span class="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">利率：${escapeHtml(loan.interestRate)}</span>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <div class="text-xs font-semibold text-slate-400">当前总收入</div>
            <div class="mt-1 text-sm font-extrabold text-slate-900">${escapeHtml(formatMoney(totalIncome))}</div>
          </div>
          <div>
            <div class="text-xs font-semibold text-slate-400">最高贷款</div>
            <div class="mt-1 text-sm font-extrabold text-slate-900">${escapeHtml(formatMoney(loan.maxLoan))}</div>
          </div>
          <div>
            <div class="text-xs font-semibold text-slate-400">当前贷款</div>
            <div class="mt-1 text-lg font-extrabold text-blue-600 underline decoration-blue-500 decoration-2">${escapeHtml(formatMoney(loan.currentLoan))}</div>
          </div>
          <div>
            <div class="text-xs font-semibold text-slate-400">可贷款余额</div>
            <div class="mt-1 text-sm font-extrabold text-slate-900">${escapeHtml(formatMoney(loan.availableBalance))}</div>
          </div>
        </div>
        
        ${expandLoan || expandRepay ? `
          <div class="mt-4 border-t border-slate-200 pt-4">
            <input
              type="text"
              inputmode="numeric"
              pattern="[0-9]*"
              placeholder="金额"
              value="${escapeHtml(loanAmount)}"
              class="w-full rounded-2xl border-2 ${showError ? "border-rose-300 bg-rose-50" : "border-slate-700 bg-slate-100"} px-4 py-4 text-center text-lg font-extrabold text-slate-900 outline-none focus:border-emerald-600"
              data-action="updateInvestAmount"
              data-investment="${escapeHtml(loan.id)}"
            />
            ${showError ? `
              <div class="mt-2 text-center text-sm font-semibold text-rose-600">金额不能为0</div>
            ` : ""}
            <div class="mt-4 grid grid-cols-2 gap-3">
              <button class="rounded-2xl bg-emerald-100 px-4 py-3 text-sm font-extrabold text-emerald-700 flex items-center justify-center gap-2" type="button" data-action="${loan.id === 'creditcard' ? 'creditCardLoan' : 'personalLoanLoan'}" data-investment="${escapeHtml(loan.id)}">
                <span>↓</span>
                <span>贷款</span>
              </button>
              <button class="rounded-2xl bg-rose-100 px-4 py-3 text-sm font-extrabold text-rose-600 flex items-center justify-center gap-2" type="button" data-action="${loan.id === 'creditcard' ? 'creditCardRepayment' : 'personalLoanRepayment'}" data-investment="${escapeHtml(loan.id)}">
                <span>↑</span>
                <span>还款</span>
              </button>
            </div>
          </div>
        ` : `
          <div class="mt-4 grid grid-cols-2 gap-3">
            <button class="rounded-2xl bg-emerald-100 px-4 py-3 text-sm font-extrabold text-emerald-700" type="button" data-action="expandLoan" data-investment="${escapeHtml(loan.id)}">贷款</button>
            <button class="rounded-2xl bg-rose-100 px-4 py-3 text-sm font-extrabold text-rose-600" type="button" data-action="expandRepay" data-investment="${escapeHtml(loan.id)}">还款</button>
          </div>
        `}
      </div>
    `;
  };

  const loanList = `
    <div class="grid gap-4">
      ${loanCard(creditCard)}
      ${loanCard(personalLoan)}
    </div>
  `;

  const body = `
    <div class="grid gap-4">
      <div class="rounded-3xl bg-slate-100 p-1">
        <div class="grid grid-cols-2 gap-1">
          ${segBtn("投资", "invest")}
          ${segBtn("借贷", "loan")}
        </div>
      </div>
      ${sub === "loan" ? loanList : investList}
    </div>
  `;

  const allInvestments = sub === "loan" 
    ? [{ id: "creditcard", name: "信用卡", interestRate: "12%", currentLoan: 0, maxLoan: 30000, availableBalance: 30000 }]
    : investments;
  const investConfirmModal = renderInvestConfirmModal(params, allInvestments);
  return playerPhoneShell(params, { title: t("invest"), body, activeNav: "invest", additionalOverlays: investConfirmModal });
}

function pagePlayerStocks(params) {
  const u = getSessionPlayer();
  if (!u) {
    navigate("/player/login");
    return "";
  }
  const phone = String(params?.get("phone") || u.phone || "").trim();
  const tab = String(params?.get("tab") || "market");

  const segBtn = (label, id) => {
    const active = tab === id;
    const cls = active ? "bg-white text-emerald-700 shadow" : "bg-transparent text-slate-400";
    return `<button class="w-full rounded-2xl px-4 py-3 text-sm font-semibold ${cls}" data-action="go" data-path="/player/stocks?phone=${encodeURIComponent(phone)}&tab=${encodeURIComponent(id)}">${escapeHtml(label)}</button>`;
  };

  const stocks = [
    { id: "MBB", name: "Maybank", code: "MBB", delta: "+ RM 0.12" },
    { id: "GOLD", name: "Gold", code: "GOLD", delta: "- RM 0.12" },
    { id: "BTC", name: "Bitcoin", code: "BTC", delta: "+ RM 0.12" },
    { id: "1231", name: "Nvidia", code: "1231", delta: "+ RM 0.12" },
  ];

  const stockCard = (stock) => {
    const isUp = String(stock.delta).trim().startsWith("+");
    const deltaCls = isUp ? "text-emerald-600" : "text-rose-600";
    const expandBuy = String(params?.get(`expandStockBuy_${stock.id}`) || "") === "1";
    const expandSell = String(params?.get(`expandStockSell_${stock.id}`) || "") === "1";
    const amount = String(params?.get(`amount_${stock.id}`) || "");
    const showError = String(params?.get(`error_${stock.id}`) || "") === "1";
    
    // Generate smooth stock graph data points (simple wavy pattern)
    const graphColor = isUp ? "#10b981" : "#ef4444";
    // Smooth wavy pattern like real stock charts
    const graphPoints = isUp 
      ? "0,20 5,18 10,19 15,17 20,18 25,16 30,17 35,15 40,16 45,14 50,15 55,13 60,14 65,12 70,13 75,11 80,12 85,10 90,11 95,9 100,8"
      : "0,10 5,12 10,11 15,13 20,12 25,14 30,13 35,15 40,14 45,16 50,15 55,17 60,16 65,18 70,17 75,19 80,18 85,20 90,19 95,21 100,22";
    
    return `
      <div class="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex items-start justify-between gap-3">
          <div class="flex-1">
            <div class="text-lg font-extrabold text-slate-900">${escapeHtml(stock.name)} <span class="ml-2 rounded-full border border-indigo-300 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">${escapeHtml(stock.code)}</span></div>
            <div class="mt-1 flex items-center justify-between gap-3">
              <div class="flex flex-col">
                <div class="text-2xl font-extrabold text-slate-900">RM 8.95</div>
                <div class="text-sm font-extrabold ${deltaCls}">${escapeHtml(stock.delta)}</div>
              </div>
              <div class="h-12 flex-shrink-0">
                <svg viewBox="0 0 100 30" class="h-full w-full" preserveAspectRatio="none">
                  <polyline
                    points="${graphPoints}"
                    fill="none"
                    stroke="${graphColor}"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </div>
            </div>
          </div>
          <div class="flex flex-col items-end">
            <div class="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">持有：0</div>
          </div>
        </div>
        
        ${expandBuy || expandSell ? `
          <div class="mt-4 border-t border-slate-200 pt-4">
            <input
              type="text"
              inputmode="numeric"
              pattern="[0-9]*"
              placeholder="数额"
              value="${escapeHtml(amount)}"
              class="w-full rounded-2xl border-2 ${showError ? "border-rose-300 bg-rose-50" : "border-slate-700 bg-slate-100"} px-4 py-4 text-center text-lg font-extrabold text-slate-900 outline-none focus:border-emerald-600"
              data-action="updateInvestAmount"
              data-investment="${escapeHtml(stock.id)}"
            />
            ${showError ? `
              <div class="mt-2 text-center text-sm font-semibold text-rose-600">数额不能为0</div>
            ` : ""}
            <div class="mt-4 grid grid-cols-2 gap-3">
              <button class="rounded-2xl bg-emerald-100 px-4 py-3 text-sm font-extrabold text-emerald-700 flex items-center justify-center gap-2" type="button" data-action="stockBuy" data-investment="${escapeHtml(stock.id)}">
                <span>↓</span>
                <span>买长</span>
              </button>
              <button class="rounded-2xl bg-rose-100 px-4 py-3 text-sm font-extrabold text-rose-600 flex items-center justify-center gap-2" type="button" data-action="stockSell" data-investment="${escapeHtml(stock.id)}">
                <span>↑</span>
                <span>买短</span>
              </button>
            </div>
          </div>
        ` : `
          <div class="mt-4 grid grid-cols-2 gap-3">
            <button class="rounded-2xl bg-emerald-100 px-4 py-3 text-sm font-extrabold text-emerald-700" type="button" data-action="expandStockBuy" data-investment="${escapeHtml(stock.id)}">买长</button>
            <button class="rounded-2xl bg-rose-100 px-4 py-3 text-sm font-extrabold text-rose-600" type="button" data-action="expandStockSell" data-investment="${escapeHtml(stock.id)}">买短</button>
          </div>
        `}
      </div>
    `;
  };

  const marketBody = `
    <div class="grid gap-4">
      ${stocks.map(stockCard).join("")}
    </div>
  `;

  const portfolioBody = (() => {
    const holdings = [
      { name: "Maybank", sym: "MBB", value: 840, shares: 100 },
      { name: "Gold", sym: "GOLD", value: 240, shares: 100 },
      { name: "Bitcoin", sym: "BTC", value: 120, shares: 100 },
      { name: "Nvidia", sym: "1231", value: 495, shares: 100 },
    ];
    const total = holdings.reduce((s, x) => s + Number(x.value || 0), 0);
    const holdRows = holdings
      .map(
        (h) => `
          <div class="flex items-center justify-between gap-3">
            <div>
              <div class="text-sm font-semibold text-white/90">${escapeHtml(h.name)}</div>
            </div>
            <div class="flex items-baseline gap-3">
              <div class="text-sm font-extrabold text-white">RM ${escapeHtml(String(h.value))}</div>
              <div class="text-[11px] font-semibold text-white/70">${escapeHtml(String(h.shares))} 股</div>
            </div>
          </div>
        `,
      )
      .join("");

    const histTabs = [
      { label: "MBB", id: "MBB" },
      { label: "GOLD", id: "GOLD" },
      { label: "BTC", id: "BTC" },
      { label: "1231", id: "1231" },
    ];
    const selected = String(params?.get("sym") || "MBB");
    const pill = (t) => {
      const active = selected === t.id;
      const cls = active ? "bg-white text-emerald-700 shadow" : "bg-white/60 text-slate-400";
      return `<button class="w-full rounded-2xl px-4 py-2 text-xs font-extrabold ${cls}" data-action="go" data-path="/player/stocks?phone=${encodeURIComponent(phone)}&tab=portfolio&sym=${encodeURIComponent(t.id)}">${escapeHtml(t.label)}</button>`;
    };
    
    const expandPortfolio = String(params?.get("expandPortfolio") || "") === "1";

    const tradeCard = (qty, date, stockSym) => {
      const currentPrice = 8.95;
      const purchasePrice = 0.00;
      const totalValue = (qty * currentPrice).toFixed(2);
      return `
      <div class="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex items-start justify-between">
          <div class="text-lg font-extrabold text-slate-900">Long</div>
          <div class="text-xs font-semibold text-slate-400">购买岁时：${escapeHtml(date)} <span class="ml-1">AGE</span></div>
        </div>
        <div class="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <div class="text-xs font-semibold text-slate-400">购买数量</div>
            <div class="mt-1 font-extrabold text-slate-900">${escapeHtml(String(qty))}</div>
            <div class="mt-2 text-xs font-semibold text-slate-400">+-值</div>
            <div class="mt-1 font-extrabold text-emerald-600">+RM 0.00</div>
          </div>
          <div class="text-right">
            <div class="text-xs font-semibold text-slate-400">购买价格</div>
            <div class="mt-1 font-extrabold text-slate-900">RM ${escapeHtml(String(purchasePrice.toFixed(2)))}</div>
            <div class="mt-2 text-xs font-semibold text-slate-400">现在价格</div>
            <div class="mt-1 font-extrabold text-slate-900">RM ${escapeHtml(String(currentPrice.toFixed(2)))}</div>
          </div>
        </div>
        <button class="mt-4 w-full rounded-2xl bg-rose-100 px-4 py-3 text-sm font-extrabold text-rose-600" type="button" data-action="portfolioSell" data-stock="${escapeHtml(stockSym)}" data-qty="${escapeHtml(String(qty))}" data-value="${escapeHtml(totalValue)}">售出</button>
      </div>
    `;
    };

    return `
      <div class="grid gap-4">
        <div class="rounded-3xl bg-gradient-to-br from-emerald-700 to-emerald-900 p-5 text-white">
          <div class="flex items-start justify-between">
            <div class="flex-1">
              <div class="text-sm font-semibold text-white/90">您的投资总和</div>
              <div class="mt-3 text-3xl font-extrabold">RM ${escapeHtml(String(total))}</div>
            </div>
            <button class="rounded-full bg-white/20 p-2 hover:bg-white/30 transition-colors" data-action="togglePortfolioExpand">
              <svg class="h-5 w-5 text-white transition-transform ${expandPortfolio ? 'rotate-180' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
          ${expandPortfolio ? `
            <div class="mt-4 border-t border-white/20 pt-4">
              <div class="grid gap-4">
                ${holdRows}
              </div>
            </div>
          ` : ""}
        </div>

        <div>
          <div class="text-sm font-extrabold text-slate-400">持有记录</div>
          <div class="mt-3 rounded-3xl bg-slate-100 p-1">
            <div class="grid grid-cols-4 gap-1">
              ${histTabs.map(pill).join("")}
            </div>
          </div>
        </div>

        ${tradeCard(10, "29/8/2025", selected)}
        ${tradeCard(11, "27/8/2025", selected)}
      </div>
    `;
  })();

  const body = `
    <div class="grid gap-4">
      <div class="rounded-3xl bg-slate-100 p-1">
        <div class="grid grid-cols-2 gap-1">
          ${segBtn("可用股票", "market")}
          ${segBtn("我的投资组合", "portfolio")}
        </div>
      </div>
      ${tab === "portfolio" ? portfolioBody : marketBody}
    </div>
  `;

  const stockConfirmModal = renderInvestConfirmModal(params, stocks);
  return playerPhoneShell(params, { title: t("stocks"), body, activeNav: "stocks", additionalOverlays: stockConfirmModal });
}

function itemBadge(status) {
  const base = "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold";
  if (status === "Active") return `<span class="${base} bg-emerald-50 text-emerald-700">Active</span>`;
  if (status === "Draft") return `<span class="${base} bg-amber-50 text-amber-700">Draft</span>`;
  return `<span class="${base} bg-slate-100 text-slate-700">${escapeHtml(status)}</span>`;
}

function pageItems(params) {
  if (!requireAuth()) return "";

  const selectedId = params.get("id");
  const shouldOpenNew = params.get("new") === "1";
  const selected = selectedId ? state.items.find((i) => i.id === selectedId) : null;

  const rows = state.items
    .map(
      (it) => `
        <button class="group flex w-full items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-slate-300 hover:bg-slate-50" data-action="openItem" data-id="${it.id}">
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <div class="truncate font-bold text-slate-900">${escapeHtml(it.title)}</div>
              ${itemBadge(it.status)}
            </div>
            <div class="mt-1 line-clamp-2 text-sm text-slate-600">${escapeHtml(it.summary || "")}</div>
            <div class="mt-2 text-xs text-slate-500">Updated: ${escapeHtml(formatDate(it.updatedAt))}</div>
          </div>
          <div class="shrink-0 text-xs font-semibold text-slate-500 group-hover:text-slate-700">Open</div>
        </button>
      `,
    )
    .join("\n");

  const content = `
    <div class="grid gap-4">
      <section class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold">Items</h1>
          <p class="mt-1 text-sm text-slate-600">A demo list + detail flow. We can rename this to match your domain (orders, leads, jobs, etc.).</p>
        </div>
        <div class="flex gap-2">
          <button class="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800" data-action="openNew">New</button>
        </div>
      </section>

      <section class="grid gap-3">
        ${rows || `<div class="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">No items yet.</div>`}
      </section>

      ${renderItemPanel(selected, shouldOpenNew)}
    </div>
  `;

  return layout({ title: "Items", content, active: "items" });
}

function renderItemPanel(selectedItem, shouldOpenNew) {
  if (!selectedItem && !shouldOpenNew) return "";

  const isNew = shouldOpenNew && !selectedItem;
  const item = selectedItem;

  const title = isNew ? "Create item" : "Edit item";

  const formTitle = isNew ? "" : escapeHtml(item.title);
  const formStatus = isNew ? "Draft" : escapeHtml(item.status);
  const formSummary = isNew ? "" : escapeHtml(item.summary || "");

  return `
    <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div class="flex items-start justify-between gap-3">
        <div>
          <div class="text-lg font-bold">${title}</div>
          <div class="mt-1 text-sm text-slate-600">Demo form stored in localStorage.</div>
        </div>
        <button class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50" data-action="closePanel">Close</button>
      </div>

      <form class="mt-5 grid gap-3" data-form="item" data-mode="${isNew ? "create" : "edit"}" data-id="${isNew ? "" : item.id}">
        <label class="grid gap-1">
          <div class="text-sm font-semibold text-slate-700">Title</div>
          <input name="title" class="rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-slate-900" value="${formTitle}" required />
        </label>

        <label class="grid gap-1">
          <div class="text-sm font-semibold text-slate-700">Status</div>
          <select name="status" class="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-slate-900">
            <option ${formStatus === "Draft" ? "selected" : ""}>Draft</option>
            <option ${formStatus === "Active" ? "selected" : ""}>Active</option>
            <option ${formStatus === "Archived" ? "selected" : ""}>Archived</option>
          </select>
        </label>

        <label class="grid gap-1">
          <div class="text-sm font-semibold text-slate-700">Summary</div>
          <textarea name="summary" rows="4" class="rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-slate-900">${formSummary}</textarea>
        </label>

        <div class="mt-2 flex flex-wrap gap-2">
          <button class="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800" type="submit">Save</button>
          ${isNew
            ? ""
            : `<button class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100" type="button" data-action="deleteItem" data-id="${item.id}">Delete</button>`}
        </div>
      </form>
    </section>
  `;
}

function pageSettings() {
  if (!requireAuth()) return "";

  const content = `
    <div class="grid gap-4">
      <section>
        <h1 class="text-2xl font-bold">Settings</h1>
        <p class="mt-1 text-sm text-slate-600">Demo settings. We can swap this for Stage 2 preferences, profile, team, etc.</p>
      </section>

      <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div class="text-lg font-bold">Demo controls</div>
        <div class="mt-3 flex flex-wrap gap-2">
          <button class="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50" data-action="resetDemo">Reset demo data</button>
          <button class="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800" data-action="go" data-path="/dashboard">Go dashboard</button>
        </div>
        <div class="mt-3 text-xs text-slate-500">Reset clears localStorage for this demo.</div>
      </section>
    </div>
  `;

  return layout({ title: "Settings", content, active: "settings" });
}

function inputRow({ label, name, value }) {
  return `
    <label class="grid gap-1">
      <div class="text-sm font-semibold text-slate-200">${escapeHtml(label)} <span class="text-rose-300">*</span></div>
      <input
        class="w-full max-w-xs rounded-lg border border-white/10 bg-white px-3 py-2 text-sm text-slate-900 outline-none"
        type="number"
        name="${escapeHtml(name)}"
        value="${escapeHtml(String(value ?? ""))}"
        required
      />
    </label>
  `;
}

function radioGroup({ label, name, value, options }) {
  const opts = options
    .map(
      (o) => `
        <label class="flex items-center gap-2 text-xs text-slate-200">
          <input type="radio" name="${escapeHtml(name)}" value="${escapeHtml(o.id)}" ${o.id === value ? "checked" : ""} />
          <span>${escapeHtml(o.label)}</span>
        </label>
      `,
    )
    .join("\n");

  return `
    <div class="grid gap-2">
      <div class="text-sm font-semibold text-slate-200">${escapeHtml(label)} <span class="text-rose-300">*</span></div>
      <div class="flex flex-wrap gap-x-4 gap-y-2">${opts}</div>
    </div>
  `;
}

function pageAdminSetup(params) {
  if (!requireNormalOrCoreAdmin()) return "";

  const g = state.admin.game;
  const cfg = g.config;
  const role = getSessionRole();
  const normalAdmin = getNormalAdmin();
  const step = String(params?.get("step") || "1");
  const peek = String(params?.get("peek") || "");
  const confirmStart = String(params?.get("confirm") || "");
  const selectedEventAge = String(params?.get("eage") || "");
  const selectedStockAge = String(params?.get("sage") || "");
  const requiredCredits = Number(cfg.maxPlayers || 0);
  const canCreateRoom = role === "core" || (role === "normal" && Number(normalAdmin?.credits || 0) >= requiredCredits);

  const eventSets = Array.isArray(g.options?.eventSets) ? g.options.eventSets : [];
  const stockSets = Array.isArray(g.options?.stockSets) ? g.options.stockSets : [];
  const getLabel = (list, id) => (Array.isArray(list) ? list.find((x) => x.id === id)?.label || id : id);
  const fmtMoney = (n) => {
    const v = Number(n || 0);
    return `RM ${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const packages = Array.from({ length: 20 }).map((_, i) => {
    const idx = i + 1;
    const eventSetId = eventSets[idx % Math.max(1, eventSets.length)]?.id || (eventSets[0]?.id || "evt_default");
    const stockSetId = stockSets[idx % Math.max(1, stockSets.length)]?.id || (stockSets[0]?.id || "stk_default");
    return {
      id: `pkg_${idx}`,
      name: `Package ${idx}`,
      eventSetId,
      stockSetId,
    };
  });

  const selectedPkgId = String(cfg.packageId || "");
  const selectedPkg = selectedPkgId ? packages.find((p) => p.id === selectedPkgId) || null : null;
  const manualMode = !selectedPkg;
  const stepPill = (n, label) => {
    const active = step === String(n);
    const cls = active
      ? "rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
      : "rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200";
    return `<div class="${cls}">Step ${escapeHtml(String(n))}: ${escapeHtml(label)}</div>`;
  };

  const stepHeader = `
    <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div class="text-lg font-extrabold tracking-tight">Current Game Setup</div>
          <div class="mt-1 text-sm text-slate-300">Follow the steps to configure and create a game room.</div>
        </div>
        <div class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200">Status: ${escapeHtml(g.status)}</div>
      </div>
      <div class="mt-4 flex flex-wrap gap-2">
        ${stepPill(1, "Select package")}
        ${stepPill(2, "Players")}
        ${stepPill(3, "Confirmation")}
      </div>
    </div>
  `;

  const step1 = `
    <div class="grid gap-4 rounded-2xl border border-white/10 bg-white/5 p-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div class="text-sm font-extrabold">First Step: Select the package</div>
          <div class="mt-1 text-xs text-slate-300">${role === "core" ? "Skippable. If skipped, choose Event Set + Stock Set manually." : "Normal Admin must pick a package."}</div>
        </div>
      </div>

      <form class="grid gap-4" data-form="adminSetupStep1">
        <label class="grid gap-1">
          <div class="text-sm font-semibold text-slate-200">Package</div>
          <select name="packageId" class="w-full max-w-xl rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-sm text-slate-100 outline-none focus:border-indigo-400">
            <option value="" ${selectedPkgId ? "" : "selected"}>${role === "core" ? "Skip (manual selection)" : "Select a package"}</option>
            ${packages
              .map((p) => {
                const label = `${p.name} — ${getLabel(eventSets, p.eventSetId)} + ${getLabel(stockSets, p.stockSetId)}`;
                return `<option value="${escapeHtml(p.id)}" ${p.id === selectedPkgId ? "selected" : ""}>${escapeHtml(label)}</option>`;
              })
              .join("\n")}
          </select>
        </label>

        ${
          role === "core" && manualMode
            ? `
              <div class="grid gap-5">
                <div class="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
                  ${radioGroup({ label: "Event Set", name: "eventSetId", value: cfg.eventSetId, options: eventSets })}
                </div>
                <div class="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
                  ${radioGroup({ label: "Stock Set", name: "stockSetId", value: cfg.stockSetId, options: stockSets })}
                </div>
              </div>
            `
            : ""
        }

        <div class="flex flex-wrap gap-2">
          <button class="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500" type="submit">Next</button>
        </div>
      </form>
    </div>
  `;

  const step2 = `
    <div class="grid gap-4 rounded-2xl border border-white/10 bg-white/5 p-5">
      <div>
        <div class="text-sm font-extrabold">Second Step: Input the players numbers</div>
        <div class="mt-1 text-xs text-slate-300">${role === "normal" ? "We will check credits based on player slots." : "Core Admin can proceed without credits."}</div>
      </div>

      <form class="grid gap-4" data-form="adminSetupStep2">
        <div class="grid gap-4 md:grid-cols-2">
          ${inputRow({ label: "Max Players (credits)", name: "maxPlayers", value: cfg.maxPlayers })}
        </div>

        ${
          role === "normal"
            ? `
              <div class="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
                <div class="text-xs font-semibold text-slate-300">Credits</div>
                <div class="mt-2 text-sm text-slate-100">Balance: <span class="font-extrabold">${escapeHtml(String(normalAdmin?.credits ?? 0))}</span></div>
                <div class="mt-1 text-sm text-slate-100">Required: <span class="font-extrabold">${escapeHtml(String(requiredCredits))}</span></div>
              </div>
            `
            : ""
        }

        <div class="flex flex-wrap gap-2">
          <button class="rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/10" type="button" data-action="go" data-path="/admin/setup?step=1">Back</button>
          <button class="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500" type="submit">Next</button>
          ${!canCreateRoom && role === "normal" ? `<button class="rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/10" type="button" data-action="go" data-path="/credits">Get credits</button>` : ""}
        </div>
      </form>
    </div>
  `;

  const step3 = `
    <div class="grid gap-4 rounded-2xl border border-white/10 bg-white/5 p-5">
      <div>
        <div class="text-sm font-extrabold">Step 3: Confirmation of the game</div>
        <div class="mt-1 text-xs text-slate-300">Review setup and confirm to create room.</div>
      </div>

      <div class="grid gap-3 md:grid-cols-2">
        <div class="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
          <div class="text-xs font-semibold text-slate-300">Package</div>
          <div class="mt-2 text-sm font-extrabold text-slate-100">${escapeHtml(selectedPkg?.name || (role === "core" ? "Skipped (manual)" : "—"))}</div>
          ${
            selectedPkg
              ? `<div class="mt-2 text-xs text-slate-300">${escapeHtml(getLabel(eventSets, selectedPkg.eventSetId))} + ${escapeHtml(getLabel(stockSets, selectedPkg.stockSetId))}</div>`
              : ""
          }
        </div>
        <div class="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
          <div class="text-xs font-semibold text-slate-300">Players</div>
          <div class="mt-2 text-sm font-extrabold text-slate-100">Max Players: ${escapeHtml(String(cfg.maxPlayers || 0))}</div>
          ${role === "normal" ? `<div class="mt-2 text-xs text-slate-300">Credits required: ${escapeHtml(String(requiredCredits))}</div>` : ""}
        </div>
        <button class="group rounded-2xl border border-white/10 bg-slate-950/40 p-4 text-left hover:bg-white/5" data-action="setupPeekEvent">
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="text-xs font-semibold text-slate-300">Event Set</div>
              <div class="mt-2 text-sm font-extrabold text-slate-100">${escapeHtml(getLabel(eventSets, cfg.eventSetId) || "—")}</div>
              <div class="mt-2 text-xs font-semibold text-indigo-300 group-hover:text-indigo-200">Click to view (opens 90% screen)</div>
            </div>
            <div class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-200">View</div>
          </div>
        </button>
        <button class="group rounded-2xl border border-white/10 bg-slate-950/40 p-4 text-left hover:bg-white/5" data-action="setupPeekStock">
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="text-xs font-semibold text-slate-300">Stock Set</div>
              <div class="mt-2 text-sm font-extrabold text-slate-100">${escapeHtml(getLabel(stockSets, cfg.stockSetId) || "—")}</div>
              <div class="mt-2 text-xs font-semibold text-indigo-300 group-hover:text-indigo-200">Click to view (opens 90% screen)</div>
            </div>
            <div class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-200">View</div>
          </div>
        </button>
      </div>

      <form class="flex flex-wrap gap-2" data-form="adminSetupConfirm">
        <button class="rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/10" type="button" data-action="go" data-path="/admin/setup?step=2">Back</button>
        <button class="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50" type="submit" ${canCreateRoom ? "" : "disabled"}>
          Final confirmation to start the game
        </button>
      </form>
    </div>
  `;

  const setupPeekModal =
    step === "3" && peek && (peek === "event" || peek === "stock")
      ? (() => {
          if (peek === "event") {
            const setId = String(cfg.eventSetId || "");
            const label = getLabel(eventSets, setId) || setId || "—";

            const baseAge = Math.max(0, Number(cfg.startingAge || 25));
            const ages = Array.from({ length: 15 }).map((_, i) => String(baseAge + i));
            const activeAge = ages.includes(selectedEventAge) ? selectedEventAge : ages[0];

            const ageTabs = `
              <div class="flex flex-wrap gap-2">
                ${ages
                  .map((a) => {
                    const cls =
                      a === activeAge
                        ? "bg-indigo-600 text-white"
                        : "border border-white/10 bg-slate-950/40 text-slate-200 hover:bg-white/5";
                    return `<button class="rounded-xl px-3 py-2 text-xs font-semibold ${cls}" data-action="eventAgeTab" data-age="${escapeHtml(a)}" data-context="setupPeek">Age ${escapeHtml(a)}</button>`;
                  })
                  .join("")}
              </div>
            `;

            const eventCards = Array.from({ length: 6 }).map((_, i) => {
              const idx = i + 1;
              const ageN = Number(activeAge || baseAge);
              const activeIncome = Math.max(0, Math.round(3000 + idx * 250 + (ageN - baseAge) * 40));
              const passiveIncome = Math.max(0, Math.round(800 + idx * 180 + (ageN - baseAge) * 25));
              const cashFlow = Math.max(0, Math.round(passiveIncome + idx * 40));
              const expense = Math.max(0, Math.round(1200 + idx * 120 + (ageN - baseAge) * 20));
              const payment = Math.max(0, Math.round(20000 + idx * 8000));
              const assetValue = Math.max(0, Math.round(80000 + idx * 120000));
              const liability = Math.max(0, Math.round(10000 + idx * 70000));
              const roi = Math.max(0, Math.round(1 + (idx % 4)));
              const happiness = Math.round((idx % 2 === 0 ? 1 : -1) * (idx % 3));
              const title = idx % 2 === 0 ? `Property Set ${idx}` : `Lifestyle Set ${idx}`;
              const subtitle = `Age ${escapeHtml(activeAge)} • Demo event card`;

              const row = (l, lv, r, rv) => `
                <div class="grid grid-cols-2 gap-0 border-t border-white/10">
                  <div class="border-r border-white/10 px-4 py-3">
                    <div class="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">${escapeHtml(l)}</div>
                    <div class="mt-1 text-sm font-extrabold text-slate-100">${escapeHtml(String(lv))}</div>
                  </div>
                  <div class="px-4 py-3">
                    <div class="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">${escapeHtml(r)}</div>
                    <div class="mt-1 text-sm font-extrabold text-slate-100">${escapeHtml(String(rv))}</div>
                  </div>
                </div>
              `;

              return `
                <div class="overflow-hidden rounded-2xl border border-white/10 bg-slate-950/40 shadow">
                  <div class="bg-gradient-to-b from-white/10 to-transparent px-5 py-6 text-center">
                    <div class="text-lg font-extrabold tracking-tight text-white">${escapeHtml(title)}</div>
                    <div class="mt-2 text-xs text-slate-300">${escapeHtml(subtitle)}</div>
                  </div>
                  <div class="grid">
                    ${row("Active Income", activeIncome, "ROI", `${roi}%`)}
                    ${row("Passive Income", passiveIncome, "Cash flow", cashFlow)}
                    ${row("Expense", expense, "Payment", payment)}
                    ${row("Asset value", assetValue, "Liability (Loan)", liability)}
                    <div class="grid grid-cols-1 border-t border-white/10 px-4 py-3">
                      <div class="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Happiness</div>
                      <div class="mt-1 text-sm font-extrabold text-slate-100">${escapeHtml(String(happiness))}</div>
                    </div>
                  </div>
                </div>
              `;
            });

            return `
              <div class="fixed inset-0 z-50">
                <div class="absolute inset-0 bg-black/60" data-action="closeSetupPeek"></div>
                <div class="absolute inset-0 grid place-items-center p-4">
                  <div class="h-[90vh] w-[90vw] max-w-6xl overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-2xl">
                    <div class="flex items-center justify-between gap-3 border-b border-white/10 bg-white/5 px-5 py-4">
                      <div>
                        <div class="text-lg font-extrabold">Event Set</div>
                        <div class="mt-1 text-xs text-slate-300">${escapeHtml(label)}</div>
                      </div>
                      <button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="closeSetupPeek">Close</button>
                    </div>
                    <div class="h-[calc(90vh-64px)] overflow-y-auto p-5">
                      <div class="grid gap-3">
                        <div class="rounded-2xl border border-white/10 bg-white/5 p-3">${ageTabs}</div>
                        <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">${eventCards.join("")}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            `;
          }

          const setId = String(cfg.stockSetId || "");
          const label = getLabel(stockSets, setId) || setId || "—";

          const baseAge = Math.max(0, Number(cfg.startingAge || 25));
          const ages = Array.from({ length: 15 }).map((_, i) => String(baseAge + i));
          const activeAge = ages.includes(selectedStockAge) ? selectedStockAge : ages[0];

          const ageTabs = `
            <div class="flex flex-wrap gap-2">
              ${ages
                .map((a) => {
                  const cls =
                    a === activeAge
                      ? "bg-indigo-600 text-white"
                      : "border border-white/10 bg-slate-950/40 text-slate-200 hover:bg-white/5";
                  return `<button type="button" class="rounded-xl px-3 py-2 text-xs font-semibold ${cls}" data-action="stockAgeTab" data-age="${escapeHtml(a)}">Age ${escapeHtml(a)}</button>`;
                })
                .join("")}
            </div>
          `;

          const stockCards = Array.from({ length: 24 }).map((_, i) => {
            const idx = i + 1;
            const symbol = `STK${String(idx).padStart(2, "0")}`;
            const sliceSize = 24;
            const ageIndex = Math.max(0, ages.indexOf(activeAge));
            const sliceStart = ageIndex * sliceSize;
            const sliceEnd = sliceStart + sliceSize;

            const storedAny = state.admin?.stockData?.[symbol];
            let series360 = null;
            if (Array.isArray(storedAny) && storedAny.length === 360) series360 = storedAny;
            if (!series360) series360 = generateSeries(`stock:${symbol}|total360|set:${setId}`, 360, 100 + idx * 3);
            const series = series360.slice(sliceStart, sliceEnd);

            const lastPrice = last(series, 0);
            const pct = percentChange(series);
            const pctLabel = `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;
            const pctCls = pct >= 0 ? "text-emerald-300" : "text-rose-300";
            return `
              <div class="overflow-hidden rounded-2xl border border-white/10 bg-slate-950/40 p-4">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <div class="text-sm font-extrabold text-slate-100">${escapeHtml(symbol)}</div>
                    <div class="mt-1 text-xs text-slate-400">Age ${escapeHtml(activeAge)} • 24 pts</div>
                  </div>
                  <div class="text-right">
                    <div class="text-sm font-extrabold text-slate-100">${fmtMoney(lastPrice)}</div>
                    <div class="mt-1 text-xs font-semibold ${pctCls}">${escapeHtml(pctLabel)}</div>
                  </div>
                </div>
                <div class="mt-3 overflow-hidden rounded-xl border border-white/10 bg-slate-950/40 p-2">
                  ${lineChartSvg(series, { w: 560, h: 120 })}
                </div>
              </div>
            `;
          });

          const list = `
            <div class="grid gap-3">
              <div class="rounded-2xl border border-white/10 bg-white/5 p-3">${ageTabs}</div>
              <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">${stockCards.join("")}</div>
            </div>
          `;
          return `
            <div class="fixed inset-0 z-50">
              <div class="absolute inset-0 bg-black/60" data-action="closeSetupPeek"></div>
              <div class="absolute inset-0 grid place-items-center p-4">
                <div class="h-[90vh] w-[90vw] max-w-6xl overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-2xl">
                  <div class="flex items-center justify-between gap-3 border-b border-white/10 bg-white/5 px-5 py-4">
                    <div>
                      <div class="text-lg font-extrabold">Stock Set</div>
                      <div class="mt-1 text-xs text-slate-300">${escapeHtml(label)}</div>
                    </div>
                    <button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="closeSetupPeek">Close</button>
                  </div>
                  <div class="h-[calc(90vh-64px)] overflow-y-auto p-5">
                    <div class="grid gap-3">
                      <div class="rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-slate-200">Age-based stock datasets. 24 datasets per age, each with 360 points (demo).</div>
                      <div>${list}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          `;
        })()
      : "";

  const startConfirmModal =
    step === "3" && role === "normal" && confirmStart === "1"
      ? (() => {
          const balance = Number(normalAdmin?.credits || 0);
          const after = Math.max(0, balance - requiredCredits);
          return `
            <div class="fixed inset-0 z-[55]">
              <div class="absolute inset-0 bg-black/60" data-action="closeSetupConfirm"></div>
              <div class="absolute inset-0 grid place-items-center p-4">
                <div class="h-[90vh] w-[90vw] max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-2xl">
                  <div class="flex items-center justify-between gap-3 border-b border-white/10 bg-white/5 px-5 py-4">
                    <div>
                      <div class="text-lg font-extrabold">Confirm Start Game</div>
                      <div class="mt-1 text-xs text-slate-300">This action will deduct credits and create a new game room.</div>
                    </div>
                    <button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="closeSetupConfirm">Close</button>
                  </div>

                  <div class="h-[calc(90vh-64px)] overflow-y-auto p-5">
                    <div class="grid gap-4">
                      <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
                        <div class="text-xs font-semibold text-slate-300">Credits deduction</div>
                        <div class="mt-3 grid gap-3 sm:grid-cols-3">
                          <div class="rounded-xl border border-white/10 bg-slate-950/40 p-4">
                            <div class="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Current balance</div>
                            <div class="mt-2 text-2xl font-extrabold text-white">${escapeHtml(String(balance))}</div>
                          </div>
                          <div class="rounded-xl border border-white/10 bg-slate-950/40 p-4">
                            <div class="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">To deduct</div>
                            <div class="mt-2 text-2xl font-extrabold text-amber-300">${escapeHtml(String(requiredCredits))}</div>
                          </div>
                          <div class="rounded-xl border border-white/10 bg-slate-950/40 p-4">
                            <div class="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Balance after</div>
                            <div class="mt-2 text-2xl font-extrabold text-emerald-300">${escapeHtml(String(after))}</div>
                          </div>
                        </div>
                        <div class="mt-4 text-sm text-slate-200">1 credit = 1 player slot. Credits are deducted when you create the room.</div>
                      </div>

                      <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
                        <div class="text-sm font-extrabold">Game summary</div>
                        <div class="mt-3 grid gap-2 text-sm text-slate-100">
                          <div class="flex items-center justify-between gap-3"><span class="text-slate-400">Max players</span><span class="font-extrabold">${escapeHtml(String(cfg.maxPlayers || 0))}</span></div>
                          <div class="flex items-center justify-between gap-3"><span class="text-slate-400">Event set</span><span class="font-extrabold">${escapeHtml(getLabel(eventSets, cfg.eventSetId) || "—")}</span></div>
                          <div class="flex items-center justify-between gap-3"><span class="text-slate-400">Stock set</span><span class="font-extrabold">${escapeHtml(getLabel(stockSets, cfg.stockSetId) || "—")}</span></div>
                        </div>
                      </div>

                      <form class="flex flex-wrap gap-2" data-form="adminSetupConfirmStart">
                        <button class="rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/10" type="button" data-action="closeSetupConfirm">Cancel</button>
                        <button class="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50" type="submit" ${canCreateRoom ? "" : "disabled"}>
                          Confirm & Start Game
                        </button>
                      </form>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          `;
        })()
      : "";

  const content = `
    <div class="grid gap-4">
      ${stepHeader}
      ${step === "2" ? step2 : step === "3" ? step3 : step1}
    </div>
    ${setupPeekModal}
    ${startConfirmModal}
  `;

  return adminShell({ title: "Current Game Setup", content, active: "setup" });
}

function renderPlayerDetailsModal(playerId, allPlayers) {
  if (!playerId) return "";
  
  // Check if we need to get player from a specific game
  const params = new URLSearchParams(window.location.search);
  const gamePlayerId = params.get("gamePlayer");
  
  let player = null;
  
  if (gamePlayerId) {
    // Find player in the specific game
    const games = Array.isArray(state.platform?.games) ? state.platform.games : [];
    const game = games.find((g) => String(g.id || "") === gamePlayerId);
    if (game) {
      const gamePlayers = Array.isArray(game.players) ? game.players : [];
      player = gamePlayers.find((p) => String(p.id || "") === playerId);
      // If not found by ID, try by index
      if (!player && playerId.startsWith("player_")) {
        const index = Number(playerId.replace("player_", ""));
        if (!isNaN(index) && index >= 0 && index < gamePlayers.length) {
          player = gamePlayers[index];
        }
      }
    }
  }
  
  // If not found in game, try in allPlayers
  if (!player) {
    player = allPlayers.find((p) => String(p.id || "") === playerId);
    if (!player && playerId.startsWith("player_")) {
      const index = Number(playerId.replace("player_", ""));
      if (!isNaN(index) && index >= 0 && index < allPlayers.length) {
        player = allPlayers[index];
      }
    }
    // If still not found, try to find by name (fallback)
    if (!player) {
      player = allPlayers.find((p) => String(p.name || "") === playerId);
    }
  }
  
  if (!player) return "";
  
  const isEditMode = String(new URLSearchParams(window.location.search).get("edit") || "") === "1";
  
  // Mock activity log data
  const activities = [
    { age: 25, action: "购买市中心公寓", amount: -50000, type: "房地产/生意" },
    { age: 21, action: "租金收入", amount: 3400, type: "被动收入" },
    { age: 20, action: "购买股票", amount: -10000, type: "投资" },
  ];
  
  return `
    <div class="fixed inset-0 z-50">
      <div class="absolute inset-0 bg-black/60" data-action="closePlayerDetails"></div>
      <div class="absolute inset-0 grid place-items-center p-5">
        <div class="w-[90vw] max-w-4xl max-h-[90vh] overflow-hidden rounded-2xl bg-slate-900 shadow-2xl">
          <div class="flex h-full flex-col">
            <div class="sticky top-0 z-10 border-b border-white/10 bg-slate-900/95 backdrop-blur">
              <div class="flex items-center justify-between px-6 py-4">
                <div class="text-lg font-extrabold text-white">${escapeHtml(player.name)} - Details</div>
                <div class="flex items-center gap-2">
                  ${isEditMode ? `
                    <button class="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="togglePlayerEdit" data-player-id="${escapeHtml(playerId)}">Cancel</button>
                  ` : `
                    <button class="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="togglePlayerEdit" data-player-id="${escapeHtml(playerId)}">Edit</button>
                  `}
                  <button class="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="closePlayerDetails">Close</button>
                </div>
              </div>
            </div>
            <div class="flex-1 overflow-y-auto px-6 py-6">
              ${isEditMode ? `
                <form class="grid gap-6" data-form="updatePlayer" data-player-id="${escapeHtml(playerId)}">
                  <div class="grid gap-4 md:grid-cols-2">
                    <label class="grid gap-1">
                      <div class="text-xs font-semibold text-slate-300">Name</div>
                      <input name="name" value="${escapeHtml(player.name || "")}" class="rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-100 outline-none focus:border-white/20" required />
                    </label>
                    <label class="grid gap-1">
                      <div class="text-xs font-semibold text-slate-300">Cash</div>
                      <input type="number" name="cash" value="${escapeHtml(String(player.cash || 0))}" class="rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-100 outline-none focus:border-white/20" required />
                    </label>
                    <label class="grid gap-1">
                      <div class="text-xs font-semibold text-slate-300">Assets Value</div>
                      <input type="number" name="assetsValue" value="${escapeHtml(String(player.assetsValue || 0))}" class="rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-100 outline-none focus:border-white/20" required />
                    </label>
                    <label class="grid gap-1">
                      <div class="text-xs font-semibold text-slate-300">Total Value</div>
                      <input type="number" name="totalValue" value="${escapeHtml(String(player.totalValue || 0))}" class="rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-100 outline-none focus:border-white/20" required />
                    </label>
                  </div>
                  <div class="flex justify-end gap-2">
                    <button type="button" class="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="togglePlayerEdit" data-player-id="${escapeHtml(playerId)}">Cancel</button>
                    <button type="submit" class="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500">Save Changes</button>
                  </div>
                </form>
              ` : `
                <div class="grid gap-6">
                  <div class="rounded-xl border border-white/10 bg-white/5 p-5">
                    <div class="text-sm font-semibold text-slate-300 mb-4">Current Situation</div>
                    <div class="grid gap-4 md:grid-cols-2">
                      <div>
                        <div class="text-xs text-slate-400">Cash</div>
                        <div class="mt-1 text-lg font-extrabold text-white">RM ${escapeHtml(Number(player.cash || 0).toLocaleString())}</div>
                      </div>
                      <div>
                        <div class="text-xs text-slate-400">Assets Value</div>
                        <div class="mt-1 text-lg font-extrabold text-white">RM ${escapeHtml(Number(player.assetsValue || 0).toLocaleString())}</div>
                      </div>
                      <div>
                        <div class="text-xs text-slate-400">Total Value</div>
                        <div class="mt-1 text-lg font-extrabold text-white">RM ${escapeHtml(Number(player.totalValue || 0).toLocaleString())}</div>
                      </div>
                      <div>
                        <div class="text-xs text-slate-400">Player ID</div>
                        <div class="mt-1 text-sm font-semibold text-slate-200">${escapeHtml(player.id || "")}</div>
                      </div>
                    </div>
                  </div>
                  
                  <div class="rounded-xl border border-white/10 bg-white/5 p-5">
                    <div class="text-sm font-semibold text-slate-300 mb-4">Activity Log</div>
                    <div class="grid gap-3">
                      ${activities.map((act) => `
                        <div class="rounded-lg border border-white/10 bg-white/5 p-4">
                          <div class="text-xs font-semibold text-slate-400">年龄：${escapeHtml(String(act.age))}</div>
                          <div class="mt-2 text-base font-extrabold text-white">${escapeHtml(act.action)}</div>
                          <div class="mt-2 text-base font-extrabold ${act.amount >= 0 ? "text-emerald-400" : "text-rose-400"}">${act.amount >= 0 ? "+" : ""}RM${escapeHtml(Math.abs(act.amount).toLocaleString())}</div>
                          <div class="mt-2 inline-flex rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-300">${escapeHtml(act.type)}</div>
                        </div>
                      `).join("")}
                    </div>
                  </div>
                </div>
              `}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function tabButton(label, tab, isActive) {
  const base = "rounded-lg px-3 py-2 text-xs font-semibold";
  const cls = isActive ? `${base} bg-white text-slate-900` : `${base} bg-white/5 text-slate-200 hover:bg-white/10`;
  return `<button class="${cls}" data-action="adminTab" data-tab="${escapeHtml(tab)}">${escapeHtml(label)}</button>`;
}

function pageAdminLive() {
  if (!requireNormalOrCoreAdmin()) return "";

  const g = state.admin.game;
  const allPlayers = state.admin.players;
  const tab = g.ui.activeTab;
  const params = new URLSearchParams(window.location.search);
  const searchQuery = String(params.get("search") || "").toLowerCase().trim();
  const selectedPlayerId = String(params.get("player") || "");
  
  // Filter players by search query
  const players = searchQuery
    ? allPlayers.filter((p) => String(p.name || "").toLowerCase().includes(searchQuery))
    : allPlayers;

  const headerCard = `
    <div class="rounded-2xl border border-white/10 bg-gradient-to-br from-white to-slate-50 p-6 text-slate-900 shadow-lg">
      <div class="text-center">
        <div class="text-xs font-semibold text-slate-500 uppercase tracking-wide">${escapeHtml(g.name || "Game")}</div>
        <div class="mt-1 text-3xl font-extrabold tracking-wider">${escapeHtml(g.code || "—")}</div>
      </div>

      <div class="mt-6 grid grid-cols-2 gap-3">
        <div class="rounded-xl bg-gradient-to-br from-indigo-50 to-indigo-100 p-4 border border-indigo-200">
          <div class="text-xs font-semibold text-indigo-600">Game Duration</div>
          <div class="mt-1 text-base font-extrabold text-indigo-900">${escapeHtml(String(g.durationMinutes))} min</div>
        </div>
        <div class="rounded-xl bg-gradient-to-br from-emerald-50 to-emerald-100 p-4 border border-emerald-200">
          <div class="text-xs font-semibold text-emerald-600">Current Time</div>
          <div class="mt-1 text-base font-extrabold text-emerald-900">${escapeHtml(g.currentTime)}</div>
        </div>
      </div>

      <div class="mt-6 flex justify-center">
        <button class="rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 px-8 py-3 text-sm font-extrabold text-white hover:from-indigo-500 hover:to-indigo-600 shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed" data-action="adminStart" ${g.status === "running" ? "disabled" : ""}>
          ${g.status === "running" ? "Game Running" : "Start Game"}
        </button>
      </div>

      <div class="mt-6 grid gap-3">
        <div class="flex flex-wrap justify-between gap-2">
          <button class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50 transition-colors" data-action="go" data-path="/admin/stock?symbol=BTC">BTC Price</button>
          <button class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50 transition-colors" data-action="go" data-path="/admin/stock?symbol=KLSI">KLSI Price</button>
          <button class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50 transition-colors" data-action="go" data-path="/admin/stock?symbol=GOLD">GOLD Price</button>
          <button class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50 transition-colors" data-action="go" data-path="/admin/stock?symbol=SNP500">SNP500 Price</button>
        </div>

        <div>
          <button class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50 transition-colors" data-action="go" data-path="/admin/all-stocks">All Price</button>
        </div>

        <div class="flex flex-wrap justify-between gap-2">
          <button class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50 transition-colors" data-action="go" data-path="/admin/rank">Rank</button>
          <button class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50 transition-colors" data-action="go" data-path="/admin/event?id=evt_a">Event A</button>
          <button class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50 transition-colors" data-action="go" data-path="/admin/event?id=evt_b">Event B</button>
        </div>

        <div>
          <button class="w-full rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-3 py-3 text-xs font-extrabold uppercase tracking-wide text-slate-900 shadow-lg hover:from-amber-500 hover:to-amber-600 transition-all" data-action="adminEnd">End Game</button>
        </div>
      </div>
    </div>
  `;

  const playerRows = players
    .map(
      (p, index) => {
        const playerId = p.id || `player_${index}`;
        return `
        <tr class="border-t border-white/10 cursor-pointer hover:bg-white/5 transition-colors" data-action="openPlayerDetails" data-player-id="${escapeHtml(playerId)}">
          <td class="px-4 py-3 text-sm text-slate-100" data-action="openPlayerDetails" data-player-id="${escapeHtml(playerId)}">${escapeHtml(p.name)}</td>
          <td class="px-4 py-3 text-sm text-slate-100" data-action="openPlayerDetails" data-player-id="${escapeHtml(playerId)}">${escapeHtml(String(p.cash))}</td>
          <td class="px-4 py-3 text-sm text-slate-100" data-action="openPlayerDetails" data-player-id="${escapeHtml(playerId)}">${escapeHtml(String(p.assetsValue))}</td>
          <td class="px-4 py-3 text-sm font-semibold text-slate-100" data-action="openPlayerDetails" data-player-id="${escapeHtml(playerId)}">${escapeHtml(String(p.totalValue))}</td>
        </tr>
      `;
      }
    )
    .join("\n");

  const tabBody =
    tab === "players"
      ? `
        <div class="overflow-hidden rounded-2xl border border-white/10 bg-white/5">
          <div class="flex items-center justify-between gap-2 px-4 py-3">
            <div class="text-sm font-bold">Players</div>
            <div class="flex items-center gap-2">
              <input 
                type="text" 
                placeholder="Search player..." 
                value="${escapeHtml(searchQuery)}"
                class="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 outline-none focus:border-white/20 focus:bg-white/10"
                data-action="searchPlayers"
                style="min-width: 150px;"
              />
              <button class="rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/15" data-action="simulateJoin">Simulate join</button>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left">
              <thead class="bg-white/5 text-xs font-semibold text-slate-300">
                <tr>
                  <th class="px-4 py-3">Player</th>
                  <th class="px-4 py-3">Cash</th>
                  <th class="px-4 py-3">Assets Value</th>
                  <th class="px-4 py-3">Total Value</th>
                </tr>
              </thead>
              <tbody>
                ${playerRows || ""}
              </tbody>
            </table>
          </div>
        </div>
      `
      : tab === "stocks"
        ? renderStocksTab()
        : `<div class="rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-slate-200">Events tab (demo placeholder)</div>`;

  const content = `
    <div class="grid gap-4">
      <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="text-lg font-extrabold tracking-tight">Current Game Live</div>
            <div class="mt-1 text-sm text-slate-300">Control game flow, view players, stocks, and events.</div>
          </div>
          <div class="flex items-center gap-2">
            <button class="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="go" data-path="/admin/setup">Back to setup</button>
          </div>
        </div>
      </div>

      <div>${headerCard}</div>

      <div class="flex flex-wrap items-center gap-2">
        ${tabButton("Players", "players", tab === "players")}
        ${tabButton("Stocks", "stocks", tab === "stocks")}
        ${tabButton("Events", "events", tab === "events")}
      </div>

      ${tabBody}
    </div>
  `;

  const playerDetailsModal = renderPlayerDetailsModal(selectedPlayerId, allPlayers);
  return adminShell({ title: "Current Game Live", content, active: "live", additionalOverlays: playerDetailsModal });
}

function last(arr, fallback) {
  return Array.isArray(arr) && arr.length ? arr[arr.length - 1] : fallback;
}

function percentChange(series) {
  if (!Array.isArray(series) || series.length < 2) return 0;
  const a = Number(series[0]);
  const b = Number(last(series, a));
  if (!a) return 0;
  return ((b - a) / a) * 100;
}

function sparklineSvg(series) {
  const w = 520;
  const h = 170;
  const pad = 10;
  const safe = Array.isArray(series) ? series.map((n) => Number(n)).filter((n) => Number.isFinite(n)) : [];
  const xs = safe.length ? safe : [0, 0];
  const min = Math.min(...xs);
  const max = Math.max(...xs);
  const span = max - min || 1;

  const pts = xs
    .map((v, i) => {
      const x = pad + (i / Math.max(1, xs.length - 1)) * (w - pad * 2);
      const y = pad + (1 - (v - min) / span) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const lastPt = pts.split(" ").pop();

  return `
    <svg viewBox="0 0 ${w} ${h}" class="h-40 w-full" aria-hidden="true">
      <defs>
        <linearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.28" />
          <stop offset="100%" stop-color="#38bdf8" stop-opacity="0" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${w}" height="${h}" fill="white" />
      <path d="M ${pts}" fill="none" stroke="#38bdf8" stroke-width="2" />
      <path d="M ${pts} L ${w - pad} ${h - pad} L ${pad} ${h - pad} Z" fill="url(#fill)" />
      ${lastPt ? `<circle cx="${lastPt.split(",")[0]}" cy="${lastPt.split(",")[1]}" r="3.5" fill="#0ea5e9" />` : ""}
    </svg>
  `;
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < String(str).length; i += 1) {
    h ^= String(str).charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateSeries(seedKey, length, baseValue) {
  const len = Math.max(2, Number(length || 0));
  const base = Number.isFinite(Number(baseValue)) ? Number(baseValue) : 100;
  const rand = mulberry32(hashString(seedKey));
  const series = [];
  let v = base;
  let drift = (rand() - 0.5) * 0.08;
  for (let i = 0; i < len; i += 1) {
    if (i % 60 === 0) drift = (rand() - 0.5) * 0.12;
    const shock = (rand() - 0.5) * 0.9;
    v = Math.max(0.01, v * (1 + drift * 0.01) + shock);
    series.push(Number(v.toFixed(2)));
  }
  return series;
}

function lineChartSvg(series, opts = {}) {
  const w = Math.max(240, Number(opts.w || 520));
  const h = Math.max(120, Number(opts.h || 170));
  const pad = 10;
  const raw = Array.isArray(series) ? series.map((n) => Number(n)) : [];
  const xs = raw.length ? raw.map((n) => (Number.isFinite(n) ? n : 0)) : [0, 0];
  const min = Math.min(...xs);
  const max = Math.max(...xs);
  const span = max - min || 1;
  const pts = xs
    .map((v, i) => {
      const x = pad + (i / Math.max(1, xs.length - 1)) * (w - pad * 2);
      const y = pad + (1 - (v - min) / span) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const lastPt = pts.split(" ").pop();

  const tooltipStart = Number.isFinite(Number(opts.tooltipSliceStart)) ? Number(opts.tooltipSliceStart) : null;
  const tooltipEnd = Number.isFinite(Number(opts.tooltipSliceEnd)) ? Number(opts.tooltipSliceEnd) : null;
  const tooltipLabel = String(opts.tooltipSliceLabel || "");
  const showTooltips = tooltipStart !== null && tooltipEnd !== null && tooltipEnd > tooltipStart;
  const tooltipCircles = showTooltips
    ? Array.from({ length: Math.max(0, Math.min(xs.length, tooltipEnd) - Math.max(0, tooltipStart)) }).map((_, j) => {
        const i = Math.max(0, tooltipStart) + j;
        const v = xs[i];
        const x = pad + (i / Math.max(1, xs.length - 1)) * (w - pad * 2);
        const y = pad + (1 - (v - min) / span) * (h - pad * 2);
        const local = i - Math.max(0, tooltipStart) + 1;
        const localTotal = Math.max(0, tooltipEnd - tooltipStart);
        const prefix = tooltipLabel ? `${tooltipLabel} • ` : "";
        const title = `${prefix}Point ${local}/${localTotal} (Global ${i + 1}/${xs.length}) = ${Number(v).toFixed(2)}`;
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" fill="transparent" stroke="transparent" style="pointer-events:all"><title>${escapeHtml(title)}</title></circle>`;
      })
    : "";
  return `
    <svg viewBox="0 0 ${w} ${h}" class="w-full" aria-hidden="true">
      <defs>
        <linearGradient id="lineFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="#818cf8" stop-opacity="0.22" />
          <stop offset="100%" stop-color="#818cf8" stop-opacity="0" />
        </linearGradient>
      </defs>
      <path d="M ${pts}" fill="none" stroke="#a5b4fc" stroke-width="2" />
      <path d="M ${pts} L ${w - pad} ${h - pad} L ${pad} ${h - pad} Z" fill="url(#lineFill)" />
      ${tooltipCircles}
      ${lastPt ? `<circle cx="${lastPt.split(",")[0]}" cy="${lastPt.split(",")[1]}" r="3" fill="#6366f1" />` : ""}
    </svg>
  `;
}

function stockCard(symbolKey) {
  const s = state.admin.stocks[symbolKey];
  const series = s?.series || [];
  const price = last(series, 0);
  const pct = percentChange(series);
  const pctLabel = `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;
  const pctCls = pct >= 0 ? "text-emerald-500" : "text-rose-500";

  return `
    <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div class="text-center">
        <div class="text-xs font-semibold text-slate-500">${escapeHtml(s.symbol)} | ${escapeHtml(s.name)}</div>
        <div class="mt-1 text-sm font-bold text-slate-900">${escapeHtml(s.currency)} ${escapeHtml(String(price))} <span class="${pctCls}">(${escapeHtml(pctLabel)})</span></div>
        <div class="mt-3">${sparklineSvg(series)}</div>
        <div class="mt-2 text-center text-[10px] font-semibold text-slate-400">Stock Price</div>
      </div>
    </div>
  `;
}

function renderStocksTab() {
  return `
    <div class="grid gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 md:grid-cols-2">
      ${stockCard("BTC")}
      ${stockCard("KLSI")}
      ${stockCard("GOLD")}
      ${stockCard("SNP500")}
    </div>
  `;
}

function manageTimers() {
  const { path } = getRoute();
  const onStocksTab = path === "/admin/live" && state.admin.game.ui.activeTab === "stocks";

  if (onStocksTab && !stocksTimer) {
    stocksTimer = window.setInterval(() => {
      setState(tickStocks(state));
    }, 1000);
  }

  if (!onStocksTab && stocksTimer) {
    window.clearInterval(stocksTimer);
    stocksTimer = null;
  }
}

function pageHome() {
  const content = `
    <div class="grid gap-6">
      <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 class="text-2xl font-bold">Stage 2 Demo Shell</h1>
        <p class="mt-2 text-sm text-slate-600">This is a fresh project scaffold. Upload your Stage 1 screenshots and I’ll rebuild the flows with a nicer UI and add new Stage 2 demo functions.</p>

        <div class="mt-5 flex flex-wrap gap-2">
          <button class="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800" data-action="go" data-path="/login">Start (login)</button>
          <button class="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50" data-action="go" data-path="/dashboard">Skip to dashboard</button>
        </div>
      </section>

      <section class="grid gap-3 md:grid-cols-3">
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div class="text-sm font-bold">Frontend-only</div>
          <div class="mt-2 text-sm text-slate-600">No backend needed; we’ll mock data and keep flows realistic.</div>
        </div>
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div class="text-sm font-bold">Revamp-ready</div>
          <div class="mt-2 text-sm text-slate-600">Easy to map your screenshots into pages + components.</div>
        </div>
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div class="text-sm font-bold">Programmer handoff</div>
          <div class="mt-2 text-sm text-slate-600">We’ll generate acceptance criteria + API contracts later.</div>
        </div>
      </section>
    </div>
  `;

  return layout({ title: "Home", content, active: "" });
}

function routeToHtml() {
  const { path, params } = getRoute();
  const role = getSessionRole();

  if (path === "/login") return pageLogin();
  if (path === "/player/login") return pagePlayerLogin();
  if (path === "/player/home") return pagePlayerHome(params);
  if (path === "/player/assets") return pagePlayerAssets(params);
  if (path === "/player/invest") return pagePlayerInvest(params);
  if (path === "/player/stocks") return pagePlayerStocks(params);
  if (path === "/player/profile") return pagePlayerProfile(params);
  if (path === "/dashboard") return pageDashboard();
  if (path === "/players" || path === "/items") {
    if (role === "player") return pagePlayerHome(params);
    if (role === "core") return pageAdminPlayerManagement(params);
    if (role === "normal") {
      navigate("/admin");
      return "";
    }
    return pagePlayers(params?.get("debug") === "1" ? params : new URLSearchParams("debug=1"));
  }
  if (path === "/settings") return pageSettings();
  if (path === "/credits") return pageCredits();
  if (path === "/core") return pageCoreConsole();
  if (path === "/admin/setup") return pageAdminSetup(params);
  if (path === "/admin/live") return pageAdminLive();
  if (path === "/admin/rank") return pageAdminRank(params);
  if (path === "/admin/event") return pageAdminEvent(params);
  if (path === "/admin/stock") return pageAdminStock(params);
  if (path === "/admin/all-stocks") return pageAdminAllStocks(params);
  if (path === "/admin") return pageAdminHome();
  if (path === "/admin/games") return pageAdminGames(params);
  if (path === "/admin/packages") return pageAdminPackages(params);
  if (path === "/admin/player") return pageAdminPlayerSettings(params);
  if (path === "/admin/player-management") return pageAdminPlayerManagement(params);
  if (path === "/admin/funds") return pageAdminPlayerSettings(params);
  if (path === "/admin/events") return pageAdminEventSetups(params);
  if (path === "/admin/stocks") return pageAdminStockSettings(params);
  return pageHome();
}

function pagePlayerLogin(params) {
  const step = String(params?.get("step") || "phone");
  const phone = String(params?.get("phone") || "");
  const otp = String(params?.get("otp") || "");
  const roomCode = String(params?.get("roomCode") || "");

  let content = "";

  if (step === "phone") {
    content = `
      <div class="mx-auto grid max-w-lg gap-6">
        <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 class="text-xl font-bold">Player Login</h1>
          <p class="mt-2 text-sm text-slate-600">Enter your phone number to continue.</p>
          <form class="mt-5 grid gap-4" data-form="playerLoginPhone">
            <label class="grid gap-1">
              <div class="text-sm font-semibold text-slate-700">Phone number</div>
              <input name="phone" class="rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-slate-900" placeholder="0100000001" value="${escapeHtml(phone)}" required />
              <div class="text-xs text-slate-500">Demo phones: 0100000001 - 0100000006</div>
            </label>
            <button class="rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800" type="submit">Continue</button>
          </form>
          <div class="mt-4 text-xs text-slate-500">Admins: <button class="underline" data-action="go" data-path="/login">Go admin login</button></div>
        </section>
      </div>
    `;
  } else if (step === "otp") {
    content = `
      <div class="mx-auto grid max-w-lg gap-6">
        <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 class="text-xl font-bold">Enter OTP</h1>
          <p class="mt-2 text-sm text-slate-600">We sent a verification code to ${escapeHtml(phone)}</p>
          <form class="mt-5 grid gap-4" data-form="playerLoginOTP">
            <input type="hidden" name="phone" value="${escapeHtml(phone)}" />
            <label class="grid gap-1">
              <div class="text-sm font-semibold text-slate-700">OTP Code</div>
              <input name="otp" class="rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-slate-900" placeholder="123456" value="${escapeHtml(otp)}" maxlength="6" required />
              <div class="text-xs text-slate-500">Demo OTP: 123456</div>
            </label>
            <button class="rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800" type="submit">Verify</button>
          </form>
          <div class="mt-4">
            <button class="text-xs text-slate-500 underline" data-action="go" data-path="/player/login">Back to phone number</button>
          </div>
        </section>
      </div>
    `;
  } else if (step === "room") {
    content = `
      <div class="mx-auto grid max-w-lg gap-6">
        <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 class="text-xl font-bold">Join Game Room</h1>
          <p class="mt-2 text-sm text-slate-600">Enter the room code to join the game.</p>
          <form class="mt-5 grid gap-4" data-form="playerLoginRoom">
            <input type="hidden" name="phone" value="${escapeHtml(phone)}" />
            <input type="hidden" name="otp" value="${escapeHtml(otp)}" />
            <label class="grid gap-1">
              <div class="text-sm font-semibold text-slate-700">Room Code</div>
              <input name="roomCode" class="rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-slate-900 uppercase" placeholder="ABC123" value="${escapeHtml(roomCode)}" maxlength="6" required />
              <div class="text-xs text-slate-500">Enter the 6-character room code</div>
            </label>
            <button class="rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800" type="submit">Join Game</button>
          </form>
          <div class="mt-4">
            <button class="text-xs text-slate-500 underline" data-action="go" data-path="/player/login?step=otp&phone=${encodeURIComponent(phone)}">Back to OTP</button>
          </div>
        </section>
      </div>
    `;
  }

  return layout({ title: "Player Login", content, active: "" });
}

function pagePlayerProfile(params) {
  const u = getSessionPlayer();
  if (!u) {
    navigate("/player/login");
    return "";
  }
  const phone = String(params?.get("phone") || u.phone || "");
  const games = Array.isArray(state.platform?.games) ? state.platform.games : [];
  const matches = games
    .flatMap((g) => (Array.isArray(g.players) ? g.players.map((p) => ({ ...p, _game: g })) : []))
    .filter((p) => String(p.phone || "") === phone);

  const byGame = matches.map((p) => {
    const g = p._game || {};
    return {
      gameId: String(g.id || ""),
      code: String(g.code || ""),
      name: String(g.name || ""),
      createdAt: String(g.createdAt || ""),
      playerId: String(p.id || ""),
    };
  });

  const rows = byGame
    .map(
      (x) => `
        <tr class="border-t border-slate-200">
          <td class="px-4 py-3 text-sm font-semibold text-slate-900">${escapeHtml(x.code)}</td>
          <td class="px-4 py-3 text-sm text-slate-700">${escapeHtml(x.name)}</td>
          <td class="px-4 py-3 text-sm text-slate-700">${escapeHtml(x.playerId)}</td>
          <td class="px-4 py-3 text-sm text-slate-700">${escapeHtml(formatDate(x.createdAt))}</td>
        </tr>
      `,
    )
    .join("");

  const displayName = matches[0]?.name || u.name || "Player";

  const content = `
    <div class="grid gap-4">
      <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="text-lg font-bold">Welcome, ${escapeHtml(displayName)}</div>
            <div class="mt-1 text-sm text-slate-600">Phone: ${escapeHtml(phone)}</div>
            <div class="mt-1 text-sm text-slate-600">Games played: <span class="font-semibold">${escapeHtml(String(byGame.length))}</span></div>
          </div>
          <button class="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-50" data-action="logout">Logout</button>
        </div>
      </section>

      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div class="px-5 py-4 text-sm font-bold">Games</div>
        <div class="overflow-x-auto">
          <table class="w-full text-left">
            <thead class="bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th class="px-4 py-3">Game Code</th>
                <th class="px-4 py-3">Game Name</th>
                <th class="px-4 py-3">Player ID</th>
                <th class="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody>
              ${rows || `<tr><td colspan="4" class="px-4 py-6 text-sm text-slate-600">No games found for this phone.</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `;
  return layout({ title: "Player Profile", content, active: "" });
}

function pageAdminPlayerManagement(params) {
  if (!requireCoreForSettings()) return "";
  const games = Array.isArray(state.platform?.games) ? state.platform.games : [];
  const selectedPhone = String(params?.get("phone") || "");
  const searchQuery = String(params?.get("search") || "").toLowerCase().trim();

  const entries = games.flatMap((g) => {
    const ps = Array.isArray(g.players) ? g.players : [];
    return ps.map((p) => ({ ...p, _gameId: g.id, _gameCode: g.code, _gameName: g.name, _gameCreatedAt: g.createdAt }));
  });

  const byPhone = new Map();
  for (const p of entries) {
    const phone = String(p.phone || "").trim();
    if (!phone) continue;
    const existing = byPhone.get(phone) || { phone, name: p.name || "—", games: [] };
    existing.name = existing.name || p.name || "—";
    existing.games.push({ gameId: p._gameId, code: p._gameCode, name: p._gameName, createdAt: p._gameCreatedAt, playerId: p.id });
    byPhone.set(phone, existing);
  }

  let list = Array.from(byPhone.values()).sort((a, b) => b.games.length - a.games.length);

  // Apply search filter
  if (searchQuery) {
    list = list.filter((p) => {
      const name = String(p.name || "").toLowerCase();
      const phone = String(p.phone || "").toLowerCase();
      return name.includes(searchQuery) || phone.includes(searchQuery);
    });
  }

  // Calculate dashboard statistics
  const totalPlayers = list.length;
  const totalGames = games.length;
  const totalGamePlays = entries.length;
  const activePlayers = list.filter((p) => p.games.length > 0).length;
  const avgGamesPerPlayer = totalPlayers > 0 ? (totalGamePlays / totalPlayers).toFixed(1) : "0.0";

  const selected = selectedPhone ? byPhone.get(selectedPhone) || null : null;

  const rows = list
    .map((p) => {
      const lastGame = p.games[0] || {};
      return `
        <tr class="border-t border-white/10 hover:bg-white/5">
          <td class="px-4 py-3">
            <button type="button" class="w-full text-left" data-action="openPlayerMgmt" data-phone="${escapeHtml(p.phone)}">
              <div class="text-sm font-semibold text-slate-100">${escapeHtml(String(p.name || "—"))}</div>
              <div class="mt-1 text-xs text-slate-400">${escapeHtml(p.phone)}</div>
            </button>
          </td>
          <td class="px-4 py-3 text-right text-xs font-semibold text-slate-200">${escapeHtml(String(p.games.length))}</td>
          <td class="px-4 py-3 text-xs text-slate-300">${escapeHtml(String(lastGame.code || ""))}</td>
          <td class="px-4 py-3 text-xs text-slate-300">${escapeHtml(String(lastGame.name || ""))}</td>
        </tr>
      `;
    })
    .join("");

  const content = `
    <div class="grid gap-4">
      <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div class="text-lg font-extrabold tracking-tight">Player Management</div>
            <div class="mt-1 text-sm text-slate-300">Record view. All players across games.</div>
          </div>
        </div>
      </div>

      <!-- Dashboard Section -->
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div class="rounded-2xl border border-white/10 bg-gradient-to-br from-indigo-500/20 to-indigo-600/10 p-5">
          <div class="text-xs font-semibold text-slate-300 uppercase tracking-wide">Total Players</div>
          <div class="mt-2 text-3xl font-extrabold text-white">${escapeHtml(String(totalPlayers))}</div>
          <div class="mt-1 text-xs text-slate-400">Unique players registered</div>
        </div>
        <div class="rounded-2xl border border-white/10 bg-gradient-to-br from-emerald-500/20 to-emerald-600/10 p-5">
          <div class="text-xs font-semibold text-slate-300 uppercase tracking-wide">Total Games</div>
          <div class="mt-2 text-3xl font-extrabold text-white">${escapeHtml(String(totalGames))}</div>
          <div class="mt-1 text-xs text-slate-400">Games created</div>
        </div>
        <div class="rounded-2xl border border-white/10 bg-gradient-to-br from-amber-500/20 to-amber-600/10 p-5">
          <div class="text-xs font-semibold text-slate-300 uppercase tracking-wide">Active Players</div>
          <div class="mt-2 text-3xl font-extrabold text-white">${escapeHtml(String(activePlayers))}</div>
          <div class="mt-1 text-xs text-slate-400">Players with games</div>
        </div>
        <div class="rounded-2xl border border-white/10 bg-gradient-to-br from-purple-500/20 to-purple-600/10 p-5">
          <div class="text-xs font-semibold text-slate-300 uppercase tracking-wide">Avg Games/Player</div>
          <div class="mt-2 text-3xl font-extrabold text-white">${escapeHtml(String(avgGamesPerPlayer))}</div>
          <div class="mt-1 text-xs text-slate-400">Average participation</div>
        </div>
      </div>

      <!-- Search Section -->
      <div class="rounded-2xl border border-white/10 bg-white/5 p-4">
        <div class="flex flex-wrap items-center gap-3">
          <div class="flex-1 min-w-[200px]">
            <input
              type="text"
              placeholder="Search by name or phone number..."
              value="${escapeHtml(searchQuery)}"
              class="w-full rounded-xl border border-white/10 bg-slate-950/40 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-400 outline-none focus:border-indigo-500 focus:bg-slate-950/60 transition-all"
              data-action="searchPlayers"
            />
          </div>
          ${searchQuery ? `
            <button
              class="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/10 transition-colors"
              data-action="clearSearch"
            >
              Clear
            </button>
          ` : ""}
        </div>
        ${searchQuery ? `
          <div class="mt-2 text-xs text-slate-400">
            Found ${escapeHtml(String(list.length))} player${list.length !== 1 ? "s" : ""} matching "${escapeHtml(searchQuery)}"
          </div>
        ` : ""}
      </div>

      <div class="overflow-hidden rounded-2xl border border-white/10 bg-white/5">
        <div class="overflow-x-auto">
          <table class="w-full text-left">
            <thead class="bg-white/5 text-xs font-semibold text-slate-300">
              <tr>
                <th class="px-4 py-3">Player</th>
                <th class="px-4 py-3 text-right">Games</th>
                <th class="px-4 py-3">Last Game Code</th>
                <th class="px-4 py-3">Last Game</th>
              </tr>
            </thead>
            <tbody>
              ${rows || `<tr><td colspan="4" class="px-4 py-6 text-sm text-slate-300">${searchQuery ? "No players found matching your search." : "No players."}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    ${
      selected
        ? (() => {
            const gameRows = selected.games
              .slice()
              .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
              .map(
                (g) => `
                  <tr class="border-t border-white/10">
                    <td class="px-4 py-3 text-sm font-semibold text-slate-100">${escapeHtml(String(g.code || ""))}</td>
                    <td class="px-4 py-3 text-sm text-slate-200">${escapeHtml(String(g.name || ""))}</td>
                    <td class="px-4 py-3 text-sm text-slate-200">${escapeHtml(String(g.playerId || ""))}</td>
                    <td class="px-4 py-3 text-sm text-slate-300">${escapeHtml(formatDate(g.createdAt || ""))}</td>
                  </tr>
                `,
              )
              .join("");

            return `
              <div class="fixed inset-0 z-50">
                <div class="absolute inset-0 bg-black/60" data-action="closePlayerMgmt"></div>
                <div class="absolute inset-0 grid place-items-center p-4">
                  <div class="h-[90vh] w-[90vw] max-w-5xl overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-2xl">
                    <div class="flex items-center justify-between gap-3 border-b border-white/10 bg-white/5 px-5 py-4">
                      <div>
                        <div class="text-lg font-extrabold">Player Details</div>
                        <div class="mt-1 text-xs text-slate-300">${escapeHtml(String(selected.name || "—"))} • ${escapeHtml(String(selected.phone || ""))}</div>
                      </div>
                      <button class="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="closePlayerMgmt">Close</button>
                    </div>
                    <div class="h-[calc(90vh-64px)] overflow-y-auto p-5">
                      <div class="grid gap-4">
                        <div class="rounded-2xl border border-white/10 bg-white/5 p-5">
                          <div class="text-xs font-semibold text-slate-300">Games played</div>
                          <div class="mt-2 text-2xl font-extrabold text-white">${escapeHtml(String(selected.games.length))}</div>
                        </div>

                        <div class="overflow-hidden rounded-2xl border border-white/10 bg-white/5">
                          <div class="overflow-x-auto">
                            <table class="w-full text-left">
                              <thead class="bg-white/5 text-xs font-semibold text-slate-300">
                                <tr>
                                  <th class="px-4 py-3">Game Code</th>
                                  <th class="px-4 py-3">Game</th>
                                  <th class="px-4 py-3">Player ID</th>
                                  <th class="px-4 py-3">Created</th>
                                </tr>
                              </thead>
                              <tbody>
                                ${gameRows || `<tr><td colspan="4" class="px-4 py-6 text-sm text-slate-300">No games.</td></tr>`}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            `;
          })()
        : ""
    }
  `;

  return adminShell({ title: "Player Management", content, active: "playerManagement" });
}

function bindEvents(root) {
  root.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.getAttribute("data-action");
    
    // Stop propagation for buttons inside modals to prevent backdrop clicks
    if (btn.closest(".pointer-events-auto")) {
      e.stopPropagation();
    }

    if (action === "setPhoneStyle") {
      const style = btn.getAttribute("data-style");
      if (style !== "iphone" && style !== "android") return;
      localStorage.setItem("stage2_phone_style", style);
      render();
      return;
    }

    if (action === "setBrowserChrome") {
      const b = btn.getAttribute("data-browser");
      if (b !== "none" && b !== "safari" && b !== "chrome") return;
      localStorage.setItem("stage2_browser_chrome", b);
      render();
      return;
    }

    if (action === "openActivityLog") {
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.set("al", "1");
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "openActivityLogFromProfile") {
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("pf"); // Close profile
      next.set("al", "1"); // Open activity log
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "closeActivityLog") {
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("al");
      navigate(`${path}${next.toString() ? `?${next.toString()}` : ""}`);
      return;
    }

    if (action === "openPlayerProfile") {
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.set("pf", "1");
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "closePlayerProfile") {
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("pf");
      navigate(`${path}${next.toString() ? `?${next.toString()}` : ""}`);
      return;
    }

    if (action === "expandStockBuy") {
      const investment = btn.getAttribute("data-investment");
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      
      // Close all other stocks
      const allStocks = ["MBB", "GOLD", "BTC", "1231"];
      allStocks.forEach(stockId => {
        if (stockId !== investment) {
          next.delete(`expandStockBuy_${stockId}`);
          next.delete(`expandStockSell_${stockId}`);
        }
      });
      
      // Open current stock
      next.set(`expandStockBuy_${investment}`, "1");
      next.delete(`expandStockSell_${investment}`);
      next.delete(`error_${investment}`);
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "expandStockSell") {
      const investment = btn.getAttribute("data-investment");
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      
      // Close all other stocks
      const allStocks = ["MBB", "GOLD", "BTC", "1231"];
      allStocks.forEach(stockId => {
        if (stockId !== investment) {
          next.delete(`expandStockBuy_${stockId}`);
          next.delete(`expandStockSell_${stockId}`);
        }
      });
      
      // Open current stock
      next.set(`expandStockSell_${investment}`, "1");
      next.delete(`expandStockBuy_${investment}`);
      next.delete(`error_${investment}`);
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "stockBuy" || action === "stockSell") {
      const investment = btn.getAttribute("data-investment");
      const { path, params } = getRoute();
      const amount = String(params?.get(`amount_${investment}`) || "").trim();
      const amountNum = Number(amount.replace(/\D/g, ""));
      
      // Check if amount is 0 or empty
      if (!amount || amountNum === 0) {
        const next = new URLSearchParams(params);
        next.set(`error_${investment}`, "1");
        navigate(`${path}?${next.toString()}`);
        return;
      }
      
      // Show confirmation modal
      const next = new URLSearchParams(params);
      const actionType = action === "stockBuy" ? "buy" : "sell";
      next.set("confirmInv", investment);
      next.set("confirmAction", actionType);
      next.set("confirmAmount", amount);
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "portfolioSell") {
      const stockSym = btn.getAttribute("data-stock");
      const qty = btn.getAttribute("data-qty");
      const value = btn.getAttribute("data-value");
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      
      // Get stock name from symbol
      const stockNames = {
        "MBB": "Maybank",
        "GOLD": "Gold",
        "BTC": "Bitcoin",
        "1231": "Nvidia"
      };
      const stockName = stockNames[stockSym] || stockSym;
      
      // Show confirmation modal
      next.set("confirmInv", stockSym);
      next.set("confirmAction", "sell");
      next.set("confirmAmount", qty);
      next.set("confirmValue", value);
      next.set("confirmName", stockName);
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "togglePortfolioExpand") {
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      const isExpanded = String(next.get("expandPortfolio") || "") === "1";
      if (isExpanded) {
        next.delete("expandPortfolio");
      } else {
        next.set("expandPortfolio", "1");
      }
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "confirmInvestAction") {
      const investment = btn.getAttribute("data-investment");
      const actionType = btn.getAttribute("data-action-type");
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("confirmInv");
      next.delete("confirmAction");
      next.delete("confirmAmount");
      next.set("investSuccess", "1");
      next.set("successAction", actionType); // Preserve action type for success message
      // Clean up expansion states (both investments and stocks)
      next.delete(`expandBuy_${investment}`);
      next.delete(`expandSell_${investment}`);
      next.delete(`expandStockBuy_${investment}`);
      next.delete(`expandStockSell_${investment}`);
      next.delete(`amount_${investment}`);
      next.delete(`error_${investment}`);
      navigate(`${path}?${next.toString()}`);
      
      // Auto-close success message after 2 seconds
      window.setTimeout(() => {
        const current = getRoute();
        const now = new URLSearchParams(current.params);
        if (String(now.get("investSuccess") || "") !== "1") return;
        now.delete("investSuccess");
        now.delete("successAction");
        navigate(`${current.path}${now.toString() ? `?${now.toString()}` : ""}`);
      }, 2000);
      return;
    }

    if (action === "closeInvestModal") {
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("confirmInv");
      next.delete("confirmAction");
      next.delete("confirmAmount");
      next.delete("confirmValue");
      next.delete("confirmName");
      next.delete("investSuccess");
      next.delete("successAction");
      navigate(`${path}${next.toString() ? `?${next.toString()}` : ""}`);
      return;
    }

    if (action === "expandInvestBuy") {
      const investment = btn.getAttribute("data-investment");
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      
      // Close all other investments
      const allInvestments = ["fd", "mutual"];
      allInvestments.forEach(invId => {
        if (invId !== investment) {
          next.delete(`expandBuy_${invId}`);
          next.delete(`expandSell_${invId}`);
        }
      });
      
      // Open current investment
      next.set(`expandBuy_${investment}`, "1");
      next.delete(`expandSell_${investment}`);
      next.delete(`error_${investment}`);
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "expandInvestSell") {
      const investment = btn.getAttribute("data-investment");
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      
      // Close all other investments
      const allInvestments = ["fd", "mutual"];
      allInvestments.forEach(invId => {
        if (invId !== investment) {
          next.delete(`expandBuy_${invId}`);
          next.delete(`expandSell_${invId}`);
        }
      });
      
      // Open current investment
      next.set(`expandSell_${investment}`, "1");
      next.delete(`expandBuy_${investment}`);
      next.delete(`error_${investment}`);
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "investBuy" || action === "investSell") {
      const investment = btn.getAttribute("data-investment");
      const { path, params } = getRoute();
      const amount = String(params?.get(`amount_${investment}`) || "").trim();
      const amountNum = Number(amount.replace(/\D/g, ""));
      
      // Check if amount is 0 or empty
      if (!amount || amountNum === 0) {
        const next = new URLSearchParams(params);
        next.set(`error_${investment}`, "1");
        navigate(`${path}?${next.toString()}`);
        return;
      }
      
      // Show confirmation modal
      const next = new URLSearchParams(params);
      const actionType = action === "investBuy" ? "buy" : "sell";
      next.set("confirmInv", investment);
      next.set("confirmAction", actionType);
      next.set("confirmAmount", amount);
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "expandLoan" || action === "expandCreditCardLoan") {
      const investment = btn.getAttribute("data-investment");
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      
      // Close repay expansion
      next.delete(`expandRepay_${investment}`);
      next.delete(`error_${investment}`);
      
      // Open loan expansion
      next.set(`expandLoan_${investment}`, "1");
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "expandRepay" || action === "expandCreditCardRepay") {
      const investment = btn.getAttribute("data-investment");
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      
      // Close loan expansion
      next.delete(`expandLoan_${investment}`);
      next.delete(`error_${investment}`);
      
      // Open repay expansion
      next.set(`expandRepay_${investment}`, "1");
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "creditCardLoan" || action === "creditCardRepayment" || action === "personalLoanLoan" || action === "personalLoanRepayment") {
      const investment = btn.getAttribute("data-investment");
      const { path, params } = getRoute();
      const amount = String(params?.get(`amount_${investment}`) || "").trim();
      const amountNum = Number(amount.replace(/\D/g, ""));
      
      // Check if amount is 0 or empty
      if (!amount || amountNum === 0) {
        const next = new URLSearchParams(params);
        next.set(`error_${investment}`, "1");
        navigate(`${path}?${next.toString()}`);
        return;
      }
      
      // Show confirmation modal (reuse invest confirmation)
      const next = new URLSearchParams(params);
      const actionType = (action === "creditCardLoan" || action === "personalLoanLoan") ? "loan" : "repay";
      next.set("confirmInv", investment);
      next.set("confirmAction", actionType);
      next.set("confirmAmount", amount);
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "toggleDetails") {
      const type = btn.getAttribute("data-type");
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      
      if (type === "income") {
        const isOpen = String(params?.get("showIncomeDetails") || "") === "1";
        if (isOpen) {
          next.delete("showIncomeDetails");
        } else {
          next.set("showIncomeDetails", "1");
          next.delete("showExpenseDetails");
        }
      } else if (type === "expense") {
        const isOpen = String(params?.get("showExpenseDetails") || "") === "1";
        if (isOpen) {
          next.delete("showExpenseDetails");
        } else {
          next.set("showExpenseDetails", "1");
          next.delete("showIncomeDetails");
        }
      }
      
      navigate(`${path}${next.toString() ? `?${next.toString()}` : ""}`);
      return;
    }

    if (action === "openSellModal") {
      const investmentIndex = btn.getAttribute("data-investment");
      const investmentName = btn.getAttribute("data-name") || "";
      const investmentValuation = btn.getAttribute("data-valuation") || "";
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.set("sell", investmentIndex);
      if (investmentName) next.set("name", investmentName);
      if (investmentValuation) next.set("valuation", investmentValuation);
      next.delete("sellConfirm");
      next.delete("sellSuccess");
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "closeSellModal") {
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("sell");
      next.delete("sellConfirm");
      next.delete("sellSuccess");
      navigate(`${path}${next.toString() ? `?${next.toString()}` : ""}`);
      return;
    }

    if (action === "openAssetDetails") {
      const assetId = btn.getAttribute("data-asset-id") || "";
      if (!assetId) return;
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.set("asset", assetId);
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "closeAssetDetails") {
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("asset");
      navigate(`${path}${next.toString() ? `?${next.toString()}` : ""}`);
      return;
    }

    if (action === "openSellConfirm") {
      const investmentIndex = btn.getAttribute("data-investment");
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      // Preserve existing name and valuation from params
      next.set("sell", investmentIndex);
      next.set("sellConfirm", "1");
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "confirmSell") {
      const investmentIndex = btn.getAttribute("data-investment");
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("sell");
      next.delete("sellConfirm");
      next.set("sellSuccess", "1");
      navigate(`${path}?${next.toString()}`);
      
      // Auto-close success message after 2 seconds
      window.setTimeout(() => {
        const current = getRoute();
        const now = new URLSearchParams(current.params);
        if (String(now.get("sellSuccess") || "") !== "1") return;
        now.delete("sellSuccess");
        navigate(`${current.path}${now.toString() ? `?${now.toString()}` : ""}`);
      }, 2000);
      return;
    }

    if (action === "openQuickBuy") {
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.set("qb", "1");
      next.delete("qbc");
      next.delete("qberr");
      next.delete("qbs");
      navigate(`${path}${next.toString() ? `?${next.toString()}` : ""}`);
      return;
    }

    if (action === "closeQuickBuy") {
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("qb");
      next.delete("qbc");
      next.delete("code");
      next.delete("qberr");
      next.delete("qbs");
      navigate(`${path}${next.toString() ? `?${next.toString()}` : ""}`);
      return;
    }

    if (action === "quickBuyConfirmYes") {
      const { path, params } = getRoute();
      const code = String(params.get("code") || "");
      const next = new URLSearchParams(params);
      next.delete("qb");
      next.delete("qbc");
      next.delete("qberr");
      next.set("qbs", "1");
      navigate(`${path}${next.toString() ? `?${next.toString()}` : ""}`);

      window.setTimeout(() => {
        const current = getRoute();
        const now = new URLSearchParams(current.params);
        if (String(now.get("qbs") || "") !== "1") return;
        now.delete("qbs");
        now.delete("code");
        now.delete("qberr");
        now.delete("qb");
        now.delete("qbc");
        navigate(`${current.path}${now.toString() ? `?${now.toString()}` : ""}`);
      }, 1600);
      return;
    }

    if (action === "go") {
      const path = btn.getAttribute("data-path");
      if (path) navigate(path);
      return;
    }

    if (action === "toggleLang") {
      const next = getLang() === "en" ? "zh" : "en";
      localStorage.setItem("stage2_lang", next);
      render();
      return;
    }


    if (action === "logout") {
      const wasPlayer = getSessionRole() === "player";
      if (wasPlayer) return;
      setState(logout(state));
      navigate(wasPlayer ? "/player/login" : "/login");
      return;
    }

    if (action === "demoPlayer") {
      const games = Array.isArray(state.platform?.games) ? state.platform.games : [];
      const first = games.flatMap((g) => (Array.isArray(g.players) ? g.players : [])).find((p) => String(p?.phone || "").trim());
      if (!first) return;
      const phone = String(first.phone || "").trim();
      const playerId = String(first.id || "");
      const name = String(first.name || "Player");
      setState(loginPlayer(state, { phone, playerId, name }));
      navigate(`/player/home?phone=${encodeURIComponent(phone)}`);
      return;
    }

    if (action === "openPlayerMgmt") {
      const phone = btn.getAttribute("data-phone") || "";
      if (!phone) return;
      navigate(`/admin/player-management?phone=${encodeURIComponent(phone)}`);
      return;
    }

    if (action === "closePlayerMgmt") {
      navigate(`/admin/player-management`);
      return;
    }

    if (action === "switchRole") {
      const role = getSessionRole();
      const nextRole = role === "core" ? "normal" : "core";
      setState(switchSessionRole(state, nextRole));
      return;
    }

    if (action === "openItem") {
      const id = btn.getAttribute("data-id");
      if (id) navigate(`/items?id=${encodeURIComponent(id)}`);
      return;
    }

    if (action === "openPlayer") {
      const phone = btn.getAttribute("data-phone") || "";
      if (!phone) return;
      navigate(`/players?phone=${encodeURIComponent(phone)}`);
      return;
    }

    if (action === "closePlayerPanel") {
      navigate("/players");
      return;
    }

    if (action === "openNew") {
      navigate("/items?new=1");
      return;
    }

    if (action === "closePanel") {
      navigate("/items");
      return;
    }

    if (action === "deleteItem") {
      const id = btn.getAttribute("data-id");
      if (!id) return;
      if (!confirm("Delete this item?")) return;
      setState(deleteItem(state, id));
      navigate("/items");
      return;
    }

    if (action === "resetDemo") {
      if (!confirm("Reset demo data?")) return;
      resetState();
      state = loadState();
      render();
      navigate("/");
      return;
    }

    if (action === "adminTab") {
      const tab = btn.getAttribute("data-tab");
      if (!tab) return;
      setState(setAdminTab(state, tab));
      return;
    }

    if (action === "adminStart") {
      setState(startAdminGame(state));
      return;
    }

    if (action === "adminEnd") {
      if (!confirm("End game?")) return;
      setState(endAdminGame(state));
      return;
    }

    if (action === "simulateJoin") {
      setState(simulatePlayerJoin(state));
      return;
    }

    if (action === "searchPlayers") {
      const input = btn;
      const query = String(input.value || "").trim();
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      if (query) {
        next.set("search", query);
      } else {
        next.delete("search");
      }
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "clearSearch") {
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("search");
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "openPlayerDetails") {
      const playerId = btn.getAttribute("data-player-id") || btn.closest("[data-player-id]")?.getAttribute("data-player-id") || "";
      if (!playerId) return;
      const gameId = btn.getAttribute("data-game-id") || btn.closest("[data-game-id]")?.getAttribute("data-game-id") || "";
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.set("player", playerId);
      if (gameId) {
        next.set("gamePlayer", gameId); // Store game ID to find player in that game's context
      }
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "closePlayerDetails") {
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("player");
      next.delete("gamePlayer");
      next.delete("edit");
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "togglePlayerEdit") {
      const playerId = btn.getAttribute("data-player-id") || "";
      if (!playerId) return;
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      const isEdit = String(next.get("edit") || "") === "1";
      if (isEdit) {
        next.delete("edit");
      } else {
        next.set("edit", "1");
      }
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "openGame") {
      const id = btn.getAttribute("data-id") || "";
      if (!id) return;
      navigate(`/admin/games?game=${encodeURIComponent(id)}`);
      return;
    }

    if (action === "closeGame") {
      navigate("/admin/games");
      return;
    }

    if (action === "openPlayer") {
      const id = btn.getAttribute("data-id") || "";
      if (!id) return;
      const { params } = getRoute();
      const gameId = params.get("game") || "";
      if (!gameId) return;
      navigate(`/admin/games?game=${encodeURIComponent(gameId)}&player=${encodeURIComponent(id)}`);
      return;
    }

    if (action === "openEventSetup") {
      const id = btn.getAttribute("data-id") || "";
      if (!id) return;
      navigate(`/admin/events?set=${encodeURIComponent(id)}`);
      return;
    }

    if (action === "eventSetupEdit") {
      const { params } = getRoute();
      const setId = params.get("set") || "";
      if (!setId) return;
      navigate(`/admin/events?set=${encodeURIComponent(setId)}&edit=1`);
      return;
    }

    if (action === "eventSetupCancel") {
      const { params } = getRoute();
      const setId = params.get("set") || "";
      if (!setId) {
        navigate("/admin/events");
        return;
      }
      navigate(`/admin/events?set=${encodeURIComponent(setId)}`);
      return;
    }

    if (action === "closeEventSetup") {
      navigate("/admin/events");
      return;
    }

    if (action === "openStockSetting") {
      const id = btn.getAttribute("data-id") || "";
      if (!id) return;
      navigate(`/admin/stocks?sym=${encodeURIComponent(id)}`);
      return;
    }

    if (action === "selectEventSet") {
      const pkgId = btn.getAttribute("data-pkg-id") || "";
      if (!pkgId) return;
      navigate(`/admin/packages?pkg=${encodeURIComponent(pkgId)}&select=event`);
      return;
    }

    if (action === "selectStockSet") {
      const pkgId = btn.getAttribute("data-pkg-id") || "";
      if (!pkgId) return;
      navigate(`/admin/packages?pkg=${encodeURIComponent(pkgId)}&select=stock`);
      return;
    }

    if (action === "closeSelectModal") {
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("select");
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "confirmSelect") {
      const pkgId = btn.getAttribute("data-pkg-id") || "";
      const selectType = btn.getAttribute("data-type") || "";
      const selectedId = btn.getAttribute("data-id") || "";
      if (!pkgId || !selectType || !selectedId) return;
      
      // Update package with selected event set or stock set
      const isEvent = selectType === "event";
      const currentPkg = state.admin?.packages?.find(p => p.id === pkgId);
      if (!currentPkg) return;
      
      if (isEvent) {
        setState(updatePackage(state, pkgId, { eventSetId: selectedId }));
      } else {
        // For stock sets, replace with single selection
        setState(updatePackage(state, pkgId, { stockSetIds: [selectedId] }));
      }
      
      // Close modal and refresh
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("select");
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "openPackagePopup") {
      const id = btn.getAttribute("data-id") || "";
      if (!id) return;

      const role = getSessionRole();
      const statusMap = state.admin?.packageStatus && typeof state.admin.packageStatus === "object" ? state.admin.packageStatus : {};
      const isLive = statusMap[id] === undefined ? true : Boolean(statusMap[id]);
      if (role !== "core" && !isLive) {
        alert("This package is disabled.");
        return;
      }

      navigate(`/admin/packages?pkg=${encodeURIComponent(id)}&band=25-40`);
      return;
    }

    if (action === "openPackage") {
      const id = btn.getAttribute("data-id") || "";
      if (!id) return;

      const role = getSessionRole();
      const statusMap = state.admin?.packageStatus && typeof state.admin.packageStatus === "object" ? state.admin.packageStatus : {};
      const isLive = statusMap[id] === undefined ? true : Boolean(statusMap[id]);
      if (role !== "core" && !isLive) {
        alert("This package is disabled.");
        return;
      }

      navigate(`/admin/packages?pkg=${encodeURIComponent(id)}&band=25-40`);
      return;
    }

    if (action === "togglePackageStatus") {
      const id = btn.getAttribute("data-id") || "";
      if (!id) return;
      const inModal = btn.getAttribute("data-in-modal") === "true";
      setState(togglePackageStatus(state, id));
      // If toggled from modal, refresh the modal view
      if (inModal) {
        const { params } = getRoute();
        const pkg = params.get("pkg") || "";
        if (pkg) {
          navigate(`/admin/packages?pkg=${encodeURIComponent(pkg)}`);
        }
      }
      return;
    }

    if (action === "closePackage") {
      navigate("/admin/packages");
      return;
    }

    if (action === "packageBand") {
      const band = btn.getAttribute("data-band") || "25-40";
      const { params } = getRoute();
      const pkg = params.get("pkg") || "";
      if (!pkg) return;
      navigate(`/admin/packages?pkg=${encodeURIComponent(pkg)}&band=${encodeURIComponent(band)}`);
      return;
    }

    if (action === "closeStockSetting") {
      navigate("/admin/stocks");
      return;
    }

    if (action === "stockSettingEdit") {
      const { params } = getRoute();
      const sym = params.get("sym") || "";
      const sage = params.get("sage") || "";
      if (!sym) return;
      navigate(`/admin/stocks?sym=${encodeURIComponent(sym)}${sage ? `&sage=${encodeURIComponent(sage)}` : ""}&edit=1`);
      return;
    }

    if (action === "stockSettingCancel") {
      const { params } = getRoute();
      const sym = params.get("sym") || "";
      const sage = params.get("sage") || "";
      if (!sym) return;
      navigate(`/admin/stocks?sym=${encodeURIComponent(sym)}${sage ? `&sage=${encodeURIComponent(sage)}` : ""}`);
      return;
    }

    if (action === "stockSeriesReset") {
      const sym = btn.getAttribute("data-sym") || "";
      const age = btn.getAttribute("data-age") || "";
      if (!sym || !age) return;
      const next = {
        ...state,
        admin: {
          ...state.admin,
          stockData: {
            ...(state.admin?.stockData || {}),
            [sym]: null,
          },
        },
      };
      if (next.admin.stockData[sym] === null) delete next.admin.stockData[sym];
      setState(next);
      const { params } = getRoute();
      const sage = params.get("sage") || age;
      navigate(`/admin/stocks?sym=${encodeURIComponent(sym)}&sage=${encodeURIComponent(sage)}&edit=1`);
      return;
    }

    if (action === "playerSettingsEdit") {
      navigate("/admin/player?edit=1");
      return;
    }

    if (action === "playerSettingsCancel") {
      navigate("/admin/player");
      return;
    }

    if (action === "setupPeekEvent") {
      navigate("/admin/setup?step=3&peek=event");
      return;
    }

    if (action === "setupPeekStock") {
      navigate("/admin/setup?step=3&peek=stock");
      return;
    }

    if (action === "packagePeekEvent") {
      const pkgId = btn.getAttribute("data-pkg-id") || "";
      if (!pkgId) return;
      navigate(`/admin/packages?pkg=${encodeURIComponent(pkgId)}&peek=event`);
      return;
    }

    if (action === "packagePeekStock") {
      const pkgId = btn.getAttribute("data-pkg-id") || "";
      if (!pkgId) return;
      navigate(`/admin/packages?pkg=${encodeURIComponent(pkgId)}&peek=stock`);
      return;
    }

    if (action === "closePackagePeek") {
      const { params } = getRoute();
      const pkg = params.get("pkg") || "";
      if (!pkg) {
        navigate("/admin/packages");
        return;
      }
      navigate(`/admin/packages?pkg=${encodeURIComponent(pkg)}`);
      return;
    }

    if (action === "closeSetupPeek") {
      navigate("/admin/setup?step=3");
      return;
    }

    if (action === "closeSetupConfirm") {
      navigate("/admin/setup?step=3");
      return;
    }

    if (action === "closePlayer") {
      const { params } = getRoute();
      const gameId = params.get("game") || "";
      if (!gameId) {
        navigate("/admin/games");
        return;
      }
      navigate(`/admin/games?game=${encodeURIComponent(gameId)}`);
      return;
    }

    if (action === "playerTab") {
      const tab = btn.getAttribute("data-tab") || "actions";
      const { params } = getRoute();
      const gameId = params.get("game") || "";
      const playerId = params.get("player") || "";
      const age = params.get("age") || "";
      if (!gameId || !playerId) return;
      navigate(
        `/admin/games?game=${encodeURIComponent(gameId)}&player=${encodeURIComponent(playerId)}&ptab=${encodeURIComponent(tab)}${age ? `&age=${encodeURIComponent(age)}` : ""}`,
      );
      return;
    }

    if (action === "playerAgeTab") {
      const age = btn.getAttribute("data-age") || "35";
      const { params } = getRoute();
      const gameId = params.get("game") || "";
      const playerId = params.get("player") || "";
      if (!gameId || !playerId) return;
      navigate(
        `/admin/games?game=${encodeURIComponent(gameId)}&player=${encodeURIComponent(playerId)}&ptab=actions&age=${encodeURIComponent(String(age))}`,
      );
      return;
    }

    if (action === "selectAgeSet") {
      const ageSet = btn.getAttribute("data-age-set") || "";
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.set("ageSet", ageSet);
      next.delete("ageGroup"); // Reset to first group
      next.delete("eage"); // Reset age selection
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "selectAgeGroup") {
      const group = btn.getAttribute("data-group") || "0";
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.set("ageGroup", group);
      next.delete("eage"); // Reset age selection
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "addEvent") {
      const setId = btn.getAttribute("data-set-id") || "";
      const age = btn.getAttribute("data-age") || "";
      if (!setId || !age) return;
      
      // Generate a new event key
      const eventKey = `age_${age}_idx_new_${Date.now()}`;
      
      // Create initial event entry in state
      const eventData = state.admin?.eventData || {};
      const setData = eventData[setId] || {};
      const ageN = Number(age);
      const idx = Object.keys(setData).filter(k => k.startsWith(`age_${age}_`)).length + 1;
      
      const newEvent = {
        id: `${setId}_${eventKey}`,
        key: eventKey,
        age: ageN,
        title: "New Event",
        description: `Age ${age}`,
        type: "",
        expenseRecurring: false,
        logic: {
          isProperty: false,
          isLifestyle: false,
          isIncome: false,
          isExpense: false,
          isBusiness: false,
        },
        metrics: {
          activeIncome: 0,
          passiveIncome: 0,
          cashFlow: 0,
          expense: 0,
          downpayment: 0,
          assetValue: 0,
          liability: 0,
          roi: 0,
          happiness: 0,
        },
        notes: "",
      };
      
      setState({
        ...state,
        admin: {
          ...state.admin,
          eventData: {
            ...eventData,
            [setId]: {
              ...setData,
              [eventKey]: newEvent,
            },
          },
        },
      });
      
      // Navigate to edit the new event
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.set("ev", eventKey);
      next.set("edit", "1");
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "deleteEvent") {
      const setId = btn.getAttribute("data-set-id") || "";
      const eventKey = btn.getAttribute("data-ev") || "";
      if (!setId || !eventKey) return;
      
      // Remove event from state
      const eventData = state.admin?.eventData || {};
      const setData = eventData[setId] || {};
      const newSetData = { ...setData };
      delete newSetData[eventKey];
      
      setState({
        ...state,
        admin: {
          ...state.admin,
          eventData: {
            ...eventData,
            [setId]: newSetData,
          },
        },
      });
      
      // Refresh the page - preserve current view
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("ev");
      next.delete("edit");
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (action === "eventAgeTab") {
      const age = btn.getAttribute("data-age") || "";
      const { path, params } = getRoute();
      const confirm = params.get("confirm");
      const edit = params.get("edit");
      const set = params.get("set");
      const step = params.get("step") || "3";
      const peek = params.get("peek") || "event";
      if (!age) return;

      if (path === "/admin/events") {
        if (!set) return;
        const next = new URLSearchParams(params);
        next.set("eage", age);
        // Preserve ageSet and ageGroup if they exist
        if (params.get("ageSet")) next.set("ageSet", params.get("ageSet"));
        if (params.get("ageGroup")) next.set("ageGroup", params.get("ageGroup"));
        if (edit === "1") next.set("edit", "1");
        navigate(`${path}?${next.toString()}`);
        return;
      }

      if (path === "/admin/setup") {
        navigate(
          `/admin/setup?step=${encodeURIComponent(step)}&peek=${encodeURIComponent(peek)}&eage=${encodeURIComponent(age)}${confirm === "1" ? "&confirm=1" : ""}`,
        );
        return;
      }
    }

    if (action === "packageEventAgeTab") {
      const age = btn.getAttribute("data-age") || "";
      const pkgId = btn.getAttribute("data-pkg-id") || "";
      if (!age || !pkgId) return;
      navigate(`/admin/packages?pkg=${encodeURIComponent(pkgId)}&peek=event&eage=${encodeURIComponent(age)}`);
      return;
    }

    if (action === "stockPeriodTab") {
      const start = parseInt(btn.getAttribute("data-start") || "0", 10);
      const { path, params } = getRoute();
      const sym = params.get("sym");
      const edit = params.get("edit");
      if (path === "/admin/stocks" && sym) {
        const ages = [25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39];
        const targetAge = ages[start] || ages[0];
        navigate(`/admin/stocks?sym=${encodeURIComponent(sym)}&sage=${encodeURIComponent(targetAge)}${edit === "1" ? "&edit=1" : ""}`);
        return;
      }
    }

    if (action === "stockAgeTab") {
      const age = btn.getAttribute("data-age") || "";
      const { path, params } = getRoute();
      const sym = params.get("sym");
      const set = params.get("set");
      const confirm = params.get("confirm");
      const step = params.get("step") || "3";
      const peek = params.get("peek") || "stock";
      const edit = params.get("edit");
      if (!age) return;

      if (path === "/admin/stocks") {
        if (!sym) return;
        navigate(`/admin/stocks?sym=${encodeURIComponent(sym)}&sage=${encodeURIComponent(age)}${edit === "1" ? "&edit=1" : ""}`);
        return;
      }

      if (path === "/admin/setup") {
        navigate(
          `/admin/setup?step=${encodeURIComponent(step)}&peek=${encodeURIComponent(peek)}&sage=${encodeURIComponent(age)}${confirm === "1" ? "&confirm=1" : ""}`,
        );
        return;
      }
    }

    if (action === "packageStockAgeTab") {
      const age = btn.getAttribute("data-age") || "";
      const pkgId = btn.getAttribute("data-pkg-id") || "";
      if (!age || !pkgId) return;
      navigate(`/admin/packages?pkg=${encodeURIComponent(pkgId)}&peek=stock&sage=${encodeURIComponent(age)}`);
      return;
    }

    if (action === "openEventDetail") {
      const { path, params } = getRoute();
      if (path !== "/admin/events") return;
      const set = btn.getAttribute("data-set") || params.get("set") || "";
      const ev = btn.getAttribute("data-ev") || "";
      const eage = params.get("eage") || "";
      const edit = params.get("edit");
      if (!set || !ev) return;
      navigate(`/admin/events?set=${encodeURIComponent(set)}${eage ? `&eage=${encodeURIComponent(eage)}` : ""}&ev=${encodeURIComponent(ev)}${edit === "1" ? "&edit=1" : ""}`);
      return;
    }

    if (action === "closeEventDetail") {
      const { path, params } = getRoute();
      if (path !== "/admin/events") return;
      const set = params.get("set") || "";
      const eage = params.get("eage") || "";
      const edit = params.get("edit");
      if (!set) return;
      navigate(`/admin/events?set=${encodeURIComponent(set)}${eage ? `&eage=${encodeURIComponent(eage)}` : ""}${edit === "1" ? "&edit=1" : ""}`);
      return;
    }

    if (action === "eventDetailEdit") {
      const { path, params } = getRoute();
      if (path !== "/admin/events") return;
      const set = params.get("set") || "";
      const ev = params.get("ev") || "";
      const eage = params.get("eage") || "";
      if (!set || !ev) return;
      navigate(`/admin/events?set=${encodeURIComponent(set)}${eage ? `&eage=${encodeURIComponent(eage)}` : ""}&ev=${encodeURIComponent(ev)}&edit=1`);
      return;
    }

    if (action === "eventDetailCancel") {
      const { path, params } = getRoute();
      if (path !== "/admin/events") return;
      const set = params.get("set") || "";
      const ev = params.get("ev") || "";
      const eage = params.get("eage") || "";
      if (!set || !ev) return;
      navigate(`/admin/events?set=${encodeURIComponent(set)}${eage ? `&eage=${encodeURIComponent(eage)}` : ""}&ev=${encodeURIComponent(ev)}`);
      return;
    }

    if (action === "deleteEventFromModal") {
      const setId = btn.getAttribute("data-set-id") || "";
      const eventKey = btn.getAttribute("data-ev") || "";
      if (!setId || !eventKey) return;
      
      // Remove event from state
      const eventData = state.admin?.eventData || {};
      const setData = eventData[setId] || {};
      delete setData[eventKey];
      
      setState({
        ...state,
        admin: {
          ...state.admin,
          eventData: {
            ...eventData,
            [setId]: setData,
          },
        },
      });
      
      // Close the modal and refresh
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("ev");
      next.delete("edit");
      navigate(`${path}?${next.toString()}`);
      return;
    }
  });

  root.addEventListener("input", (e) => {
    const input = e.target;
    if (!input.hasAttribute("data-action")) return;
    const action = input.getAttribute("data-action");
    
    if (action === "updateInvestAmount") {
      const investment = input.getAttribute("data-investment");
      // Only allow numbers - update input value directly without navigation
      const value = input.value.replace(/\D/g, "");
      input.value = value;
      
      // Use debouncing to update URL only after user stops typing
      clearTimeout(input._investAmountTimeout);
      input._investAmountTimeout = window.setTimeout(() => {
        const { path, params } = getRoute();
        const next = new URLSearchParams(params);
        if (value) {
          next.set(`amount_${investment}`, value);
          next.delete(`error_${investment}`);
        } else {
          next.delete(`amount_${investment}`);
        }
        navigate(`${path}?${next.toString()}`);
      }, 300); // Wait 300ms after user stops typing
      return;
    }

    if (action === "searchPlayers") {
      const query = String(input.value || "").trim();
      // Use debouncing to update URL only after user stops typing
      clearTimeout(input._searchTimeout);
      input._searchTimeout = window.setTimeout(() => {
        const { path, params } = getRoute();
        const next = new URLSearchParams(params);
        if (query) {
          next.set("search", query);
        } else {
          next.delete("search");
        }
        navigate(`${path}?${next.toString()}`);
      }, 300); // Wait 300ms after user stops typing
      return;
    }

    if (action === "clearSearch") {
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("search");
      navigate(`${path}?${next.toString()}`);
      return;
    }
  });

  // Handle blur event to save metric values for events
  root.addEventListener("blur", (e) => {
    const input = e.target;
    if (input.hasAttribute("data-metric-key")) {
      const metricKey = input.getAttribute("data-metric-key");
      const eventKey = input.getAttribute("data-event-key");
      const { path, params } = getRoute();
      const setId = params.get("set");
      
      if (metricKey && eventKey && setId && path === "/admin/events") {
        const value = Number(input.value) || 0;
        const eventData = state.admin?.eventData || {};
        const setData = eventData[setId] || {};
        const eventDataItem = setData[eventKey] || {
          id: `${setId}_${eventKey}`,
          key: eventKey,
          age: Number(params.get("eage") || 25),
          title: "New Event",
          description: `Age ${params.get("eage") || 25}`,
          type: "",
          expenseRecurring: false,
          logic: {},
          metrics: {},
          notes: "",
        };
        
        setState({
          ...state,
          admin: {
            ...state.admin,
            eventData: {
              ...eventData,
              [setId]: {
                ...setData,
                [eventKey]: {
                  ...eventDataItem,
                  metrics: {
                    ...eventDataItem.metrics,
                    [metricKey]: value,
                  },
                },
              },
            },
          },
        });
      }
      return;
    }
    
    if (!input.hasAttribute("data-action")) return;
    const action = input.getAttribute("data-action");
    
    if (action === "updateInvestAmount") {
      // Clear any pending timeout and save immediately
      if (input._investAmountTimeout) {
        clearTimeout(input._investAmountTimeout);
        input._investAmountTimeout = null;
      }
      
      const investment = input.getAttribute("data-investment");
      const value = input.value.replace(/\D/g, "");
      input.value = value;
      
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      if (value) {
        next.set(`amount_${investment}`, value);
        next.delete(`error_${investment}`);
      } else {
        next.delete(`amount_${investment}`);
      }
      navigate(`${path}?${next.toString()}`);
      return;
    }
  }, true);

  root.addEventListener("change", (e) => {
    const el = e.target;
    if (!(el instanceof HTMLElement)) return;

    if (el.matches("select[data-action='updateEventType']")) {
      const setId = el.getAttribute("data-set-id") || "";
      const eventKey = el.getAttribute("data-ev") || "";
      const newType = String(el.value || "");
      if (!setId || !eventKey) return;
      
      // Update event type in state
      const eventData = state.admin?.eventData || {};
      const setData = eventData[setId] || {};
      const eventItem = setData[eventKey];
      
      if (eventItem) {
        setState({
          ...state,
          admin: {
            ...state.admin,
            eventData: {
              ...eventData,
              [setId]: {
                ...setData,
                [eventKey]: {
                  ...eventItem,
                  type: newType,
                },
              },
            },
          },
        });
      }
      return;
    }

    if (!el.matches("select[data-action='playerAge']")) return;
    const age = String(el.value || "35");
    const { params } = getRoute();
    const gameId = params.get("game") || "";
    const playerId = params.get("player") || "";
    if (!gameId || !playerId) return;
    navigate(
      `/admin/games?game=${encodeURIComponent(gameId)}&player=${encodeURIComponent(playerId)}&ptab=actions&age=${encodeURIComponent(age)}`,
    );
    return;
  });

  root.addEventListener("submit", (e) => {
    const form = e.target;

    if (form.matches("[data-form='quickBuy']")) {
      e.preventDefault();
      const fd = new FormData(form);
      const raw = String(fd.get("code") || "");
      const code = raw.replace(/\D/g, "").slice(0, 3);
      if (code.length !== 3) {
        const { path, params } = getRoute();
        const next = new URLSearchParams(params);
        next.set("qb", "1");
        next.set("qberr", "1");
        next.delete("qbc");
        next.delete("qbs");
        navigate(`${path}?${next.toString()}`);
        return;
      }
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.set("code", code);
      next.set("qbc", "1");
      next.delete("qb");
      next.delete("qberr");
      next.delete("qbs");
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (form.matches("[data-form='playerLoginPhone']")) {
      e.preventDefault();
      const fd = new FormData(form);
      const phone = String(fd.get("phone") || "").trim();
      if (!phone) {
        alert("Please enter a phone number.");
        return;
      }
      navigate(`/player/login?step=otp&phone=${encodeURIComponent(phone)}`);
      return;
    }

    if (form.matches("[data-form='playerLoginOTP']")) {
      e.preventDefault();
      const fd = new FormData(form);
      const phone = String(fd.get("phone") || "").trim();
      const otp = String(fd.get("otp") || "").trim();
      if (!phone || !otp) {
        alert("Please enter phone number and OTP.");
        return;
      }
      // Demo OTP validation - accept 123456 or any 6-digit code
      if (otp.length !== 6 || !/^\d+$/.test(otp)) {
        alert("Please enter a valid 6-digit OTP code.");
        return;
      }
      navigate(`/player/login?step=room&phone=${encodeURIComponent(phone)}&otp=${encodeURIComponent(otp)}`);
      return;
    }

    if (form.matches("[data-form='playerLoginRoom']")) {
      e.preventDefault();
      const fd = new FormData(form);
      const phone = String(fd.get("phone") || "").trim();
      const otp = String(fd.get("otp") || "").trim();
      const roomCode = String(fd.get("roomCode") || "").trim().toUpperCase();
      if (!phone || !otp || !roomCode) {
        alert("Please enter all required information.");
        return;
      }
      if (roomCode.length !== 6) {
        alert("Room code must be 6 characters.");
        return;
      }
      // Find player and validate room code
      const games = Array.isArray(state.platform?.games) ? state.platform.games : [];
      const found = games
        .flatMap((g) => (Array.isArray(g.players) ? g.players : []))
        .find((p) => String(p.phone || "").trim() === phone);
      if (!found) {
        alert("Phone number not found in demo data.");
        return;
      }
      // Check if room code matches any game code
      const game = games.find((g) => String(g.code || "").toUpperCase() === roomCode);
      if (!game) {
        alert("Room code not found. Please check and try again.");
        return;
      }
      // Login player and navigate to home
      setState(loginPlayer(state, { phone, playerId: String(found.id || ""), name: String(found.name || "Player") }));
      navigate(`/player/home?phone=${encodeURIComponent(phone)}`);
      return;
    }

    if (form.matches("[data-form='login']")) {
      e.preventDefault();
      const fd = new FormData(form);
      const role = String(fd.get("role") || "normal") === "core" ? "core" : "normal";
      const adminId = String(fd.get("adminId") || "");

      if (role === "core") {
        const email = String(fd.get("email") || "coreadmin@demo.com");
        setState(login(state, { email, role: "core" }));
        navigate("/core");
        return;
      }

      const selected = state.platform.normalAdmins.find((a) => a.id === adminId) || state.platform.normalAdmins[0];
      const email = selected?.email || String(fd.get("email") || "admin@demo.com");
      setState(login(state, { email, role: "normal", adminId: selected?.id || null }));
      navigate("/admin");
      return;
    }

    if (form.matches("[data-form='item']")) {
      e.preventDefault();
      const fd = new FormData(form);
      const mode = form.getAttribute("data-mode");
      const id = form.getAttribute("data-id");

      const payload = {
        title: String(fd.get("title") || ""),
        status: String(fd.get("status") || "Draft"),
        summary: String(fd.get("summary") || ""),
      };

      if (mode === "create") {
        setState(createItem(state, payload));
        navigate("/items");
        return;
      }

      if (mode === "edit" && id) {
        setState(updateItem(state, id, payload));
        navigate(`/items?id=${encodeURIComponent(id)}`);
        return;
      }
    }

    if (form.matches("[data-form='adminSetupConfirmStart']")) {
      e.preventDefault();
      const cfg = state.admin.game.config || {};
      const role = getSessionRole();
      const adminId = state.session.user?.adminId;
      const requiredCredits = Math.max(0, Number(cfg.maxPlayers || 0));

      if (role === "normal") {
        const res = deductCreditsForRoom(state, adminId, requiredCredits);
        if (!res.ok) {
          navigate("/credits");
          return;
        }
        state = res.state;
      }

      let next = readyAdminGame(state);
      const startedBy =
        role === "core"
          ? { role: "core", adminId: null, adminName: "Core Admin" }
          : {
              role: "normal",
              adminId: state.session.user?.adminId || null,
              adminName: getNormalAdmin()?.name || "Normal Admin",
            };
      next = recordGameCreate(next, {
        code: next.admin.game.code,
        name: next.admin.game.name,
        maxPlayers: Number(cfg.maxPlayers || 0),
        startedBy,
        config: {
          eventSetId: String(cfg.eventSetId || ""),
          stockSetId: String(cfg.stockSetId || ""),
          packageId: String(cfg.packageId || ""),
        },
        players: Array.isArray(next.admin.players) ? next.admin.players : [],
      });
      setState(next);
      navigate("/admin/live");
      return;
    }

    if (form.matches("[data-form='adminSetupStep1']")) {
      e.preventDefault();
      const fd = new FormData(form);
      const role = getSessionRole();
      const g = state.admin.game;
      const cfg = g.config || {};
      const eventSets = Array.isArray(g.options?.eventSets) ? g.options.eventSets : [];
      const stockSets = Array.isArray(g.options?.stockSets) ? g.options.stockSets : [];
      const packages = Array.from({ length: 20 }).map((_, i) => {
        const idx = i + 1;
        const eventSetId = eventSets[idx % Math.max(1, eventSets.length)]?.id || (eventSets[0]?.id || "evt_default");
        const stockSetId = stockSets[idx % Math.max(1, stockSets.length)]?.id || (stockSets[0]?.id || "stk_default");
        return { id: `pkg_${idx}`, name: `Package ${idx}`, eventSetId, stockSetId };
      });

      const packageId = String(fd.get("packageId") || "");
      if (role === "normal" && !packageId) {
        alert("Normal Admin must select a package.");
        return;
      }

      let patch = {};
      if (packageId) {
        const selected = packages.find((p) => p.id === packageId) || null;
        patch = {
          packageId,
          eventSetId: selected?.eventSetId || cfg.eventSetId,
          stockSetId: selected?.stockSetId || cfg.stockSetId,
        };
      } else {
        patch = {
          packageId: "",
          eventSetId: String(fd.get("eventSetId") || cfg.eventSetId || ""),
          stockSetId: String(fd.get("stockSetId") || cfg.stockSetId || ""),
        };
      }

      setState(setAdminGameConfig(state, patch));
      navigate("/admin/setup?step=2");
      return;
    }

    if (form.matches("[data-form='adminSetupStep2']")) {
      e.preventDefault();
      const fd = new FormData(form);
      const maxPlayers = Number(fd.get("maxPlayers") || 0);
      setState(setAdminGameConfig(state, { maxPlayers }));
      navigate("/admin/setup?step=3");
      return;
    }

    if (form.matches("[data-form='updatePackage']")) {
      e.preventDefault();
      const pkgId = form.getAttribute("data-pkg-id") || "";
      if (!pkgId) return;
      const fd = new FormData(form);
      const eventSetId = String(fd.get("eventSetId") || "");
      const stockSetIds = fd.getAll("stockSetIds").slice(0, 4); // Limit to 4
      setState(updatePackage(state, pkgId, { eventSetId, stockSetIds }));
      navigate("/admin/packages");
      return;
    }

    if (form.matches("[data-form='updatePlayer']")) {
      e.preventDefault();
      const playerId = form.getAttribute("data-player-id") || "";
      if (!playerId) return;
      const fd = new FormData(form);
      const name = String(fd.get("name") || "");
      const cash = Number(fd.get("cash") || 0);
      const assetsValue = Number(fd.get("assetsValue") || 0);
      const totalValue = Number(fd.get("totalValue") || 0);
      setState(updatePlayer(state, playerId, { name, cash, assetsValue, totalValue }));
      const { path, params } = getRoute();
      const next = new URLSearchParams(params);
      next.delete("edit");
      navigate(`${path}?${next.toString()}`);
      return;
    }

    if (form.matches("[data-form='adminSetupConfirm']")) {
      e.preventDefault();
      const cfg = state.admin.game.config || {};
      const role = getSessionRole();
      const adminId = state.session.user?.adminId;
      const requiredCredits = Math.max(0, Number(cfg.maxPlayers || 0));

      if (role === "normal") {
        navigate("/admin/setup?step=3&confirm=1");
        return;
      }

      let next = readyAdminGame(state);
      const startedBy =
        role === "core"
          ? { role: "core", adminId: null, adminName: "Core Admin" }
          : {
              role: "normal",
              adminId: state.session.user?.adminId || null,
              adminName: getNormalAdmin()?.name || "Normal Admin",
            };
      next = recordGameCreate(next, {
        code: next.admin.game.code,
        name: next.admin.game.name,
        maxPlayers: Number(cfg.maxPlayers || 0),
        startedBy,
        config: {
          eventSetId: String(cfg.eventSetId || ""),
          stockSetId: String(cfg.stockSetId || ""),
          packageId: String(cfg.packageId || ""),
        },
        players: Array.isArray(next.admin.players) ? next.admin.players : [],
      });
      setState(next);
      navigate("/admin/live");
      return;
    }

    if (form.matches("[data-form='coreCreateAdmin']")) {
      e.preventDefault();
      const fd = new FormData(form);
      const payload = {
        name: String(fd.get("name") || ""),
        email: String(fd.get("email") || ""),
        credits: Number(fd.get("credits") || 0),
      };
      setState(createNormalAdmin(state, payload));
      return;
    }

    if (form.matches("[data-form='coreTopup']")) {
      e.preventDefault();
      const fd = new FormData(form);
      const adminId = String(fd.get("adminId") || "");
      const amount = Number(fd.get("amount") || 0);
      setState(addCreditsToNormalAdmin(state, adminId, amount));
      return;
    }

    if (form.matches("[data-form='playerSettings']")) {
      e.preventDefault();
      const fd = new FormData(form);
      const nextCfg = {
        ...state.admin.game.config,
        fixedDepositRate: Number(fd.get("fixedDepositRate") || 0),
        fundRate: Number(fd.get("fundRate") || 0),
        bondRate: Number(fd.get("bondRate") || 0),
        creditCardLoanApr: Number(fd.get("creditCardLoanApr") || 0),
        personalLoanApr: Number(fd.get("personalLoanApr") || 0),
      };
      setState({
        ...state,
        admin: {
          ...state.admin,
          game: {
            ...state.admin.game,
            config: nextCfg,
          },
        },
      });
      navigate("/admin/player");
      return;
    }

    if (form.matches("[data-form='eventSetRename']")) {
      e.preventDefault();
      const fd = new FormData(form);
      const setId = String(form.getAttribute("data-set-id") || "");
      const label = String(fd.get("label") || "").trim();
      if (!setId) return;
      const current = Array.isArray(state.admin.game.options?.eventSets) ? state.admin.game.options.eventSets : [];
      const nextSets = current.map((s) => (s.id === setId ? { ...s, label } : s));
      setState({
        ...state,
        admin: {
          ...state.admin,
          game: {
            ...state.admin.game,
            options: {
              ...state.admin.game.options,
              eventSets: nextSets,
            },
          },
        },
      });
      navigate(`/admin/events?set=${encodeURIComponent(setId)}`);
      return;
    }

    if (form.matches("[data-form='eventDetailSave']")) {
      e.preventDefault();
      const fd = new FormData(form);
      const setId = String(form.getAttribute("data-set-id") || "");
      const ev = String(form.getAttribute("data-ev") || "");
      if (!setId || !ev) return;

      const toNum = (v) => {
        const n = Number(v);
        return Number.isFinite(n) ? n : 0;
      };

      const next = {
        ...state,
        admin: {
          ...state.admin,
          eventData: {
            ...(state.admin?.eventData || {}),
            [setId]: {
              ...((state.admin?.eventData || {})[setId] || {}),
              [ev]: {
                ...(((state.admin?.eventData || {})[setId] || {})[ev] || {}),
                id: `${setId}_${ev}`,
                key: ev,
                age: Number(fd.get("age") || activeAge),
                title: String(fd.get("title") || ""),
                description: String(fd.get("description") || ""),
                type: String(fd.get("type") || ""),
                expenseRecurring: fd.get("expenseRecurring") === "on",
                logic: {
                  isProperty: fd.get("isProperty") === "on",
                  isLifestyle: fd.get("isLifestyle") === "on",
                  isIncome: fd.get("isIncome") === "on",
                  isExpense: fd.get("isExpense") === "on",
                  isBusiness: fd.get("isBusiness") === "on",
                },
                metrics: {
                  activeIncome: toNum(fd.get("activeIncome")),
                  passiveIncome: toNum(fd.get("passiveIncome")),
                  cashFlow: toNum(fd.get("cashFlow")),
                  expense: toNum(fd.get("expense")),
                  downpayment: toNum(fd.get("downpayment")),
                  assetValue: toNum(fd.get("assetValue")),
                  liability: toNum(fd.get("liability")),
                  roi: toNum(fd.get("roi")),
                  happiness: toNum(fd.get("happiness")),
                },
                notes: String(fd.get("notes") || ""),
              },
            },
          },
        },
      };

      setState(next);

      const { params } = getRoute();
      const eage = params.get("eage") || "";
      // Exit edit mode after saving
      navigate(`/admin/events?set=${encodeURIComponent(setId)}${eage ? `&eage=${encodeURIComponent(eage)}` : ""}&ev=${encodeURIComponent(ev)}`);
      return;
    }

    if (form.matches("[data-form='stockMetaSave']")) {
      e.preventDefault();
      const fd = new FormData(form);
      const symKey = String(form.getAttribute("data-sym") || "");
      if (!symKey) return;
      const symbol = String(fd.get("symbol") || "").trim();
      const name = String(fd.get("name") || "").trim();
      const currency = String(fd.get("currency") || "").trim();

      const existing = (state.admin?.stocks || {})[symKey] || {};
      const next = {
        ...state,
        admin: {
          ...state.admin,
          stocks: {
            ...(state.admin?.stocks || {}),
            [symKey]: {
              ...existing,
              symbol: symbol || existing.symbol || symKey,
              name: name || existing.name || "",
              currency: currency || existing.currency || "",
            },
          },
        },
      };

      setState(next);

      const { params } = getRoute();
      const sage = params.get("sage") || "";
      navigate(`/admin/stocks?sym=${encodeURIComponent(symKey)}${sage ? `&sage=${encodeURIComponent(sage)}` : ""}&edit=1`);
      return;
    }

    if (form.matches("[data-form='stockSeriesSave']")) {
      e.preventDefault();
      const fd = new FormData(form);
      const sym = String(form.getAttribute("data-sym") || "");
      const age = String(form.getAttribute("data-age") || "");
      if (!sym || !age) return;
      let nums = [];
      const pointsText = String(fd.get("points") || "").trim();
      if (pointsText) {
        // Parse comma-separated values from textarea
        nums = pointsText
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean)
          .map((x) => Number(x))
          .filter((n) => Number.isFinite(n));
      } else {
        // Fallback to individual inputs if they exist
        const hasPointInputs = form.querySelector("input[name='p0']");
        if (hasPointInputs) {
          nums = Array.from({ length: 24 }).map((_, i) => {
            const v = fd.get(`p${i}`);
            const n = Number(String(v || "").trim());
            return Number.isFinite(n) ? n : NaN;
          });
        } else {
          const raw = String(fd.get("series") || "");
          nums = raw
            .split(/[^0-9eE+\-\.]+/)
            .map((x) => x.trim())
            .filter(Boolean)
            .map((x) => Number(x))
            .filter((n) => Number.isFinite(n));
        }
      }

      const invalid = nums.some((n) => !Number.isFinite(n));
      if (nums.length !== 24 || invalid) {
        alert("Series must have exactly 24 valid numbers for this period.");
        return;
      }

      const { params } = getRoute();
      const sage = params.get("sage") || age;
      const startingAge = Math.max(0, Number(state.admin.game.config?.startingAge || 25));
      const ageIndex = Math.max(0, Number(sage) - startingAge);
      const sliceStart = ageIndex * 24;
      const sliceEnd = sliceStart + 24;

      const existing = state.admin?.stockData?.[sym];
      let base360 = null;
      if (Array.isArray(existing) && existing.length === 360) {
        base360 = existing.slice();
      } else {
        base360 = generateSeries(`${sym}|total360`, 360, 100);
      }

      base360.splice(sliceStart, sliceEnd - sliceStart, ...nums);

      const next = {
        ...state,
        admin: {
          ...state.admin,
          stockData: {
            ...(state.admin?.stockData || {}),
            [sym]: base360,
          },
        },
      };

      setState(next);
      navigate(`/admin/stocks?sym=${encodeURIComponent(sym)}&sage=${encodeURIComponent(age)}&edit=1`);
      return;
    }
  });
}

function pageCredits() {
  if (!requireNormalOrCoreAdmin()) return "";
  const role = getSessionRole();
  if (role === "core") {
    return adminShell({
      title: "Credits",
      active: "",
      content: `<div class="rounded-2xl border border-white/10 bg-white/5 p-6 text-sm text-slate-200">Core Admin does not require credits.</div>`,
    });
  }

  const admin = getNormalAdmin();
  const content = `
    <div class="grid gap-4">
      <div class="rounded-2xl border border-white/10 bg-white/5 p-6">
        <div class="text-xl font-extrabold tracking-tight">Credits</div>
        <div class="mt-2 text-sm text-slate-300">You need credits to create a room. 1 credit = 1 player slot.</div>
        <div class="mt-4 rounded-2xl border border-white/10 bg-slate-950/40 p-4">
          <div class="text-xs font-semibold text-slate-300">Current balance</div>
          <div class="mt-2 text-3xl font-extrabold text-white">${escapeHtml(String(admin?.credits ?? 0))}</div>
        </div>
        <div class="mt-5 flex flex-wrap gap-2">
          <button class="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500" data-action="go" data-path="/core">Request from Core Admin</button>
          <button class="rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/10" data-action="go" data-path="/admin/setup">Back to Create Room</button>
        </div>
      </div>
    </div>
  `;

  return adminShell({ title: "Credits", content, active: "" });
}

function pageCoreConsole() {
  if (!requireCoreAdmin()) return "";

  const rows = state.platform.normalAdmins
    .map(
      (a) => `
        <tr class="border-t border-white/10">
          <td class="px-4 py-3 text-sm text-slate-100">${escapeHtml(a.name)}</td>
          <td class="px-4 py-3 text-sm text-slate-200">${escapeHtml(a.email)}</td>
          <td class="px-4 py-3 text-sm font-semibold text-slate-100">${escapeHtml(String(a.credits))}</td>
          <td class="px-4 py-3 text-xs text-slate-400">${escapeHtml(formatDate(a.createdAt))}</td>
        </tr>
      `,
    )
    .join("\n");

  const options = state.platform.normalAdmins
    .map((a) => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.name)} (${escapeHtml(a.email)})</option>`)
    .join("\n");

  const content = `
    <div class="grid gap-4">
      <div class="rounded-2xl border border-white/10 bg-white/5 p-6">
        <div class="text-2xl font-extrabold tracking-tight">Core Admin Console</div>
        <div class="mt-1 text-sm text-slate-300">Create Normal Admin accounts and manage credits.</div>
      </div>

      <div class="grid gap-4 lg:grid-cols-2">
        <div class="rounded-2xl border border-white/10 bg-white/5 p-6">
          <div class="text-lg font-extrabold">Create Normal Admin</div>
          <form class="mt-4 grid gap-3" data-form="coreCreateAdmin">
            <label class="grid gap-1">
              <div class="text-sm font-semibold text-slate-200">Name</div>
              <input name="name" class="rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-sm text-slate-100 outline-none" placeholder="Normal Admin" required />
            </label>
            <label class="grid gap-1">
              <div class="text-sm font-semibold text-slate-200">Email</div>
              <input name="email" class="rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-sm text-slate-100 outline-none" placeholder="admin@company.com" required />
            </label>
            <label class="grid gap-1">
              <div class="text-sm font-semibold text-slate-200">Initial credits</div>
              <input name="credits" type="number" class="rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-sm text-slate-100 outline-none" value="0" min="0" />
            </label>
            <button class="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500" type="submit">Create</button>
          </form>
        </div>

        <div class="rounded-2xl border border-white/10 bg-white/5 p-6">
          <div class="text-lg font-extrabold">Top up credits</div>
          <form class="mt-4 grid gap-3" data-form="coreTopup">
            <label class="grid gap-1">
              <div class="text-sm font-semibold text-slate-200">Normal Admin</div>
              <select name="adminId" class="rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-sm text-slate-100 outline-none">
                ${options}
              </select>
            </label>
            <label class="grid gap-1">
              <div class="text-sm font-semibold text-slate-200">Add credits</div>
              <input name="amount" type="number" class="rounded-xl border border-white/10 bg-slate-950/40 px-4 py-3 text-sm text-slate-100 outline-none" value="10" min="0" />
            </label>
            <button class="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500" type="submit">Top up</button>
          </form>
        </div>
      </div>

      <div class="overflow-hidden rounded-2xl border border-white/10 bg-white/5">
        <div class="px-4 py-3 text-sm font-extrabold">Normal Admin Accounts</div>
        <div class="overflow-x-auto">
          <table class="w-full text-left">
            <thead class="bg-white/5 text-xs font-semibold text-slate-300">
              <tr>
                <th class="px-4 py-3">Name</th>
                <th class="px-4 py-3">Email</th>
                <th class="px-4 py-3">Credits</th>
                <th class="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody>
              ${rows || ""}
            </tbody>
          </table>
        </div>
      </div>

      <div class="flex gap-2">
        <button class="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-100 hover:bg-white/10" data-action="go" data-path="/admin">Go Admin Portal</button>
      </div>
    </div>
  `;

  return adminShell({ title: "Core Console", content, active: "" });
}

function render() {
  const root = document.getElementById("app");
  root.innerHTML = routeToHtml();
  manageTimers();
}

window.addEventListener("hashchange", render);

render();
bindEvents(document.getElementById("app"));

if (!window.location.hash) {
  window.location.hash = "#/";
}
