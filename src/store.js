const STORAGE_KEY = "stage2_demo_state_v1";

function generateGameCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i += 1) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

export function loginPlayer(state, { phone, playerId, name }) {
  const trimmedPhone = String(phone || "").trim();
  if (!trimmedPhone) return state;
  return {
    ...state,
    session: {
      isAuthed: true,
      user: {
        id: "usr_player",
        name: String(name || "Player"),
        email: "",
        role: "player",
        adminId: null,
        playerId: String(playerId || ""),
        phone: trimmedPhone,
      },
      lastNormalAdminId: state.session.lastNormalAdminId || null,
    },
  };
}

export function togglePackageStatus(state, pkgId) {
  const id = String(pkgId || "").trim();
  if (!id) return state;
  const map = state.admin?.packageStatus && typeof state.admin.packageStatus === "object" ? state.admin.packageStatus : {};
  const current = map[id];
  const effectiveCurrent = current === undefined ? true : Boolean(current);
  const nextValue = !effectiveCurrent;
  const nextMap = { ...map, [id]: nextValue };
  if (nextValue === true && map[id] === undefined) {
    // no-op
  }
  return {
    ...state,
    admin: {
      ...state.admin,
      packageStatus: nextMap,
    },
  };
}

export function updatePackage(state, pkgId, { eventSetId, stockSetIds }) {
  const id = String(pkgId || "").trim();
  if (!id) return state;
  const packages = Array.isArray(state.admin?.packages) ? state.admin.packages : [];
  const updated = packages.map((pkg) =>
    pkg.id === id
      ? {
          ...pkg,
          eventSetId: String(eventSetId || pkg.eventSetId || ""),
          stockSetIds: Array.isArray(stockSetIds) ? stockSetIds : (pkg.stockSetIds || (pkg.stockSetId ? [pkg.stockSetId] : [])),
        }
      : pkg,
  );
  return {
    ...state,
    admin: {
      ...state.admin,
      packages: updated,
    },
  };
}

export function updatePlayer(state, playerId, { name, cash, assetsValue, totalValue }) {
  const id = String(playerId || "").trim();
  if (!id) return state;
  const players = Array.isArray(state.admin?.players) ? state.admin.players : [];
  const updated = players.map((p) =>
    String(p.id || "") === id
      ? {
          ...p,
          name: String(name || p.name || ""),
          cash: Number(cash || p.cash || 0),
          assetsValue: Number(assetsValue || p.assetsValue || 0),
          totalValue: Number(totalValue || p.totalValue || 0),
        }
      : p,
  );
  return {
    ...state,
    admin: {
      ...state.admin,
      players: updated,
    },
  };
}

export function recordGameCreate(state, payload) {
  const id = `gm_${Math.floor(1000 + Math.random() * 9000)}`;
  const record = {
    id,
    code: String(payload.code || ""),
    name: String(payload.name || "Game A"),
    maxPlayers: Number(payload.maxPlayers || 0),
    createdAt: payload.createdAt ? String(payload.createdAt) : new Date().toISOString(),
    startedBy: payload.startedBy || null,
    config: payload.config || null,
    players: Array.isArray(payload.players) ? payload.players : [],
  };

  return {
    ...state,
    platform: {
      ...state.platform,
      games: [record, ...(state.platform.games || [])],
    },
  };
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function jitterPrice(price, volatilityPct) {
  const pct = (Math.random() * 2 - 1) * volatilityPct;
  const next = price * (1 + pct / 100);
  return Math.round(next * 100) / 100;
}

const defaultState = {
  session: {
    isAuthed: false,
    user: null,
    lastNormalAdminId: null,
  },
  platform: {
    coreAdmins: [
      {
        id: "core_001",
        email: "coreadmin@demo.com",
        name: "Core Admin",
      },
    ],
    normalAdmins: [
      {
        id: "adm_001",
        email: "admin1@demo.com",
        name: "Normal Admin 1",
        credits: 20,
        createdAt: new Date().toISOString(),
      },
    ],
    games: [
      {
        id: "gm_1001",
        code: "AB12CD",
        name: "Game A",
        maxPlayers: 10,
        createdAt: new Date(new Date().getFullYear(), 0, 12, 9, 0, 0).toISOString(),
        startedBy: {
          role: "normal",
          adminId: "adm_001",
          adminName: "Normal Admin 1",
        },
        config: { eventSetId: "evt_default", stockSetId: "stk_a" },
        players: [
          {
            id: "ply_gm1001_01",
            name: "Aaron",
            phone: "0100000001",
            cash: 11200,
            passiveIncome: 1800,
            passiveIncomeRatio: 22.5,
            happinessIndex: 68,
            assetsValue: 9200,
            totalValue: 20400,
            joinedAt: new Date(new Date().getFullYear(), 0, 12, 9, 5, 0).toISOString(),
          },
          {
            id: "ply_gm1001_02",
            name: "Bella",
            phone: "0100000002",
            cash: 9800,
            passiveIncome: 1200,
            passiveIncomeRatio: 15.1,
            happinessIndex: 74,
            assetsValue: 10500,
            totalValue: 20300,
            joinedAt: new Date(new Date().getFullYear(), 0, 12, 9, 8, 0).toISOString(),
          },
          {
            id: "ply_gm1001_03",
            name: "Chris",
            phone: "0100000003",
            cash: 8600,
            passiveIncome: 600,
            passiveIncomeRatio: 8.2,
            happinessIndex: 52,
            assetsValue: 6400,
            totalValue: 15000,
            joinedAt: new Date(new Date().getFullYear(), 0, 12, 9, 12, 0).toISOString(),
          },
        ],
      },
      {
        id: "gm_1002",
        code: "EF34GH",
        name: "Game A",
        maxPlayers: 8,
        createdAt: new Date(new Date().getFullYear(), 3, 2, 14, 30, 0).toISOString(),
        startedBy: {
          role: "core",
          adminId: null,
          adminName: "Core Admin",
        },
        config: { eventSetId: "evt_salary", stockSetId: "stk_b" },
        players: [
          {
            id: "ply_gm1002_01",
            name: "Dylan",
            phone: "0100000004",
            cash: 12500,
            passiveIncome: 2400,
            passiveIncomeRatio: 30.0,
            happinessIndex: 81,
            assetsValue: 15000,
            totalValue: 27500,
            joinedAt: new Date(new Date().getFullYear(), 3, 2, 14, 33, 0).toISOString(),
          },
          {
            id: "ply_gm1002_02",
            name: "Emily",
            phone: "0100000005",
            cash: 9300,
            passiveIncome: 900,
            passiveIncomeRatio: 11.4,
            happinessIndex: 60,
            assetsValue: 7800,
            totalValue: 17100,
            joinedAt: new Date(new Date().getFullYear(), 3, 2, 14, 36, 0).toISOString(),
          },
        ],
      },
      {
        id: "gm_1003",
        code: "JK56LM",
        name: "Game A",
        maxPlayers: 12,
        createdAt: new Date().toISOString(),
        startedBy: {
          role: "normal",
          adminId: "adm_001",
          adminName: "Normal Admin 1",
        },
        config: { eventSetId: "evt_35_50", stockSetId: "stk_3" },
        players: [
          {
            id: "ply_gm1003_01",
            name: "Fiona",
            phone: "0100000006",
            cash: 10100,
            passiveIncome: 1500,
            passiveIncomeRatio: 18.7,
            happinessIndex: 72,
            assetsValue: 8900,
            totalValue: 19000,
            joinedAt: new Date().toISOString(),
          },
        ],
      },
      {
        id: "gm_1004",
        code: "NP78QR",
        name: "Game B",
        maxPlayers: 6,
        createdAt: new Date(new Date().getFullYear(), 6, 18, 20, 15, 0).toISOString(),
        startedBy: {
          role: "normal",
          adminId: "adm_001",
          adminName: "Normal Admin 1",
        },
        config: { eventSetId: "evt_default", stockSetId: "stk_b" },
        players: [
          {
            id: "ply_gm1004_01",
            name: "Ivan",
            cash: 9200,
            passiveIncome: 800,
            passiveIncomeRatio: 10.4,
            happinessIndex: 58,
            assetsValue: 5600,
            totalValue: 14800,
            joinedAt: new Date(new Date().getFullYear(), 6, 18, 20, 16, 0).toISOString(),
          },
          {
            id: "ply_gm1004_02",
            name: "Jasmine",
            cash: 11050,
            passiveIncome: 2100,
            passiveIncomeRatio: 26.9,
            happinessIndex: 77,
            assetsValue: 13200,
            totalValue: 24250,
            joinedAt: new Date(new Date().getFullYear(), 6, 18, 20, 17, 0).toISOString(),
          },
          {
            id: "ply_gm1004_03",
            name: "Ken",
            cash: 8400,
            passiveIncome: 500,
            passiveIncomeRatio: 6.8,
            happinessIndex: 49,
            assetsValue: 4100,
            totalValue: 12500,
            joinedAt: new Date(new Date().getFullYear(), 6, 18, 20, 18, 0).toISOString(),
          },
          {
            id: "ply_gm1004_04",
            name: "Lydia",
            cash: 9700,
            passiveIncome: 1600,
            passiveIncomeRatio: 19.3,
            happinessIndex: 70,
            assetsValue: 8800,
            totalValue: 18500,
            joinedAt: new Date(new Date().getFullYear(), 6, 18, 20, 19, 0).toISOString(),
          },
          {
            id: "ply_gm1004_05",
            name: "Mason",
            cash: 10350,
            passiveIncome: 1400,
            passiveIncomeRatio: 17.2,
            happinessIndex: 63,
            assetsValue: 7600,
            totalValue: 17950,
            joinedAt: new Date(new Date().getFullYear(), 6, 18, 20, 20, 0).toISOString(),
          },
          {
            id: "ply_gm1004_06",
            name: "Nina",
            cash: 8900,
            passiveIncome: 900,
            passiveIncomeRatio: 12.1,
            happinessIndex: 66,
            assetsValue: 6900,
            totalValue: 15800,
            joinedAt: new Date(new Date().getFullYear(), 6, 18, 20, 21, 0).toISOString(),
          },
        ],
      },
    ],
  },
  admin: {
    game: {
      name: "Game A",
      code: "",
      status: "setup",
      durationMinutes: 60,
      currentTime: "03:46:46",
      config: {
        startingAge: 35,
        startingIncome: 5000,
        startingExpenses: 2500,
        startingCashOnHand: 10000,
        maxPlayers: 10,
        eventSetId: "evt_default",
        stockSetId: "stk_a",
      },
      options: {
        eventSets: [
          { id: "evt_default", label: "35 to 50 (18 Oct)" },
          { id: "evt_salary", label: "Check Salary increase" },
          { id: "evt_25_50", label: "25 to 50 (15 Oct)" },
          { id: "evt_35_50_1510", label: "35 to 50 (15.10 Oct)" },
        ],
        stockSets: [
          { id: "stk_a", label: "Package A" },
          { id: "stk_b", label: "Package B (Sept 26)" },
          { id: "stk_3", label: "New Package 3" },
        ],
      },
      ui: {
        activeTab: "players",
      },
    },
    players: [
      {
        id: "ply_1001",
        name: "Player One",
        phone: "0101111001",
        cash: 10500,
        passiveIncome: 0,
        passiveIncomeRatio: 0,
        happinessIndex: 0,
        assetsValue: 3500,
        totalValue: 14000,
        joinedAt: new Date().toISOString(),
      },
      {
        id: "ply_1002",
        name: "Player Two",
        phone: "0101111002",
        cash: 9800,
        passiveIncome: 0,
        passiveIncomeRatio: 0,
        happinessIndex: 0,
        assetsValue: 4100,
        totalValue: 13900,
        joinedAt: new Date().toISOString(),
      },
    ],
    packageStatus: {},
    packages: Array.from({ length: 20 }).map((_, i) => {
      const idx = i + 1;
      const eventSets = [
        { id: "evt_default", label: "35 to 50 (18 Oct)" },
        { id: "evt_salary", label: "Check Salary increase" },
        { id: "evt_25_50", label: "25 to 50 (15 Oct)" },
        { id: "evt_35_50_1510", label: "35 to 50 (15.10 Oct)" },
      ];
      const stockSets = [
        { id: "stk_a", label: "Package A" },
        { id: "stk_b", label: "Package B (Sept 26)" },
        { id: "stk_3", label: "New Package 3" },
      ];
      const eventSetId = eventSets[idx % Math.max(1, eventSets.length)]?.id || (eventSets[0]?.id || "evt_default");
      const stockSetId = stockSets[idx % Math.max(1, stockSets.length)]?.id || (stockSets[0]?.id || "stk_default");
      return {
        id: `pkg_${idx}`,
        name: `Package ${idx}`,
        eventSetId,
        stockSetId,
      };
    }),
    stocks: {
      TECH: {
        symbol: "TECH",
        name: "Technology Index",
        currency: "RM",
        series: [150, 152, 148, 155, 158, 160, 162, 165, 163, 168],
      },
      REAL: {
        symbol: "REAL",
        name: "Real Estate Trust",
        currency: "RM",
        series: [85, 87, 86, 89, 91, 90, 92, 94, 93, 95],
      },
      ENERGY: {
        symbol: "ENERGY",
        name: "Energy Sector Fund",
        currency: "RM",
        series: [120, 118, 122, 125, 123, 127, 129, 128, 130, 132],
      },
      HEALTH: {
        symbol: "HEALTH",
        name: "Healthcare ETF",
        currency: "RM",
        series: [200, 205, 202, 208, 210, 212, 215, 213, 218, 220],
      },
      FINANCE: {
        symbol: "FINANCE",
        name: "Financial Services",
        currency: "RM",
        series: [75, 77, 76, 79, 81, 80, 83, 85, 84, 86],
      },
      COMMODITY: {
        symbol: "COMMODITY",
        name: "Commodities Index",
        currency: "RM",
        series: [110, 112, 109, 114, 116, 115, 118, 120, 119, 122],
      },
      GROWTH: {
        symbol: "GROWTH",
        name: "Growth Stock Fund",
        currency: "RM",
        series: [180, 185, 182, 188, 190, 192, 195, 193, 198, 200],
      },
      DIVIDEND: {
        symbol: "DIVIDEND",
        name: "Dividend Yield Fund",
        currency: "RM",
        series: [95, 97, 96, 99, 101, 100, 103, 105, 104, 107],
      },
      EMERGING: {
        symbol: "EMERGING",
        name: "Emerging Markets",
        currency: "RM",
        series: [140, 142, 138, 145, 148, 150, 152, 151, 155, 158],
      },
      BLUE: {
        symbol: "BLUE",
        name: "Blue Chip Index",
        currency: "RM",
        series: [250, 255, 252, 258, 260, 262, 265, 263, 268, 270],
      },
    },
    events: [
      {
        id: "evt_a",
        title: "Titiwangsa 市区公寓",
        description: "购买 RM900,000 市区公寓，首付 RM100,000，贷款 RM900,000，月净现金流 RM4,000，预测回报率 60%。",
        countdownSeconds: 45,
        kpis: {
          activeIncome: 0,
          roiPct: 1,
          passiveIncome: 4000,
          cashFlow: 4000,
          expense: "-",
          payment: 100000,
          assetValue: 900000,
          liabilityLoan: 800000,
          happiness: 0,
        },
      },
      {
        id: "evt_b",
        title: "Event B",
        description: "Demo event placeholder. Replace with your Stage 2 event content.",
        countdownSeconds: 30,
        kpis: {
          activeIncome: 0,
          roiPct: 0,
          passiveIncome: 0,
          cashFlow: 0,
          expense: "-",
          payment: 0,
          assetValue: 0,
          liabilityLoan: 0,
          happiness: 0,
        },
      },
    ],
  },
  items: [
    {
      id: "itm_1001",
      title: "Demo Item Alpha",
      status: "Active",
      updatedAt: new Date().toISOString(),
      summary: "A sample record used for demonstrating list + detail + edit flows.",
    },
    {
      id: "itm_1002",
      title: "Demo Item Beta",
      status: "Draft",
      updatedAt: new Date().toISOString(),
      summary: "Second sample record. You can edit, archive, or delete it.",
    },
  ],
  ui: {
    theme: "light",
  },
};

function safeParse(json) {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  const parsed = raw ? safeParse(raw) : null;
  if (!parsed || typeof parsed !== "object") return structuredClone(defaultState);

  const seededGames = structuredClone(defaultState.platform.games);
  const storedGames =
    parsed.platform && Array.isArray(parsed.platform.games) && parsed.platform.games.length ? parsed.platform.games : [];

  const ensurePhone = (p) => {
    const existing = String(p?.phone || "").trim();
    if (existing) return { ...p, phone: existing };
    const id = String(p?.id || "");
    let h = 0;
    for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    const num = String((h % 90000000) + 10000000);
    return { ...p, phone: `01${num}` };
  };

  const seededById = new Map(seededGames.map((g) => [String(g.id), g]));
  const mergedGames = [
    ...storedGames.map((g) => {
      const seed = seededById.get(String(g?.id || ""));
      if (!seed) return g;
      const storedPlayers = Array.isArray(g.players) ? g.players : [];
      const seedPlayers = Array.isArray(seed.players) ? seed.players : [];
      const pickedPlayers = storedPlayers.length ? storedPlayers : seedPlayers;
      return {
        ...seed,
        ...g,
        players: pickedPlayers.map(ensurePhone),
      };
    }),
    ...seededGames.filter((g) => !storedGames.some((x) => x && x.id === g.id)),
  ].map((g) => ({
    ...g,
    players: Array.isArray(g.players) ? g.players.map(ensurePhone) : [],
  }));

  return {
    ...structuredClone(defaultState),
    ...parsed,
    session: {
      ...structuredClone(defaultState.session),
      ...(parsed.session || {}),
    },
    platform: {
      ...structuredClone(defaultState.platform),
      ...(parsed.platform || {}),
      coreAdmins:
        parsed.platform && Array.isArray(parsed.platform.coreAdmins) && parsed.platform.coreAdmins.length
          ? parsed.platform.coreAdmins
          : structuredClone(defaultState.platform.coreAdmins),
      normalAdmins:
        parsed.platform && Array.isArray(parsed.platform.normalAdmins) && parsed.platform.normalAdmins.length
          ? parsed.platform.normalAdmins
          : structuredClone(defaultState.platform.normalAdmins),
      games: mergedGames.length ? mergedGames : structuredClone(defaultState.platform.games),
    },
    admin: {
      ...structuredClone(defaultState.admin),
      ...(parsed.admin || {}),
      game: {
        ...structuredClone(defaultState.admin.game),
        ...((parsed.admin && parsed.admin.game) || {}),
        config: {
          ...structuredClone(defaultState.admin.game.config),
          ...(((parsed.admin && parsed.admin.game) || {}).config || {}),
        },
        options: {
          ...structuredClone(defaultState.admin.game.options),
          ...(((parsed.admin && parsed.admin.game) || {}).options || {}),
        },
        ui: {
          ...structuredClone(defaultState.admin.game.ui),
          ...(((parsed.admin && parsed.admin.game) || {}).ui || {}),
        },
      },
      players:
        parsed.admin && Array.isArray(parsed.admin.players) && parsed.admin.players.length
          ? parsed.admin.players
          : structuredClone(defaultState.admin.players),
      packages:
        parsed.admin && Array.isArray(parsed.admin.packages) && parsed.admin.packages.length
          ? parsed.admin.packages
          : structuredClone(defaultState.admin.packages),
      stocks: (() => {
        const defaultStocks = structuredClone(defaultState.admin.stocks);
        const parsedStocks = (parsed.admin && parsed.admin.stocks) || {};
        const merged = { ...defaultStocks, ...parsedStocks };
        
        // Ensure all new default stocks exist with their series
        const stockKeys = Object.keys(defaultStocks);
        for (const key of stockKeys) {
          if (!merged[key]) {
            merged[key] = structuredClone(defaultStocks[key]);
          } else {
            merged[key] = {
              ...structuredClone(defaultStocks[key]),
              ...merged[key],
              series: Array.isArray(parsedStocks[key]?.series)
                ? parsedStocks[key].series
                : structuredClone(defaultStocks[key].series),
            };
          }
        }
        return merged;
      })(),
    },
    ui: {
      ...structuredClone(defaultState.ui),
      ...(parsed.ui || {}),
    },
    items: Array.isArray(parsed.items) && parsed.items.length ? parsed.items : structuredClone(defaultState.items),
  };
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetState() {
  localStorage.removeItem(STORAGE_KEY);
}

export function createItem(state, payload) {
  const now = new Date().toISOString();
  const item = {
    id: `itm_${Math.floor(1000 + Math.random() * 9000)}`,
    title: payload.title?.trim() || "Untitled",
    status: payload.status || "Draft",
    summary: payload.summary?.trim() || "",
    updatedAt: now,
  };

  return {
    ...state,
    items: [item, ...state.items],
  };
}

export function updateItem(state, id, patch) {
  const now = new Date().toISOString();
  return {
    ...state,
    items: state.items.map((it) =>
      it.id === id
        ? {
            ...it,
            ...patch,
            updatedAt: now,
          }
        : it,
    ),
  };
}

export function deleteItem(state, id) {
  return {
    ...state,
    items: state.items.filter((it) => it.id !== id),
  };
}

export function login(state, { email, role, adminId }) {
  const normalizedRole = role === "core" ? "core" : role === "player" ? "player" : "normal";
  const trimmed = email?.trim() || "demo@example.com";

  const user = {
    id: normalizedRole === "core" ? "usr_core" : normalizedRole === "player" ? "usr_player" : "usr_admin",
    name: normalizedRole === "core" ? "Core Admin" : normalizedRole === "player" ? "Player" : "Normal Admin",
    email: trimmed,
    role: normalizedRole,
    adminId: adminId || null,
  };

  return {
    ...state,
    session: {
      isAuthed: true,
      user,
      lastNormalAdminId: normalizedRole === "normal" ? adminId || state.session.lastNormalAdminId || null : state.session.lastNormalAdminId || null,
    },
  };
}

export function logout(state) {
  return {
    ...state,
    session: {
      isAuthed: false,
      user: null,
      lastNormalAdminId: state.session.lastNormalAdminId || null,
    },
  };
}

export function switchSessionRole(state, role) {
  if (!state.session.isAuthed || !state.session.user) return state;

  if (role === "core") {
    return {
      ...state,
      session: {
        ...state.session,
        user: {
          ...state.session.user,
          role: "core",
          adminId: null,
        },
      },
    };
  }

  const fallback = state.platform.normalAdmins[0]?.id || null;
  const adminId = state.session.lastNormalAdminId || fallback;
  if (!adminId) return state;
  const admin = state.platform.normalAdmins.find((a) => a.id === adminId) || state.platform.normalAdmins[0];

  return {
    ...state,
    session: {
      ...state.session,
      lastNormalAdminId: admin?.id || adminId,
      user: {
        ...state.session.user,
        role: "normal",
        adminId: admin?.id || adminId,
        email: admin?.email || state.session.user.email,
        name: admin?.name || state.session.user.name,
      },
    },
  };
}

export function createNormalAdmin(state, payload) {
  const email = String(payload.email || "").trim();
  const name = String(payload.name || "").trim() || email || "Normal Admin";
  const credits = Math.max(0, Number(payload.credits || 0));
  if (!email) return state;

  const exists = state.platform.normalAdmins.some((a) => a.email.toLowerCase() === email.toLowerCase());
  if (exists) return state;

  const admin = {
    id: `adm_${Math.floor(1000 + Math.random() * 9000)}`,
    email,
    name,
    credits,
    createdAt: new Date().toISOString(),
  };

  return {
    ...state,
    platform: {
      ...state.platform,
      normalAdmins: [admin, ...state.platform.normalAdmins],
    },
  };
}

export function addCreditsToNormalAdmin(state, adminId, amount) {
  const delta = Math.max(0, Number(amount || 0));
  if (!adminId || !delta) return state;

  return {
    ...state,
    platform: {
      ...state.platform,
      normalAdmins: state.platform.normalAdmins.map((a) =>
        a.id === adminId ? { ...a, credits: Math.max(0, Number(a.credits || 0) + delta) } : a,
      ),
    },
  };
}

export function deductCreditsForRoom(state, adminId, cost) {
  const need = Math.max(0, Number(cost || 0));
  if (!adminId || !need) return { ok: true, state };

  const admin = state.platform.normalAdmins.find((a) => a.id === adminId);
  const balance = admin ? Number(admin.credits || 0) : 0;
  if (balance < need) return { ok: false, state };

  const next = {
    ...state,
    platform: {
      ...state.platform,
      normalAdmins: state.platform.normalAdmins.map((a) => (a.id === adminId ? { ...a, credits: balance - need } : a)),
    },
  };

  return { ok: true, state: next };
}

export function setAdminGameConfig(state, patch) {
  return {
    ...state,
    admin: {
      ...state.admin,
      game: {
        ...state.admin.game,
        config: {
          ...state.admin.game.config,
          ...patch,
        },
      },
    },
  };
}

export function readyAdminGame(state) {
  const code = generateGameCode();
  return {
    ...state,
    admin: {
      ...state.admin,
      game: {
        ...state.admin.game,
        code,
        status: "ready",
      },
    },
  };
}

export function startAdminGame(state) {
  return {
    ...state,
    admin: {
      ...state.admin,
      game: {
        ...state.admin.game,
        status: "running",
      },
    },
  };
}

export function endAdminGame(state) {
  return {
    ...state,
    admin: {
      ...state.admin,
      game: {
        ...state.admin.game,
        status: "ended",
      },
    },
  };
}

export function setAdminTab(state, tab) {
  return {
    ...state,
    admin: {
      ...state.admin,
      game: {
        ...state.admin.game,
        ui: {
          ...state.admin.game.ui,
          activeTab: tab,
        },
      },
    },
  };
}

export function simulatePlayerJoin(state) {
  const nextIndex = state.admin.players.length + 1;
  const cash = Math.floor(8000 + Math.random() * 6000);
  const assetsValue = Math.floor(1500 + Math.random() * 9000);
  const passiveIncome = Math.floor(Math.random() * 5000);
  const income = Math.max(1, Math.floor(5000 + Math.random() * 8000));
  const passiveIncomeRatio = Math.round((passiveIncome / income) * 10000) / 100;
  const happinessIndex = Math.floor(Math.random() * 100);
  const phone = `01${Math.floor(10000000 + Math.random() * 90000000)}`;
  const player = {
    id: `ply_${Math.floor(1000 + Math.random() * 9000)}`,
    name: `Player ${nextIndex}`,
    phone,
    cash,
    passiveIncome,
    passiveIncomeRatio,
    happinessIndex,
    assetsValue,
    totalValue: cash + assetsValue,
    joinedAt: new Date().toISOString(),
  };

  const nextPlayers = [player, ...state.admin.players];
  const code = state.admin.game.code;
  const nextGames = Array.isArray(state.platform.games) ? state.platform.games.slice() : [];
  const idx = code ? nextGames.findIndex((g) => g && g.code === code) : -1;
  if (idx >= 0) {
    const g = nextGames[idx];
    const existing = Array.isArray(g.players) ? g.players : [];
    nextGames[idx] = {
      ...g,
      players: [player, ...existing],
    };
  }

  return {
    ...state,
    platform: {
      ...state.platform,
      games: nextGames,
    },
    admin: {
      ...state.admin,
      players: nextPlayers,
    },
  };
}

export function tickStocks(state) {
  const nextStocks = structuredClone(state.admin.stocks);
  const symbols = Object.keys(state.admin.stocks || {});

  for (const sym of symbols) {
    const s = nextStocks[sym];
    const series = Array.isArray(s.series) ? s.series.slice() : [];
    const last = series.length ? Number(series[series.length - 1]) : 100;

    // Dynamic volatility based on stock type
    const volatility = sym === "TECH" || sym === "GROWTH" ? 0.25 : sym === "BLUE" || sym === "HEALTH" ? 0.18 : 0.12;
    let next = jitterPrice(last, volatility);
    
    // Apply reasonable bounds based on stock type
    if (sym === "REAL" || sym === "DIVIDEND") next = clamp(next, 80, 110);
    else if (sym === "ENERGY" || sym === "COMMODITY") next = clamp(next, 100, 140);
    else if (sym === "TECH" || sym === "GROWTH") next = clamp(next, 140, 200);
    else if (sym === "HEALTH" || sym === "BLUE") next = clamp(next, 190, 280);
    else if (sym === "FINANCE") next = clamp(next, 70, 90);
    else if (sym === "EMERGING") next = clamp(next, 130, 170);
    else next = clamp(next, 50, 300); // Default bounds for any other stocks

    series.push(next);
    while (series.length > 40) series.shift();
    s.series = series;
  }

  return {
    ...state,
    admin: {
      ...state.admin,
      stocks: nextStocks,
    },
  };
}
