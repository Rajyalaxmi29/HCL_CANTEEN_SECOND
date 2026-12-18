const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));

const DEFAULT_SECTIONS = [
  {
    title: "FOOD",
    categories: [
      "Biryani", "Starters", "Chinese", "Main Course", "Soups", "Salads",
      "Tandoori", "Kebabs", "Fast Food", "Pizza", "Pasta", "Burgers",
      "Sandwiches", "Rolls & Wraps", "Snacks", "Indian Breads",
    ],
    supportsDiet: true,
    helperText: "Veg and Non-Veg options",
  },
  {
    title: "DESSERTS & SWEETS",
    categories: ["Desserts", "Ice Cream"],
    supportsDiet: false,
    helperText: "Select to add dessert items",
  },
  {
    title: "BEVERAGES",
    categories: ["Beverages", "Mocktails", "Cocktails", "Tea & Coffee", "Juices", "Milkshakes"],
    supportsDiet: false,
    helperText: "Select to add drinks",
  },
  {
    title: "OTHER MENUS",
    categories: ["Lunch Specials", "Dinner Specials", "Kids Menu", "Combos"],
    supportsDiet: false,
    helperText: "Select to add menu items",
  },
];

const DEFAULT_CATEGORIES = DEFAULT_SECTIONS.flatMap((section) => section.categories);

const state = {
  stage: "auth", // "auth" | "onboarding" | "dashboard"
  authTab: "login",
  authError: "",
  owner: null,
  onboardingView: "choose", // "choose" | "config"
  builderSection: "ALL",
  summary: null,
  menus: null,
  activeMenu: null,
  section: "Dashboard",
  menuView: "grid",
  showAddModal: false,
  addModalCategory: "Biryani",
  addModalDiet: "Veg",
  menuSearch: "",
  menuCategoryFilter: "All",
  editorCategory: "Biryani",
  editorDiet: "Non-Veg",
  editingItemId: null,
  editorDraft: {
    name: "",
    category: "Biryani",
    foodType: "Non-Veg",
    price: "",
    stock: "",
    description: "",
    image: "",
  },
  salesPeriod: "Today",
  salesTab: "Sales Overview",
  salesStartDate: "",
  salesEndDate: "",
  inventorySearch: "",
  inventoryFilter: "All",
};
const menuSyncChannel = typeof BroadcastChannel !== "undefined"
  ? new BroadcastChannel("smart_canteen_updates")
  : null;

function notifyCustomerMenuUpdated(type = "menu-updated") {
  document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && state.showAddModal) {
    state.showAddModal = false;
    renderSection("Menu Change");
  }
});

if (menuSyncChannel) {
    menuSyncChannel.postMessage({ type });
  }
}

function money(value) {
  return `₹${Number(value || 0).toFixed(2)}`;
}

function placeholderImg(label = "🍽️") {
  const icon = String(label || "🍽️").slice(0, 2);
  return "data:image/svg+xml;utf8," + encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='320' height='180'><rect width='100%' height='100%' fill='#f1f5f9'/><text x='50%' y='56%' font-size='54' text-anchor='middle'>${icon}</text></svg>`,
  );
}

async function request(path, options = {}) {
  if (typeof apiRequest === "function") {
    return apiRequest(path, options);
  }
  const response = await fetch(path, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.error || `Request failed (${response.status})`);
  return payload;
}

function isEditingActivePanel() {
  if (state.section === "Menu Change" && (state.menuView !== "grid" || state.showAddModal || state.menuSearch.trim() !== "" || state.menuCategoryFilter !== "All")) {
    return true;
  }
  if (state.section === "Inventory" && (state.inventorySearch.trim() !== "" || state.inventoryFilter !== "All")) {
    return true;
  }
  const panel = $(`[data-panel="${state.section}"]`);
  if (!panel) return false;
  const activeEl = document.activeElement;
  if (activeEl && panel.contains(activeEl) && ["INPUT", "SELECT", "TEXTAREA"].includes(activeEl.tagName)) {
    return true;
  }
  return false;
}

function applyStageVisibility() {
  if ($("#authStage")) $("#authStage").hidden = state.stage !== "auth";
  if ($("#onboardingStage")) $("#onboardingStage").hidden = state.stage !== "onboarding";
  if ($("#dashboardShell")) $("#dashboardShell").hidden = state.stage !== "dashboard";
}

function renderAuthStage() {
  const host = $("#authStage");
  if (!host) return;
  const isLogin = state.authTab === "login";
  host.innerHTML = `
    <div class="auth-wrap">
      <div class="auth-brand-pill">
        <div class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M6 14h12v4a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-4Z"/>
            <path d="M6 14a4 4 0 0 1-1.2-7.8A4.5 4.5 0 0 1 12 4a4.5 4.5 0 0 1 7.2 2.2A4 4 0 0 1 18 14"/>
          </svg>
        </div>
        <div>
          <strong>Smart Canteen</strong>
          <span>Owner Portal · MongoDB</span>
        </div>
      </div>

      <article class="auth-card">
        <div class="auth-tabs" role="tablist">
          <button type="button" class="auth-tab ${isLogin ? "active" : ""}" data-auth-tab="login">Login</button>
          <button type="button" class="auth-tab ${!isLogin ? "active" : ""}" data-auth-tab="signup">Sign Up</button>
        </div>

        <h1 class="auth-title">${isLogin ? "Owner Login" : "Create Canteen Account"}</h1>
        <p class="auth-sub">${isLogin ? "Sign in to manage your dashboard, menu, sales, and inventory." : "New accounts start with the Menu Builder setup."}</p>

        ${state.authError ? `<div class="auth-error" role="alert">${esc(state.authError)}</div>` : ""}

        <form id="${isLogin ? "ownerLoginForm" : "ownerSignupForm"}">
          <div class="config-field">
            <label for="authEmail">EMAIL ID *</label>
            <input id="authEmail" name="email" type="email" required autocomplete="email" placeholder="owner@canteen.com">
          </div>
          <div class="config-field">
            <label for="authPassword">PASSWORD *</label>
            <input id="authPassword" name="password" type="password" required autocomplete="${isLogin ? "current-password" : "new-password"}" placeholder="Enter password">
          </div>
          ${!isLogin ? `
          <div class="config-field">
            <label for="authCanteenName">CANTEEN NAME (OPTIONAL)</label>
            <input id="authCanteenName" name="restaurantName" placeholder="e.g. HCL Smart Canteen">
          </div>
          <div class="config-field">
            <label for="authTagline">TAGLINE (OPTIONAL)</label>
            <input id="authTagline" name="tagline" placeholder="e.g. Fresh & Quick Meals">
          </div>` : ""}
          <button type="submit" class="auth-submit">${isLogin ? "Login to Dashboard" : "Sign Up & Open Menu Builder"}</button>
        </form>
      </article>
    </div>`;
}

function renderOnboardingStage() {
  const host = $("#onboardingStage");
  if (!host) return;
  const brandName = state.owner?.restaurantName || state.summary?.restaurantName || "Smart Canteen";
  const tagline = state.owner?.tagline || "";
  const bodyHtml = state.onboardingView === "config"
    ? renderMenuEditor({ standalone: true })
    : renderChooseCategoryCard({ standalone: true });

  host.innerHTML = `
    <div class="onboarding-wrap">
      <div class="onboarding-top">
        <div class="onboarding-brand-pill">
          <strong>${esc(brandName)}</strong>
          ${tagline ? `<span>${esc(tagline)}</span>` : "<span>SMART CANTEEN</span>"}
        </div>
        <div class="onboarding-top-actions">
          <button type="button" class="btn-glass-pill" data-logout>Logout</button>
        </div>
      </div>
      ${bodyHtml}
    </div>`;
}

function syncOwnerLabels() {
  const restaurantName = state.owner?.restaurantName || state.summary?.restaurantName || "Smart Canteen";
  const tagline = state.owner?.tagline || state.summary?.tagline || "LIVE";
  if ($("#restaurantName")) $("#restaurantName").textContent = restaurantName;
  if ($("#sidebarBrandName")) $("#sidebarBrandName").textContent = restaurantName;
  if ($("#sidebarBrandTag")) $("#sidebarBrandTag").textContent = `SMART CANTEEN · ${tagline}`;
}

async function loadData(fromPoll = false) {
  if (state.stage === "auth") return;
  try {
    const [summary, menus] = await Promise.all([
      request("/api/public/owner-summary"),
      request("/api/menus").catch(() => null),
    ]);
    state.summary = summary;
    state.menus = menus;
    state.activeMenu = menus?.menus?.find((menu) => menu.id === menus.activeMenuId) || null;
    syncOwnerLabels();
    if (state.stage === "onboarding") {
      if (!fromPoll) renderOnboardingStage();
    } else if (!fromPoll || !isEditingActivePanel()) {
      renderSection(state.section);
    }
  } catch (error) {
    if (state.stage === "dashboard") {
      $$(".dashboard-section").forEach((panel) => {
        panel.innerHTML = `<div class="empty-state">${esc(error.message)}<br>Check MongoDB connection and server status.</div>`;
      });
    }
  }
}

async function initOwnerPortal() {
  try {
    const me = await request("/api/auth/me");
    state.owner = me.owner;
    state.stage = me.owner?.menuSetupCompleted ? "dashboard" : "onboarding";
    state.onboardingView = "choose";
    applyStageVisibility();
    await loadData();
  } catch {
    state.owner = null;
    state.stage = "auth";
    applyStageVisibility();
    renderAuthStage();
  }
}

function allOrders() {
  return state.summary?.orders || [];
}

function activeOrders() {
  return allOrders().filter((order) => order.status !== "Cancelled");
}

function renderMetricGrid() {
  const menu = state.summary?.menu || [];
  const totalOrders = allOrders();
  const validOrders = activeOrders();
  const cancelled = totalOrders.length - validOrders.length;
  const revenue = validOrders.reduce((sum, order) => sum + Number(order.grandTotal || 0), 0);
  const sold = validOrders.reduce(
    (sum, order) => sum + (order.items || []).reduce((qty, item) => qty + Number(item.quantity || item.qty || 0), 0),
    0,
  );
  const stock = menu.reduce((sum, item) => sum + (typeof item.stock === "number" ? Math.max(0, item.stock) : 0), 0);
  const lowOrOut = menu.filter((item) => typeof item.stock === "number" && item.stock <= 5).length;

  const cards = [
    {
      label: "TOTAL REVENUE",
      value: money(revenue),
      sub: `${validOrders.length} completed · excl. cancelled`,
      tone: "green",
      icon: '<svg viewBox="0 0 24 24"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
    },
    {
      label: "TOTAL ORDERS",
      value: String(totalOrders.length),
      sub: `${validOrders.length} valid · ${cancelled} cancelled`,
      tone: "blue",
      icon: '<svg viewBox="0 0 24 24"><path d="M6 7h12l1 13H5L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>',
    },
    {
      label: "TOTAL ITEMS SOLD",
      value: String(sold),
      sub: `Across ${validOrders.length} non-cancelled orders`,
      tone: "purple",
      icon: '<svg viewBox="0 0 24 24"><path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18M15 3v9a2 2 0 0 0 2 2h1v7M18 3v18"/></svg>',
    },
    {
      label: "TOTAL AVAILABLE STOCK",
      value: String(stock),
      sub: `${lowOrOut} low/out of stock`,
      tone: "amber",
      icon: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7"/><path d="M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/></svg>',
    },
  ];

  return `<div class="metric-grid">${cards.map((card) => `
    <article class="metric-card">
      <div class="metric-copy">
        <span class="metric-label">${card.label}</span>
        <strong class="metric-value">${esc(card.value)}</strong>
        <span class="metric-sub ${card.tone}">${esc(card.sub)}</span>
      </div>
      <div class="metric-icon ${card.tone}" aria-hidden="true">${card.icon}</div>
    </article>`).join("")}</div>`;
}

function quantityRows() {
  const quantities = new Map();
  activeOrders().forEach((order) => (order.items || []).forEach((item) => {
    const key = item.name;
    quantities.set(key, (quantities.get(key) || 0) + Number(item.quantity || item.qty || 0));
  }));
  return [...quantities.entries()].sort((a, b) => b[1] - a[1]);
}

function buildRevenueBuckets() {
  const labels = ["00:00", "04:00", "08:00", "12:00", "16:00", "20:00"];
  const totals = [0, 0, 0, 0, 0, 0];
  activeOrders().forEach((order) => {
    const dt = new Date(order.createdAt || order.date);
    const hour = Number.isNaN(dt.getTime()) ? 12 : dt.getHours();
    const bucket = Math.min(5, Math.max(0, Math.floor(hour / 4)));
    totals[bucket] += Number(order.grandTotal || 0);
  });
  return labels.map((label, idx) => ({ label, value: totals[idx] }));
}

function niceAxisMax(maxValue) {
  if (maxValue <= 0) return 300;
  const rawStep = maxValue / 3;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const candidates = [1, 2, 2.5, 5, 10].map((m) => m * magnitude);
  const step = candidates.find((c) => c >= rawStep) || Math.ceil(rawStep);
  return step * 3;
}

function renderRevenueChart() {
  const buckets = buildRevenueBuckets();
  const maxVal = Math.max(...buckets.map((b) => b.value), 0);
  const axisMax = niceAxisMax(maxVal);
  const ticks = [axisMax, Math.round((axisMax * 2) / 3), Math.round(axisMax / 3), 0];

  return `<div class="chart-wrap">
    <div class="chart-body">
      <div class="y-axis-title">Revenue (₹)</div>
      <div class="y-ticks">${ticks.map((t) => `<span>₹${t}</span>`).join("")}</div>
      <div class="plot-area">
        <div class="grid-lines">${ticks.map(() => '<div class="grid-line"></div>').join("")}</div>
        <div class="bars-row">${buckets.map((bucket) => {
          const pct = axisMax > 0 && bucket.value > 0 ? Math.max(3, Math.min(100, (bucket.value / axisMax) * 100)) : 0;
          const labelVal = bucket.value > 0 ? `₹${Math.round(bucket.value)}` : "";
          return `<div class="bar-col" title="${bucket.label} · ${money(bucket.value)}">
            <div class="bar-stage">
              <div class="bar-pill ${bucket.value > 0 ? "" : "zero"}" style="${bucket.value > 0 ? `height:${pct.toFixed(2)}%` : ""}">
                ${labelVal ? `<span class="bar-val">${esc(labelVal)}</span>` : ""}
              </div>
            </div>
            <span class="bar-time">${bucket.label}</span>
          </div>`;
        }).join("")}</div>
      </div>
    </div>
    <div class="x-axis-title">Date / period</div>
  </div>`;
}

function formatOrderTime(rawDate) {
  const dt = new Date(rawDate);
  if (Number.isNaN(dt.getTime())) return String(rawDate || "—");
  const today = new Date();
  const sameDay = dt.toDateString() === today.toDateString();
  return sameDay
    ? dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : dt.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function summarizeOrderItems(order) {
  const parts = (order.items || []).map((item) => `${item.quantity || item.qty || 1}x ${item.name}`);
  return parts.join(", ") || "—";
}

function recentOrderTable(orders) {
  if (!orders.length) return '<div class="empty-state">No orders placed yet.</div>';
  return `<div class="table-scroll"><table class="data-table">
    <thead><tr><th>Order</th><th>Time</th><th>Items</th><th>Bill</th><th>Status</th><th>Action</th></tr></thead>
    <tbody>${orders.map((order) => `<tr>
      <td><strong>${esc(order.id)}</strong></td>
      <td>${esc(formatOrderTime(order.createdAt || order.date))}</td>
      <td>${esc(summarizeOrderItems(order))}</td>
      <td><strong>${money(order.grandTotal)}</strong></td>
      <td><span class="badge ${order.status === "Cancelled" ? "badge-danger" : "badge-success"}">${esc(order.status)}</span></td>
      <td><button class="action-button" type="button" data-bill="${esc(order.id)}">View Bill</button></td>
    </tr>`).join("")}</tbody>
  </table></div>`;
}

function orderTable(orders) {
  if (!orders.length) return '<div class="empty-state">No orders yet.</div>';
  return `<div class="table-scroll"><table class="data-table">
    <thead><tr><th>Order</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead>
    <tbody>${orders.map((order) => `<tr>
      <td><strong>${esc(order.id)}</strong></td>
      <td>${esc(new Date(order.createdAt || order.date).toLocaleString())}</td>
      <td>${esc(summarizeOrderItems(order))}</td>
      <td><strong>${money(order.grandTotal)}</strong></td>
      <td><span class="badge ${order.status === "Cancelled" ? "badge-danger" : "badge-success"}">${esc(order.status)}</span></td>
      <td><button class="action-button" type="button" data-bill="${esc(order.id)}">View Bill</button>${order.status !== "Cancelled" ? `<button class="action-button danger" type="button" data-cancel="${esc(order.id)}">Cancel</button>` : ""}</td>
    </tr>`).join("")}</tbody>
  </table></div>`;
}

function lowStockTable(items) {
  return `<div class="table-scroll"><table class="data-table">
    <thead><tr><th>Item</th><th>Category</th><th>Remaining</th></tr></thead>
    <tbody>${items.map((item) => `<tr>
      <td><strong>${esc(item.name)}</strong></td>
      <td>${esc(item.category || "General")}</td>
      <td><span class="badge ${item.stock <= 0 ? "badge-danger" : "badge-warning"}">${item.stock <= 0 ? "Out of stock" : "Low stock"} · ${item.stock}</span></td>
    </tr>`).join("")}</tbody>
  </table></div>`;
}

function renderDashboard() {
  const revenue = activeOrders().reduce((sum, order) => sum + Number(order.grandTotal || 0), 0);
  const lowStock = (state.summary?.menu || []).filter((item) => typeof item.stock === "number" && item.stock <= 5);
  const recent = allOrders().slice(0, 6);

  return `
    <div class="section-heading">
      <div>
        <h2>Dashboard</h2>
        <p>Ordering &amp; Billing Overview</p>
      </div>
      <div class="heading-meta">${money(revenue)} total revenue</div>
    </div>
    ${renderMetricGrid()}
    <div class="dashboard-grid">
      <article class="panel">
        <div class="panel-head">
          <h3 class="panel-title">
            <svg class="icon-green" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><path d="M17 7h4v4"/></svg>
            <span>Sales overview</span>
          </h3>
          <button class="panel-link-btn" type="button" data-go="Sales">Open Sales →</button>
        </div>
        ${renderRevenueChart()}
      </article>
      <article class="panel">
        <div class="panel-head">
          <h3 class="panel-title">
            <svg class="icon-amber" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/></svg>
            <span>Low-stock food items</span>
          </h3>
          <button class="panel-link-btn" type="button" data-go="Inventory">Inventory →</button>
        </div>
        ${lowStock.length ? lowStockTable(lowStock) : `
          <div class="healthy-box">
            <div class="healthy-title">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
              <span>Stock levels healthy</span>
            </div>
            <p>No food items are currently below low-stock thresholds.</p>
          </div>`}
      </article>
    </div>
    <article class="panel">
      <div class="panel-head">
        <h3 class="panel-title">
          <svg class="icon-green" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
          <span>Recent orders</span>
        </h3>
        <button class="panel-link-btn" type="button" data-go="Sales">View all in Sales →</button>
      </div>
      ${recentOrderTable(recent)}
    </article>`;
}

function extractMenuItems() {
  if (state.activeMenu?.itemsByCategory) {
    const seen = new Set();
    const items = [];
    Object.values(state.activeMenu.itemsByCategory).forEach((list) => {
      (list || []).forEach((item) => {
        if (!seen.has(item.id)) { seen.add(item.id); items.push(item); }
      });
    });
    if (items.length) return items;
  }
  return state.summary?.menu || [];
}

function getAllCategoryNames(items = []) {
  const seen = new Set();
  const list = [];
  [...items.map((i) => i.category), ...DEFAULT_CATEGORIES].forEach((cat) => {
    const clean = String(cat || "").trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    list.push(clean);
  });
  return list;
}

function dietMeta(foodType) {
  const norm = String(foodType || "General").trim().toLowerCase();
  if (norm === "veg") return { label: "Veg", cls: "veg" };
  if (norm === "non-veg" || norm === "nonveg") return { label: "Non-Veg", cls: "nonveg" };
  return { label: "General", cls: "general" };
}

function renderDietBadge(foodType) {
  const meta = dietMeta(foodType);
  return `<span class="diet-chip ${meta.cls}"><span class="diet-square" aria-hidden="true"></span>${esc(meta.label)}</span>`;
}

function stockBadgeClass(stock) {
  if (typeof stock !== "number") return "ok";
  if (stock <= 0) return "out";
  if (stock <= 5) return "low";
  return "ok";
}

function renderMenuCardsHtml() {
  const allItems = extractMenuItems();
  const search = state.menuSearch.trim().toLowerCase();
  const catFilter = state.menuCategoryFilter;
  const items = allItems.filter((item) => {
    const matchCat = catFilter === "All" || String(item.category || "General").toLowerCase() === catFilter.toLowerCase();
    if (!matchCat) return false;
    if (!search) return true;
    return [item.name, item.category, item.foodType, item.description]
      .some((val) => String(val || "").toLowerCase().includes(search));
  });

  if (!items.length) {
    return `<div class="empty-state">${allItems.length ? "No menu items match your search or category filter." : "No menu items yet. Click + Add New Item to create one."}</div>`;
  }

  const fallback = placeholderImg("🍽️");
  const editIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  const trashIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>';

  return `<div class="menu-grid">${items.map((item) => {
    const imgSrc = item.image && String(item.image).trim() ? String(item.image).trim() : fallback;
    const stockText = typeof item.stock === "number" ? `Stock: ${item.stock}` : "Untracked";
    return `<article class="menu-card">
      <div class="menu-card-top">
        <img class="menu-card-thumb" src="${esc(imgSrc)}" alt="${esc(item.name)}" onerror="this.onerror=null;this.src='${esc(fallback)}'">
        <div class="menu-card-info">
          <div class="menu-card-title-row">
            ${renderDietBadge(item.foodType)}
            <h3 title="${esc(item.name)}">${esc(item.name)}</h3>
          </div>
          <div class="menu-card-meta">
            <span class="cat-pill">${esc(item.category || "General")}</span>
            <span class="price-text">${money(item.price)}</span>
            <span class="stock-pill ${stockBadgeClass(item.stock)}">${esc(stockText)}</span>
          </div>
        </div>
      </div>
      <div class="menu-card-actions">
        <button class="btn-card-edit" type="button" data-edit-menu="${esc(item.id)}">${editIcon}<span>Edit</span></button>
        <button class="btn-card-delete" type="button" data-delete-menu="${esc(item.id)}">${trashIcon}<span>Delete</span></button>
      </div>
    </article>`;
  }).join("")}</div>`;
}

function renderConfigItemsListHtml() {
  const allItems = extractMenuItems();
  const catLower = String(state.editorCategory || "General").trim().toLowerCase();
  const dietLower = dietMeta(state.editorDiet).label.toLowerCase();
  const matching = allItems.filter((item) =>
    String(item.category || "General").trim().toLowerCase() === catLower
    && dietMeta(item.foodType).label.toLowerCase() === dietLower,
  );
  const fallback = placeholderImg("🍽️");
  const editIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  const trashIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>';

  return {
    count: matching.length,
    html: matching.length ? matching.map((item) => {
      const imgSrc = item.image && String(item.image).trim() ? String(item.image).trim() : fallback;
      const isEditing = state.editingItemId === item.id;
      return `<article class="config-item-row ${isEditing ? "editing" : ""}">
        <div class="config-item-left">
          <img src="${esc(imgSrc)}" alt="${esc(item.name)}" onerror="this.onerror=null;this.src='${esc(fallback)}'">
          <div>
            <strong>${esc(item.name)}</strong>
            <div class="config-item-sub">
              <span>${money(item.price)}</span>
              <span class="stock-ok">Stock: ${item.stock ?? "—"}</span>
            </div>
          </div>
        </div>
        <div class="config-item-actions">
          ${renderDietBadge(item.foodType)}
          <button class="btn-card-edit" type="button" data-edit-menu="${esc(item.id)}">${editIcon}<span>Edit</span></button>
          <button class="icon-trash-btn" type="button" data-delete-menu="${esc(item.id)}" aria-label="Delete ${esc(item.name)}">${trashIcon}</button>
        </div>
      </article>`;
    }).join("") : '<div class="empty-state">No items in this category &amp; diet yet. Use the form on the left to add one.</div>',
  };
}

function getBuilderSections() {
  const sections = state.activeMenu?.sections;
  return Array.isArray(sections) && sections.length ? sections : DEFAULT_SECTIONS;
}

function isCategoryConfigured(category, diet = null) {
  const catLower = String(category || "").trim().toLowerCase();
  const items = extractMenuItems();
  return items.some((item) => {
    if (String(item.category || "General").trim().toLowerCase() !== catLower) return false;
    if (!diet) return true;
    return dietMeta(item.foodType).label.toLowerCase() === dietMeta(diet).label.toLowerCase();
  });
}

function renderChooseCategoryCard({ standalone = false } = {}) {
  const sections = getBuilderSections();
  const activeSec = state.builderSection || "ALL";
  const shownSections = activeSec === "ALL"
    ? sections
    : sections.filter((s) => s.title === activeSec);
  const itemsCount = extractMenuItems().length;

  return `
    <div class="builder-shell-card">
      ${standalone ? "" : `
        <div class="config-head" style="margin-bottom:14px">
          <button class="back-circle-btn" type="button" data-menu-back aria-label="Back to Menu Change"><svg viewBox="0 0 24 24"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg></button>
          <div class="config-title-block">
            <span class="menu-eyebrow" style="margin-bottom:2px">MENU BUILDER</span>
            <h3>Choose category</h3>
          </div>
        </div>`}
      ${standalone ? '<span class="menu-eyebrow">MENU BUILDER</span><h2 class="builder-choose-title">Choose category</h2>' : ""}

      <div class="builder-section-tabs" role="tablist">
        ${sections.map((sec) => `<button type="button" class="builder-sec-tab ${activeSec === sec.title ? "active" : ""}" data-builder-section="${esc(sec.title)}">${esc(sec.title)}</button>`).join("")}
      </div>

      ${shownSections.map((sec) => `
        <div class="builder-section-group">
          <div class="builder-section-head">
            <h3>${esc(sec.title)}</h3>
            <span>${esc(sec.helperText || "")}</span>
          </div>
          <div class="builder-cat-grid">
            ${(sec.categories || []).map((cat) => {
              const configured = isCategoryConfigured(cat);
              if (sec.supportsDiet) {
                return `<div class="builder-cat-card">
                  <div class="builder-cat-name">${esc(cat)}</div>
                  <div class="builder-diet-row">
                    <button type="button" class="diet-pick-btn veg" data-open-cat-config data-cat="${esc(cat)}" data-diet="Veg"><span class="diet-square" aria-hidden="true"></span>Veg</button>
                    <button type="button" class="diet-pick-btn nonveg" data-open-cat-config data-cat="${esc(cat)}" data-diet="Non-Veg"><span class="diet-square" aria-hidden="true"></span>Non-Veg</button>
                  </div>
                  ${configured ? '<span class="configured-mark">✓ Configured</span>' : ""}
                </div>`;
              }
              return `<button type="button" class="builder-cat-card clickable" data-open-cat-config data-cat="${esc(cat)}" data-diet="General">
                <div class="builder-cat-name">${esc(cat)}</div>
                <span style="font-size:11px;color:var(--muted)">${esc(sec.helperText || "Select to add items")}</span>
                ${configured ? '<span class="configured-mark">✓ Configured</span>' : ""}
              </button>`;
            }).join("")}
          </div>
        </div>`).join("")}

      ${standalone ? `
        <div class="builder-footer">
          <span style="font-size:12px;color:var(--muted)">${itemsCount} food ${itemsCount === 1 ? "item" : "items"} configured so far</span>
          <button type="button" class="btn-forest" data-finish-onboarding>Continue to Dashboard →</button>
        </div>` : ""}
    </div>`;
}

function renderMenuEditor({ standalone = false } = {}) {
  const allItems = extractMenuItems();
  const categories = getAllCategoryNames(allItems);
  const draft = state.editorDraft;
  const listData = renderConfigItemsListHtml();
  const dietInfo = dietMeta(state.editorDiet);
  const hasImage = Boolean(draft.image && String(draft.image).trim());
  const isEditing = Boolean(state.editingItemId);
  const uploadIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/></svg>';

  const cardHtml = `
    <div class="category-config-card">
      <div class="config-head">
        <button class="back-circle-btn" type="button" data-config-back aria-label="Back"><svg viewBox="0 0 24 24"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg></button>
        <div class="config-title-block">
          <span class="menu-eyebrow" style="margin-bottom:2px">CATEGORY CONFIGURATION</span>
          <h3 id="configCategoryHeading">${esc(state.editorCategory || "General")}</h3>
          <div id="configDietHeading">${renderDietBadge(state.editorDiet)}</div>
        </div>
      </div>

      <div class="category-config-grid">
        <form id="categoryItemForm">
          <h4 class="config-col-title">${isEditing ? "Edit Menu Item" : "Add Menu Item"}</h4>
          <div class="config-field">
            <label for="cfgItemName">ITEM NAME *</label>
            <input id="cfgItemName" name="name" required value="${esc(draft.name)}" placeholder="Enter item name">
          </div>
          ${standalone ? `
            <input type="hidden" name="category" value="${esc(draft.category || state.editorCategory)}">
            <input type="hidden" name="foodType" value="${esc(draft.foodType || state.editorDiet)}">
          ` : `
          <div class="config-field-row">
            <div class="config-field">
              <label for="cfgItemCategory">CATEGORY *</label>
              <input id="cfgItemCategory" name="category" list="categorySuggestions" required value="${esc(draft.category)}" placeholder="e.g. Biryani">
              <datalist id="categorySuggestions">${categories.map((cat) => `<option value="${esc(cat)}"></option>`).join("")}</datalist>
            </div>
            <div class="config-field">
              <label for="cfgItemDiet">DIET TYPE</label>
              <select id="cfgItemDiet" name="foodType">
                <option value="Veg" ${dietMeta(draft.foodType).label === "Veg" ? "selected" : ""}>Veg</option>
                <option value="Non-Veg" ${dietMeta(draft.foodType).label === "Non-Veg" ? "selected" : ""}>Non-Veg</option>
                <option value="General" ${dietMeta(draft.foodType).label === "General" ? "selected" : ""}>General</option>
              </select>
            </div>
          </div>`}
          <div class="config-field">
            <label for="cfgItemPrice">PRICE *</label>
            <input id="cfgItemPrice" name="price" type="number" min="0" step="0.01" required value="${esc(draft.price)}" placeholder="e.g. ₹220">
          </div>
          <div class="config-field">
            <label for="cfgItemStock">STOCK</label>
            <input id="cfgItemStock" name="stock" type="number" min="0" step="1" value="${esc(draft.stock)}" placeholder="Enter whole number (e.g. 0, 10, 50, 200)">
          </div>
          <div class="config-field">
            <label>FOOD IMAGE (OPTIONAL)</label>
            <input type="file" id="menuImageFileInput" accept="image/*" hidden>
            <button type="button" class="upload-box-btn" id="triggerImageUpload">${uploadIcon}<span>${hasImage ? "Change image" : "Upload image"}</span></button>
            ${hasImage ? `<div class="image-preview-row" id="editorImagePreview">
              <img src="${esc(draft.image)}" alt="Food preview">
              <button type="button" class="remove-img-btn" id="removeMenuImageBtn">✕ Remove image</button>
            </div>` : ""}
          </div>
          <div class="config-form-actions">
            <button type="submit" class="btn-dark">${isEditing ? "✓ SAVE" : "+ ADD"}</button>
            ${isEditing ? '<button type="button" class="btn-cancel-outline" id="cancelEditorFormBtn">CANCEL</button>' : ""}
          </div>
        </form>

        <div>
          <div class="config-list-head">
            <span id="configListTitle">${esc(state.editorCategory.toUpperCase())} - ${esc(dietInfo.label.toUpperCase())} ITEMS</span>
            <span id="configListCount">${listData.count} ${listData.count === 1 ? "item" : "items"}</span>
          </div>
          <div class="config-items-list" id="configItemsList">${listData.html}</div>
        </div>
      </div>

      <div class="config-footer">
        <button type="button" class="btn-dark" data-config-back>✓ CONFIRM</button>
      </div>
    </div>`;

  if (standalone) return cardHtml;
  return `<span class="menu-eyebrow">MENU BUILDER</span><h2 class="menu-page-title">Menu Change</h2>${cardHtml}`;
}

function renderCategoriesPicker() {
  return `
    <span class="menu-eyebrow">MENU BUILDER</span>
    <h2 class="menu-page-title">Menu Change</h2>
    ${renderChooseCategoryCard({ standalone: false })}`;
}

function categorySupportsDiet(categoryName) {
  const clean = String(categoryName || "").trim().toLowerCase();
  const sections = getBuilderSections();
  const found = sections.find((sec) => (sec.categories || []).some((c) => c.toLowerCase() === clean));
  return found ? Boolean(found.supportsDiet) : true;
}

function renderAddModalFoodTypes(categoryName, selectedDiet) {
  if (categorySupportsDiet(categoryName)) {
    const val = selectedDiet === "Non-Veg" ? "Non-Veg" : "Veg";
    return `
      <option value="Veg" ${val === "Veg" ? "selected" : ""}>Veg</option>
      <option value="Non-Veg" ${val === "Non-Veg" ? "selected" : ""}>Non-Veg</option>`;
  }
  return '<option value="General" selected>General</option>';
}

function renderMenu() {
  if (state.menuView === "editor") return renderMenuEditor({ standalone: false });
  if (state.menuView === "categories") return renderCategoriesPicker();

  const items = extractMenuItems();
  const brandName = state.owner?.restaurantName || state.summary?.restaurantName || "Smart Canteen";
  const categories = Array.from(new Set(items.map((item) => String(item.category || "General").trim()).filter(Boolean)));
  const modalCategories = getAllCategoryNames(items);
  const selectedModalCat = state.addModalCategory || modalCategories[0] || "Biryani";
  const selectedModalDiet = categorySupportsDiet(selectedModalCat)
    ? (state.addModalDiet === "Non-Veg" ? "Non-Veg" : "Veg")
    : "General";
  const plusIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const gearIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/></svg>';

  return `
    <span class="menu-eyebrow">MENU BUILDER</span>
    <h2 class="menu-page-title">Menu Change</h2>
    <div class="menu-stage-body">
      <div class="menu-subhead">
        <div>
          <h3>${esc(brandName)} Menu</h3>
          <p>${items.length} food ${items.length === 1 ? "item" : "items"} · Historical bills stay unchanged when prices are edited</p>
        </div>
        <div class="menu-header-actions">
          <button class="btn-forest" type="button" data-open-add>${plusIcon}<span>Add New Item</span></button>
          <button class="btn-glass-pill" type="button" data-open-categories>${gearIcon}<span>Categories</span></button>
        </div>
      </div>
      <div class="menu-toolbar">
        <input id="menuSearchInput" class="menu-search-input" type="search" value="${esc(state.menuSearch)}" placeholder="Search menu items..." aria-label="Search menu items">
        <select id="categoryFilterSelect" class="menu-cat-select" aria-label="Filter by category">
          <option value="All" ${state.menuCategoryFilter === "All" ? "selected" : ""}>All Categories</option>
          ${categories.map((cat) => `<option value="${esc(cat)}" ${state.menuCategoryFilter === cat ? "selected" : ""}>${esc(cat)}</option>`).join("")}
        </select>
      </div>
      <div id="menuCardsContainer">${renderMenuCardsHtml()}</div>

      <div class="add-modal-backdrop" id="addFoodModalBackdrop" ${state.showAddModal ? "" : "hidden"}>
        <form class="add-modal-dialog" id="addFoodStepForm" role="dialog" aria-modal="true" aria-labelledby="addFoodModalTitle">
          <div class="add-modal-head">
            <h3 id="addFoodModalTitle">Add new food item</h3>
            <button type="button" class="add-modal-close" data-close-add-modal aria-label="Close">×</button>
          </div>
          <div class="add-modal-field">
            <label for="addModalCategorySelect">Category</label>
            <select id="addModalCategorySelect" name="category">
              ${modalCategories.map((cat) => `<option value="${esc(cat)}" ${cat === selectedModalCat ? "selected" : ""}>${esc(cat)}</option>`).join("")}
            </select>
          </div>
          <div class="add-modal-field">
            <label for="addModalFoodTypeSelect">Food Type</label>
            <select id="addModalFoodTypeSelect" name="foodType">
              ${renderAddModalFoodTypes(selectedModalCat, selectedModalDiet)}
            </select>
          </div>
          <div class="add-modal-actions">
            <button type="button" class="add-modal-cancel" data-close-add-modal>Cancel</button>
            <button type="submit" class="btn-forest">Continue</button>
          </div>
        </form>
      </div>
    </div>`;
}

function openCategoryEditor({ category = "Biryani", foodType = "Veg", item = null } = {}) {
  const cleanCat = String(category || "General").trim() || "General";
  const cleanDiet = dietMeta(foodType).label;
  state.editorCategory = cleanCat;
  state.editorDiet = cleanDiet;
  if (item) {
    state.editingItemId = item.id;
    state.editorDraft = {
      name: String(item.name || ""),
      category: String(item.category || cleanCat),
      foodType: dietMeta(item.foodType || cleanDiet).label,
      price: String(item.price ?? ""),
      stock: String(typeof item.stock === "number" ? item.stock : 0),
      description: String(item.description || ""),
      image: String(item.image || ""),
    };
  } else {
    state.editingItemId = null;
    state.editorDraft = {
      name: "",
      category: cleanCat,
      foodType: cleanDiet,
      price: "",
      stock: "",
      description: "",
      image: "",
    };
  }

  if (state.stage === "onboarding") {
    state.onboardingView = "config";
    renderOnboardingStage();
  } else {
    state.menuView = "editor";
    renderSection("Menu Change");
  }
}

function resizeImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        const maxSide = 480;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) { resolve(dataUrl); return; }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

async function saveEditorItem(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  const name = String(data.name || "").trim();
  const category = String(data.category || state.editorCategory || "General").trim() || "General";
  const foodType = dietMeta(data.foodType || state.editorDiet).label;
  const price = Number(data.price);
  const rawStock = data.stock === "" ? 0 : Number(data.stock);
  const stock = Number.isFinite(rawStock) && rawStock >= 0 ? Math.floor(rawStock) : -1;
  const image = String(state.editorDraft.image || "");

  if (!name || !category || !Number.isFinite(price) || price < 0) {
    throw new Error("Enter a valid item name, category, and non-negative price.");
  }
  if (stock < 0) {
    throw new Error("Enter a valid non-negative stock quantity.");
  }

  if (state.editingItemId) {
    const id = state.editingItemId;
    if (state.activeMenu) {
      const menu = state.activeMenu;
      const itemsByCategory = JSON.parse(JSON.stringify(menu.itemsByCategory || {}));
      let oldItem = null;
      for (const [k, list] of Object.entries(itemsByCategory)) {
        const idx = (list || []).findIndex((item) => item.id === id);
        if (idx >= 0) {
          oldItem = list[idx];
          itemsByCategory[k] = list.filter((item) => item.id !== id);
          break;
        }
      }
      const nextKey = `${category}-${foodType === "General" ? "General" : foodType}`;
      const updatedEntry = {
        ...(oldItem || { id }),
        id,
        name,
        category,
        foodType,
        price,
        stock,
        initialStock: stock,
        trackedStock: true,
        image,
      };
      itemsByCategory[nextKey] = [...(itemsByCategory[nextKey] || []), updatedEntry];
      const result = await request(`/api/menus/${encodeURIComponent(menu.id)}`, {
        method: "PUT",
        body: JSON.stringify({ ...menu, itemsByCategory, setActive: true }),
      });
      state.activeMenu = result.menu;
    } else {
      await request(`/api/items/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ name, category, foodType, price, stock, image }),
      });
    }
    showToast("Menu item updated.");
  } else {
    if (state.activeMenu) {
      const menu = state.activeMenu;
      const key = `${category}-${foodType === "General" ? "General" : foodType}`;
      const itemsByCategory = JSON.parse(JSON.stringify(menu.itemsByCategory || {}));
      itemsByCategory[key] = [...(itemsByCategory[key] || []), {
        id: `item-${Date.now()}`,
        name,
        category,
        foodType,
        price,
        stock,
        initialStock: stock,
        lowStockThreshold: 5,
        trackedStock: true,
        description: "",
        image,
      }];
      const result = await request(`/api/menus/${encodeURIComponent(menu.id || "main-menu")}`, {
        method: "PUT",
        body: JSON.stringify({ ...menu, itemsByCategory, setActive: true }),
      });
      state.activeMenu = result.menu;
    } else {
      await request("/api/items", {
        method: "POST",
        body: JSON.stringify({ name, category, foodType, price, stock, image }),
      });
    }
    showToast("Food item added.");
  }

  state.editorCategory = category;
  state.editorDiet = foodType;
  state.editingItemId = null;
  state.editorDraft = {
    name: "",
    category,
    foodType,
    price: "",
    stock: "",
    description: "",
    image: "",
  };
  notifyCustomerMenuUpdated("menu-updated");
  await loadData();
}

async function deleteMenuItem(id) {
  if (!confirm("Soft delete this menu item?")) return;
  if (state.activeMenu) {
    const menu = state.activeMenu;
    const itemsByCategory = JSON.parse(JSON.stringify(menu.itemsByCategory || {}));
    for (const [key, list] of Object.entries(itemsByCategory)) {
      itemsByCategory[key] = (list || []).filter((item) => item.id !== id);
    }
    await request(`/api/menus/${encodeURIComponent(menu.id)}`, {
      method: "PUT",
      body: JSON.stringify({ ...menu, itemsByCategory, setActive: true }),
    });
  } else {
    await request(`/api/items/${encodeURIComponent(id)}`, { method: "DELETE" });
  }
  if (state.editingItemId === id) {
    state.editingItemId = null;
    state.editorDraft = {
      name: "",
      category: state.editorCategory,
      foodType: state.editorDiet,
      price: "",
      stock: "0",
      description: "",
      image: "",
    };
  }
  notifyCustomerMenuUpdated("menu-updated");
  showToast("Menu item removed.");
  await loadData();
}

function editMenuItem(id) {
  const item = extractMenuItems().find((entry) => entry.id === id)
    || (state.summary?.menu || []).find((entry) => entry.id === id);
  if (!item) throw new Error("Menu item not found.");
  openCategoryEditor({
    category: item.category || "General",
    foodType: item.foodType || "General",
    item,
  });
}

function salesDateRange() {
  const now = new Date();
  const start = new Date(now);
  const end = new Date(now);
  if (state.salesPeriod === "Today") {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (state.salesPeriod === "This Week") {
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    end.setHours(23, 59, 59, 999);
  } else if (state.salesPeriod === "This Month") {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    end.setMonth(end.getMonth() + 1, 0);
    end.setHours(23, 59, 59, 999);
  } else if (state.salesPeriod === "This Year") {
    start.setMonth(0, 1);
    start.setHours(0, 0, 0, 0);
    end.setMonth(11, 31);
    end.setHours(23, 59, 59, 999);
  } else {
    if (!state.salesStartDate || !state.salesEndDate) return null;
    const customStart = new Date(`${state.salesStartDate}T00:00:00`);
    const customEnd = new Date(`${state.salesEndDate}T23:59:59.999`);
    if (Number.isNaN(customStart.getTime()) || Number.isNaN(customEnd.getTime()) || customStart > customEnd) return null;
    return { start: customStart, end: customEnd };
  }
  return { start, end };
}

function filteredSalesOrders() {
  const range = salesDateRange();
  if (!range) return [];
  return allOrders().filter((order) => {
    const timestamp = new Date(order.createdAt || order.date).getTime();
    return Number.isFinite(timestamp) && timestamp >= range.start.getTime() && timestamp <= range.end.getTime();
  });
}

function salesQuantityRows(orders) {
  const quantities = new Map();
  orders.filter((order) => order.status !== "Cancelled").forEach((order) => {
    (order.items || []).forEach((item) => {
      quantities.set(item.name, (quantities.get(item.name) || 0) + Number(item.quantity || item.qty || 0));
    });
  });
  return [...quantities.entries()].sort((a, b) => b[1] - a[1]);
}

function salesTrendChart(orders) {
  const range = salesDateRange();
  if (!range) return '<div class="sales-empty">Select a valid custom date range to view sales.</div>';
  const days = new Map();
  orders.filter((order) => order.status !== "Cancelled").forEach((order) => {
    const date = new Date(order.createdAt || order.date);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    days.set(key, (days.get(key) || 0) + Number(order.grandTotal || 0));
  });
  const sorted = [...days.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-14);
  if (!sorted.length) return '<div class="sales-empty">No sales data for this period.</div>';
  const max = Math.max(...sorted.map(([, value]) => value), 1);
  return `<div class="sales-trend" role="img" aria-label="Revenue trend for selected period">${sorted.map(([date, value]) => `
    <div class="sales-trend-day" title="${date}: ${money(value)}">
      <span class="sales-trend-value">${money(value)}</span>
      <div class="sales-trend-bar" style="height:${Math.max(4, value / max * 140)}px"></div>
      <span class="sales-trend-label">${new Date(`${date}T00:00:00`).toLocaleDateString([], { month: "short", day: "numeric" })}</span>
    </div>`).join("")}</div>`;
}

function itemSalesPanel(orders) {
  const rows = salesQuantityRows(orders);
  if (!rows.length) return '<div class="sales-empty sales-item-empty">No item sales recorded in this period.</div>';
  return `<div class="sales-item-list">${rows.slice(0, 8).map(([name, quantity], index) => `
    <div class="sales-item-row"><span class="sales-rank">${index + 1}</span><strong>${esc(name)}</strong><span>${quantity} sold</span></div>
  `).join("")}</div>`;
}

function salesSummaryCards(orders) {
  const valid = orders.filter((order) => order.status !== "Cancelled");
  const completed = valid.filter((order) => order.status === "Completed");
  const cancelled = orders.filter((order) => order.status === "Cancelled");
  const revenue = valid.reduce((sum, order) => sum + Number(order.grandTotal || 0), 0);
  const cancelledTotal = cancelled.reduce((sum, order) => sum + Number(order.grandTotal || 0), 0);
  const top = salesQuantityRows(orders)[0];
  return `<div class="sales-summary-grid">
    <article class="sales-summary-card green"><div class="sales-card-caption"><span>TOTAL REVENUE</span><b>Valid Orders</b></div><strong>${money(revenue)}</strong><p>From ${valid.length} non-cancelled orders</p></article>
    <article class="sales-summary-card green"><div class="sales-card-caption"><span>SUCCESSFUL ORDERS</span><b>Completed</b></div><strong>${completed.length}</strong><p>${money(completed.reduce((sum, order) => sum + Number(order.grandTotal || 0), 0))} settled · ${valid.length - completed.length} active/done</p></article>
    <article class="sales-summary-card red"><div class="sales-card-caption"><span>CANCELLED ORDERS</span><b>Excluded</b></div><strong>${cancelled.length}</strong><p>${money(cancelledTotal)} voided (excluded from sales)</p></article>
    <article class="sales-summary-card amber"><div class="sales-card-caption"><span>MOST SOLD ITEM</span><b>By Qty</b></div><strong>${esc(top?.[0] || "—")}</strong><p>${top ? `${top[1]} units sold` : "No sales recorded"}</p></article>
  </div>`;
}

function salesOrderHistory(orders) {
  const sortedOrders = [...orders].sort((a, b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date));
  return `<article class="panel sales-history-panel">
    <div class="sales-panel-heading"><div><h3>Order History &amp; Bills</h3><p>Showing all orders for this period</p></div><div><strong>${sortedOrders.length} records found</strong></div></div>
    ${sortedOrders.length ? orderTable(sortedOrders) : '<div class="sales-empty sales-history-empty">No order records found for the selected time range.</div>'}
  </article>`;
}

function renderSales() {
  const orders = filteredSalesOrders();
  const range = salesDateRange();
  const validCustom = state.salesPeriod !== "Custom Range" || Boolean(range);
  const periodOptions = ["Today", "This Week", "This Month", "This Year", "Custom Range"];
  const tabs = ["Sales Overview", "Order Management", "Item-Wise Sales", "Sales Charts"];
  const activeTab = state.salesTab;
  const tabContent = activeTab === "Order Management"
    ? `<article class="panel sales-tab-panel"><div class="sales-panel-heading"><div><h3>Order Management</h3><p>View bills, statuses, and cancel eligible orders</p></div><strong>${orders.length} total orders</strong></div>${orders.length ? orderTable([...orders].sort((a,b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date))) : '<div class="sales-empty">No orders found for this period.</div>'}</article>`
    : activeTab === "Item-Wise Sales"
      ? `<article class="panel sales-tab-panel"><div class="sales-panel-heading"><div><h3>Item-Wise Quantity Sold</h3><p>Cancelled orders are excluded · ranked by quantity</p></div></div>${itemSalesPanel(orders)}</article>`
      : activeTab === "Sales Charts"
        ? `<div class="sales-chart-grid"><article class="panel"><div class="sales-panel-heading"><div><h3>Sales Trend</h3><p>Revenue by day · cancelled orders excluded</p></div></div>${salesTrendChart(orders)}</article><article class="panel"><div class="sales-panel-heading"><div><h3>Item-Wise Quantity Sold</h3><p>Top food items for selected period</p></div></div>${itemSalesPanel(orders)}</article></div>`
        : `<div class="sales-summary-grid-wrap">${salesSummaryCards(orders)}<div class="sales-overview-grid">
            <article class="panel sales-trend-panel"><div class="sales-panel-heading"><div><h3>Sales Trend</h3><p>${range ? `${state.salesPeriod} · Revenue excluding cancelled orders` : "Select valid custom dates"}</p></div><strong>Total: ${money(orders.filter((order) => order.status !== "Cancelled").reduce((sum, order) => sum + Number(order.grandTotal || 0), 0))}</strong></div>${validCustom ? salesTrendChart(orders) : '<div class="sales-empty">Select a valid custom date range to view sales.</div>'}</article>
            <article class="panel sales-items-panel"><div class="sales-panel-heading"><div><h3>Item-Wise Quantity Sold</h3><p>Top food items (cancelled orders excluded)</p></div><button type="button" class="sales-text-button" data-sales-tab="Item-Wise Sales">View all →</button></div>${itemSalesPanel(orders)}<div class="sales-billing-note"><strong>ⓘ Billing Note</strong><p>Historical bills retain the item prices stored at order time. Coupon discounts and tax breakdowns are shown in each bill.</p></div></article>
          </div>${salesOrderHistory(orders)}</div>`;

  return `<div class="sales-page">
    <div class="sales-toolbar">
      <div><h2>Sales</h2><p>Revenue, item-wise sales, order history, and bill management (cancelled orders excluded)</p></div>
      <div class="sales-controls">
        <div class="sales-periods" role="group" aria-label="Sales date range">${periodOptions.map((option) => `<button type="button" class="sales-period ${state.salesPeriod === option ? "active" : ""}" data-sales-period="${option}">${option}</button>`).join("")}</div>
        <label class="visually-hidden" for="salesStartDate">Start date</label><input id="salesStartDate" type="date" value="${esc(state.salesStartDate)}" aria-label="Start date">
        <span class="sales-date-separator">–</span>
        <label class="visually-hidden" for="salesEndDate">End date</label><input id="salesEndDate" type="date" value="${esc(state.salesEndDate)}" aria-label="End date">
        <button type="button" class="sales-export-button" data-export-sales>⇩ Export CSV</button>
      </div>
    </div>
    <div class="sales-tab-row"><div class="sales-tabs" role="tablist">${tabs.map((tab) => `<button type="button" class="sales-tab ${activeTab === tab ? "active" : ""}" role="tab" aria-selected="${activeTab === tab}" data-sales-tab="${tab}">${tab}</button>`).join("")}</div>
      <span class="sales-period-count">${range ? `${orders.length} total orders` : "Select valid custom dates"}</span>
    </div>
    ${tabContent}
  </div>`;
}

function exportSalesCsv() {
  const headers = [
    "Order ID", "Date", "Status", "Items", "Quantity", "Subtotal",
    "Combo Discount", "Coupon", "Coupon Discount", "GST", "Total",
    "Payment Method", "Payment Status",
  ];
  const rows = filteredSalesOrders().map((order) => [
    order.id,
    new Date(order.createdAt || order.date).toLocaleString(),
    order.status,
    summarizeOrderItems(order),
    order.totalQty || (order.items || []).reduce((sum, item) => sum + Number(item.quantity || item.qty || 0), 0),
    order.subtotal,
    order.comboDiscount || 0,
    order.couponCode || "",
    order.discount || 0,
    order.gst || 0,
    order.grandTotal || 0,
    order.paymentMethod || "",
    order.paymentStatus || "",
  ]);
  const escapeCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const csv = [headers, ...rows].map((row) => row.map(escapeCell).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `canteen-sales-${state.salesPeriod.toLowerCase().replace(/\s+/g, "-")}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function getInventoryStatus(item) {
  if (typeof item.stock !== "number") return { label: "Untracked", cls: "badge-neutral", key: "Untracked" };
  if (item.stock <= 0) return { label: "Out of Stock", cls: "badge-danger", key: "Out of Stock" };
  if (item.stock <= 5) return { label: "Low Stock", cls: "badge-warning", key: "Low Stock" };
  return { label: "In Stock", cls: "badge-success", key: "In Stock" };
}

function renderInventoryRowsHtml() {
  const items = state.summary?.menu || [];
  const search = state.inventorySearch.trim().toLowerCase();
  const statusFilter = state.inventoryFilter;
  const filtered = items.filter((item) => {
    const status = getInventoryStatus(item);
    if (statusFilter !== "All" && status.key !== statusFilter) return false;
    if (!search) return true;
    return [item.name, item.category, item.foodType].some((v) => String(v || "").toLowerCase().includes(search));
  });

  if (!filtered.length) {
    return `<tr><td colspan="5"><div class="empty-state">${items.length ? "No food items match your filter." : "No inventory items yet."}</div></td></tr>`;
  }

  const fallback = placeholderImg("🍽️");
  const restockIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>';

  return filtered.map((item) => {
    const status = getInventoryStatus(item);
    const imgSrc = item.image && String(item.image).trim() ? String(item.image).trim() : fallback;
    return `<tr>
      <td>
        <div class="inv-food-cell">
          <img class="inv-food-thumb" src="${esc(imgSrc)}" alt="${esc(item.name)}" onerror="this.onerror=null;this.src='${esc(fallback)}'">
          <div>
            <div class="inv-food-title">
              ${renderDietBadge(item.foodType)}
              <strong>${esc(item.name)}</strong>
            </div>
            <div class="inv-food-price">${money(item.price)}</div>
          </div>
        </div>
      </td>
      <td>${esc(item.category || "General")}</td>
      <td><strong>${typeof item.stock === "number" ? item.stock : "—"}</strong></td>
      <td><span class="badge ${status.cls}">${status.label}</span></td>
      <td>${typeof item.stock === "number" ? `<div class="stock-row">
        <input class="stock-input" type="number" min="0" value="${item.stock}" data-stock-id="${esc(item.id)}" aria-label="${esc(item.name)} stock">
        <button class="action-button inv-update-btn" type="button" data-update-stock="${esc(item.id)}">Update</button>
        <button class="btn-restock" type="button" data-restock="${esc(item.id)}">${restockIcon}<span>+10 Restock</span></button>
      </div>` : "Not tracked"}</td>
    </tr>`;
  }).join("");
}

function renderInventory() {
  const items = state.summary?.menu || [];
  const tracked = items.filter((item) => typeof item.stock === "number");
  const inStock = tracked.filter((item) => item.stock > 5).length;
  const low = tracked.filter((item) => item.stock > 0 && item.stock <= 5).length;
  const out = tracked.filter((item) => item.stock <= 0).length;
  const totalUnits = tracked.reduce((sum, item) => sum + Math.max(0, item.stock), 0);
  const alerts = tracked.filter((item) => item.stock <= 5).sort((a, b) => a.stock - b.stock);

  const cards = [
    {
      label: "TOTAL FOOD ITEMS",
      value: String(items.length),
      sub: "From active menu",
      tone: "green",
      icon: '<svg viewBox="0 0 24 24"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4.5 7.8 7.5 4.4 7.5-4.4M12 12.2V21"/></svg>',
    },
    {
      label: "AVAILABLE STOCK",
      value: String(totalUnits),
      sub: `${inStock} items healthy`,
      tone: "blue",
      icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/></svg>',
    },
    {
      label: "LOW-STOCK ITEMS",
      value: String(low),
      sub: "Needs attention",
      tone: "amber",
      icon: '<svg viewBox="0 0 24 24"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/></svg>',
    },
    {
      label: "OUT-OF-STOCK ITEMS",
      value: String(out),
      sub: "Requires restock",
      tone: "red",
      icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/></svg>',
    },
  ];

  const cubeIcon = '<svg class="icon-green" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4.5 7.8 7.5 4.4 7.5-4.4M12 12.2V21"/></svg>';
  const bellIcon = '<svg class="icon-amber" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>';
  const searchIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>';
  const restockIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>';

  return `
    <div class="section-heading">
      <div>
        <h2>Inventory &amp; Stock Alerts</h2>
        <p>Food-wise stock quantities, low-stock alerts, and live MongoDB restock controls</p>
      </div>
      <div class="heading-meta">Synced with MongoDB</div>
    </div>
    <div class="metric-grid">
      ${cards.map((c) => `<article class="metric-card tone-${c.tone}">
        <div class="metric-copy">
          <span class="metric-label">${c.label}</span>
          <strong class="metric-value">${c.value}</strong>
          <span class="metric-sub ${c.tone}">${esc(c.sub)}</span>
        </div>
        <div class="metric-icon ${c.tone}" aria-hidden="true">${c.icon}</div>
      </article>`).join("")}
    </div>
    <div class="inventory-layout">
      <article class="panel">
        <div class="inventory-panel-head">
          <h3 class="panel-title">${cubeIcon}<span>Food-wise Stock Quantities</span></h3>
          <div class="inventory-filters">
            <div class="inv-search-wrap">
              ${searchIcon}
              <input id="inventorySearchInput" class="inv-search-input" type="search" value="${esc(state.inventorySearch)}" placeholder="Search food...">
            </div>
            <select id="inventoryFilterSelect" class="inv-status-select" aria-label="Filter stock status">
              <option value="All" ${state.inventoryFilter === "All" ? "selected" : ""}>All</option>
              <option value="In Stock" ${state.inventoryFilter === "In Stock" ? "selected" : ""}>In Stock</option>
              <option value="Low Stock" ${state.inventoryFilter === "Low Stock" ? "selected" : ""}>Low Stock</option>
              <option value="Out of Stock" ${state.inventoryFilter === "Out of Stock" ? "selected" : ""}>Out of Stock</option>
            </select>
          </div>
        </div>
        <div class="table-scroll"><table class="data-table">
          <thead><tr><th>Food Item</th><th>Category</th><th>Stock</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead>
          <tbody id="inventoryTableBody">${renderInventoryRowsHtml()}</tbody>
        </table></div>
      </article>
      <article class="panel">
        <div class="panel-head">
          <h3 class="panel-title">${bellIcon}<span>Stock Alerts</span></h3>
          <span class="alerts-count">${alerts.length} active</span>
        </div>
        ${alerts.length ? `<div class="alerts-list">${alerts.map((item) => `
          <div class="alert-item-card ${item.stock <= 0 ? "out" : ""}">
            <div class="alert-item-meta">
              <strong>${esc(item.name)}</strong>
              <span>${item.stock <= 0 ? "Out of stock · 0 left" : `Low stock · ${item.stock} left`}</span>
            </div>
            <button class="btn-restock" type="button" data-restock="${esc(item.id)}">${restockIcon}<span>+10</span></button>
          </div>`).join("")}</div>` : `
          <div class="alerts-empty-box">
            All tracked food items are above low-stock thresholds.
          </div>`}
      </article>
    </div>`;
}

function renderSection(section) {
  state.section = section;
  if ($("#sectionTitle")) $("#sectionTitle").textContent = section;
  $$(".nav-item").forEach((button) => {
    const active = button.dataset.section === section;
    button.classList.toggle("active", active);
    active ? button.setAttribute("aria-current", "page") : button.removeAttribute("aria-current");
  });
  $$(".dashboard-section").forEach((panel) => panel.classList.toggle("active", panel.dataset.panel === section));
  const panel = $(`[data-panel="${section}"]`);
  if (!panel) return;
  panel.innerHTML = section === "Dashboard"
    ? renderDashboard()
    : section === "Menu Change"
      ? renderMenu()
      : section === "Sales"
        ? renderSales()
        : renderInventory();
}

function openOrderBill(order) {
  const rows = (order.items || []).map((item) => `<tr><td>${esc(item.name)}</td><td>${item.quantity || item.qty}</td><td>${money(item.price)}</td><td>${money((item.quantity || item.qty) * item.price)}</td></tr>`).join("");
  const paymentLine = order.paymentMethod
    ? `<br>Payment: ${esc(order.paymentMethod)}${order.paymentStatus ? ` · ${esc(order.paymentStatus)}` : ""}${order.paymentRef ? ` (Ref ${esc(order.paymentRef)})` : ""}`
    : "";
  $("#billBody").innerHTML = `<div style="text-align:center;margin-bottom:12px"><strong>HCL Smart Canteen</strong><br>Order ${esc(order.id)}<br>${esc(new Date(order.createdAt || order.date).toLocaleString())}${paymentLine}</div>
    <table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead><tbody>${rows}</tbody></table>
    <table style="margin-top:12px">
      <tr><td>Subtotal</td><td style="text-align:right">${money(order.subtotal)}</td></tr>
      ${order.comboDiscount ? `<tr><td>Combo Savings</td><td style="text-align:right">-${money(order.comboDiscount)}</td></tr>` : ""}
      <tr><td>Coupon Discount${order.couponCode ? ` (${esc(order.couponCode)})` : ""}</td><td style="text-align:right">-${money(order.discount || 0)}</td></tr>
      <tr><td>GST</td><td style="text-align:right">${money(order.gst)}</td></tr>
      <tr><td><strong>Grand Total</strong></td><td style="text-align:right"><strong>${money(order.grandTotal)}</strong></td></tr>
    </table>`;
  $("#billBackdrop").hidden = false;
}

async function cancelOrder(id) {
  if (!confirm(`Cancel order ${id}? Stock will be restored.`)) return;
  await request(`/api/orders/${encodeURIComponent(id)}/cancel`, { method: "PATCH" });
  notifyCustomerMenuUpdated("order-cancelled");
  showToast(`Order ${id} cancelled.`);
  await loadData();
}

async function updateStock(id, restockBy) {
  const input = $(`input[data-stock-id="${CSS.escape(id)}"]`);
  if (!restockBy && (!input || !Number.isFinite(Number(input.value)) || Number(input.value) < 0)) {
    throw new Error("Enter a valid stock quantity.");
  }

  if (state.activeMenu) {
    const payload = restockBy ? { restockBy: 10 } : { stock: Math.floor(Number(input.value)) };
    await request(`/api/inventory/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  } else {
    const currentItem = (state.summary?.menu || []).find((item) => item.id === id);
    const currentStock = typeof currentItem?.stock === "number" ? currentItem.stock : 0;
    const nextStock = restockBy ? currentStock + 10 : Math.floor(Number(input.value));
    await request(`/api/items/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ stock: nextStock }),
    });
  }

  notifyCustomerMenuUpdated("stock-updated");
  showToast("Stock updated.");
  await loadData();
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function rerenderActiveMenuHost() {
  if (state.stage === "onboarding") {
    renderOnboardingStage();
  } else {
    renderSection("Menu Change");
  }
}

async function handleLogout() {
  try {
    await request("/api/auth/logout", { method: "POST" });
  } catch {
    // Clear client state even if request fails
  }
  state.owner = null;
  state.summary = null;
  state.menus = null;
  state.activeMenu = null;
  state.stage = "auth";
  state.authTab = "login";
  state.authError = "";
  state.onboardingView = "choose";
  state.menuView = "grid";
  applyStageVisibility();
  renderAuthStage();
}

async function handleAuthSubmit(form, mode) {
  const data = Object.fromEntries(new FormData(form).entries());
  state.authError = "";
  try {
    const endpoint = mode === "signup" ? "/api/auth/signup" : "/api/auth/login";
    const res = await request(endpoint, {
      method: "POST",
      body: JSON.stringify({
        email: String(data.email || "").trim(),
        password: String(data.password || ""),
        ...(mode === "signup" ? {
          restaurantName: String(data.restaurantName || "").trim(),
          tagline: String(data.tagline || "").trim(),
        } : {}),
      }),
    });
    state.owner = res.owner;
    state.stage = res.owner?.menuSetupCompleted ? "dashboard" : "onboarding";
    state.onboardingView = "choose";
    state.builderSection = "ALL";
    state.menuView = "grid";
    applyStageVisibility();
    await loadData();
  } catch (error) {
    state.authError = error.message || "Authentication failed.";
    renderAuthStage();
  }
}

document.addEventListener("click", async (event) => {
  const authTab = event.target.closest("[data-auth-tab]");
  if (authTab) {
    state.authTab = authTab.dataset.authTab;
    state.authError = "";
    renderAuthStage();
    return;
  }

  if (event.target.closest("#logoutBtn") || event.target.closest("[data-logout]")) {
    await handleLogout();
    return;
  }

  const builderSec = event.target.closest("[data-builder-section]");
  if (builderSec) {
    const next = builderSec.dataset.builderSection;
    state.builderSection = state.builderSection === next ? "ALL" : next;
    rerenderActiveMenuHost();
    return;
  }

  const openCatConfig = event.target.closest("[data-open-cat-config]");
  if (openCatConfig) {
    openCategoryEditor({
      category: openCatConfig.dataset.cat,
      foodType: openCatConfig.dataset.diet || "General",
      item: null,
    });
    return;
  }

  if (event.target.closest("[data-config-back]")) {
    state.editingItemId = null;
    if (state.stage === "onboarding") {
      state.onboardingView = "choose";
      renderOnboardingStage();
    } else {
      state.menuView = "grid";
      renderSection("Menu Change");
    }
    return;
  }

  if (event.target.closest("[data-finish-onboarding]")) {
    try {
      const res = await request("/api/owner/profile", {
        method: "PATCH",
        body: JSON.stringify({ menuSetupCompleted: true }),
      });
      state.owner = res.owner;
      state.stage = "dashboard";
      state.menuView = "grid";
      state.section = "Dashboard";
      applyStageVisibility();
      await loadData();
      showToast("Menu setup saved! Welcome to your Owner Dashboard.");
    } catch (error) {
      showToast(error.message);
    }
    return;
  }

  const nav = event.target.closest("[data-section]");
  if (nav) {
    state.showAddModal = false;
    if (nav.dataset.section === "Menu Change") state.menuView = "grid";
    renderSection(nav.dataset.section);
    return;
  }
  const go = event.target.closest("[data-go]");
  if (go) { renderSection(go.dataset.go); return; }
  const salesPeriodButton = event.target.closest("[data-sales-period]");
  if (salesPeriodButton) {
    state.salesPeriod = salesPeriodButton.dataset.salesPeriod;
    renderSection("Sales");
    return;
  }
  const salesTabButton = event.target.closest("[data-sales-tab]");
  if (salesTabButton) {
    state.salesTab = salesTabButton.dataset.salesTab;
    renderSection("Sales");
    return;
  }
  if (event.target.closest("[data-export-sales]")) {
    if (!salesDateRange()) {
      showToast("Select a valid date range before exporting.");
      return;
    }
    exportSalesCsv();
    return;
  }

  if (event.target.closest("[data-open-add]")) {
    const defaultCat = state.menuCategoryFilter !== "All"
      ? state.menuCategoryFilter
      : (getAllCategoryNames(extractMenuItems())[0] || "Biryani");
    state.addModalCategory = defaultCat;
    state.addModalDiet = categorySupportsDiet(defaultCat) ? "Veg" : "General";
    state.showAddModal = true;
    renderSection("Menu Change");
    return;
  }
  if (event.target.closest("[data-close-add-modal]") || event.target.id === "addFoodModalBackdrop") {
    state.showAddModal = false;
    renderSection("Menu Change");
    return;
  }
  if (event.target.closest("[data-open-categories]")) {
    state.menuView = "categories";
    state.builderSection = "ALL";
    renderSection("Menu Change");
    return;
  }
  if (event.target.closest("[data-menu-back]")) {
    state.menuView = "grid";
    state.editingItemId = null;
    renderSection("Menu Change");
    return;
  }
  if (event.target.closest("#triggerImageUpload")) {
    $("#menuImageFileInput")?.click();
    return;
  }
  if (event.target.closest("#removeMenuImageBtn")) {
    state.editorDraft.image = "";
    rerenderActiveMenuHost();
    return;
  }
  if (event.target.closest("#cancelEditorFormBtn")) {
    if (state.editingItemId) {
      state.editingItemId = null;
      state.editorDraft = {
        name: "",
        category: state.editorCategory,
        foodType: state.editorDiet,
        price: "",
        stock: "",
        description: "",
        image: "",
      };
      rerenderActiveMenuHost();
    } else if (state.stage === "onboarding") {
      state.onboardingView = "choose";
      renderOnboardingStage();
    } else {
      state.menuView = "grid";
      renderSection("Menu Change");
    }
    return;
  }

  const billButton = event.target.closest("[data-bill]");
  if (billButton) {
    const order = allOrders().find((item) => item.id === billButton.dataset.bill);
    if (order) openOrderBill(order);
  }
  const cancelButton = event.target.closest("[data-cancel]");
  if (cancelButton) { try { await cancelOrder(cancelButton.dataset.cancel); } catch (error) { showToast(error.message); } }
  const stockButton = event.target.closest("[data-update-stock]");
  if (stockButton) { try { await updateStock(stockButton.dataset.updateStock, false); } catch (error) { showToast(error.message); } }
  const restockButton = event.target.closest("[data-restock]");
  if (restockButton) { try { await updateStock(restockButton.dataset.restock, true); } catch (error) { showToast(error.message); } }
  const deleteButton = event.target.closest("[data-delete-menu]");
  if (deleteButton) { try { await deleteMenuItem(deleteButton.dataset.deleteMenu); } catch (error) { showToast(error.message); } }
  const editButton = event.target.closest("[data-edit-menu]");
  if (editButton) { try { editMenuItem(editButton.dataset.editMenu); } catch (error) { showToast(error.message); } }
});

$("#closeBill")?.addEventListener("click", () => $("#billBackdrop").hidden = true);
$("#closeBillFooter")?.addEventListener("click", () => $("#billBackdrop").hidden = true);
$("#billBackdrop")?.addEventListener("click", (event) => {
  if (event.target === $("#billBackdrop")) $("#billBackdrop").hidden = true;
});
document.addEventListener("input", (event) => {
  if (event.target.id === "menuSearchInput") {
    state.menuSearch = event.target.value;
    const container = $("#menuCardsContainer");
    if (container) container.innerHTML = renderMenuCardsHtml();
    return;
  }
  if (event.target.id === "inventorySearchInput") {
    state.inventorySearch = event.target.value;
    const tbody = $("#inventoryTableBody");
    if (tbody) tbody.innerHTML = renderInventoryRowsHtml();
    return;
  }
  const form = event.target.closest("#categoryItemForm");
  if (form) {
    const field = event.target.name;
    if (field && field in state.editorDraft) {
      state.editorDraft[field] = event.target.value;
      if (field === "category" && event.target.value.trim()) {
        state.editorCategory = event.target.value.trim();
        if ($("#configCategoryHeading")) $("#configCategoryHeading").textContent = state.editorCategory;
        const listData = renderConfigItemsListHtml();
        if ($("#configListTitle")) $("#configListTitle").textContent = `${state.editorCategory.toUpperCase()} - ${dietMeta(state.editorDiet).label.toUpperCase()} ITEMS`;
        if ($("#configListCount")) $("#configListCount").textContent = `${listData.count} ${listData.count === 1 ? "item" : "items"}`;
        if ($("#configItemsList")) $("#configItemsList").innerHTML = listData.html;
      }
    }
  }
});

document.addEventListener("change", async (event) => {
  if (event.target.id === "salesStartDate" || event.target.id === "salesEndDate") {
    state.salesStartDate = $("#salesStartDate")?.value || "";
    state.salesEndDate = $("#salesEndDate")?.value || "";
    state.salesPeriod = "Custom Range";
    renderSection("Sales");
    return;
  }
  if (event.target.id === "categoryFilterSelect") {
    state.menuCategoryFilter = event.target.value;
    const container = $("#menuCardsContainer");
    if (container) container.innerHTML = renderMenuCardsHtml();
    return;
  }
  if (event.target.id === "inventoryFilterSelect") {
    state.inventoryFilter = event.target.value;
    const tbody = $("#inventoryTableBody");
    if (tbody) tbody.innerHTML = renderInventoryRowsHtml();
    return;
  }
  if (event.target.id === "cfgItemDiet") {
    state.editorDiet = dietMeta(event.target.value).label;
    state.editorDraft.foodType = state.editorDiet;
    if ($("#configDietHeading")) $("#configDietHeading").innerHTML = renderDietBadge(state.editorDiet);
    const listData = renderConfigItemsListHtml();
    if ($("#configListTitle")) $("#configListTitle").textContent = `${state.editorCategory.toUpperCase()} - ${state.editorDiet.toUpperCase()} ITEMS`;
    if ($("#configListCount")) $("#configListCount").textContent = `${listData.count} ${listData.count === 1 ? "item" : "items"}`;
    if ($("#configItemsList")) $("#configItemsList").innerHTML = listData.html;
    return;
  }
  if (event.target.id === "addModalCategorySelect") {
    state.addModalCategory = event.target.value;
    state.addModalDiet = categorySupportsDiet(state.addModalCategory) ? state.addModalDiet : "General";
    const typeSelect = $("#addModalFoodTypeSelect");
    if (typeSelect) {
      typeSelect.innerHTML = renderAddModalFoodTypes(state.addModalCategory, state.addModalDiet);
      state.addModalDiet = typeSelect.value;
    }
    return;
  }
  if (event.target.id === "addModalFoodTypeSelect") {
    state.addModalDiet = event.target.value;
    return;
  }
  if (event.target.id === "menuImageFileInput") {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      state.editorDraft.image = await resizeImageFile(file);
      rerenderActiveMenuHost();
    } catch (error) {
      showToast(error.message);
    }
  }
});

document.addEventListener("submit", async (event) => {
  if (event.target.id === "ownerLoginForm") {
    event.preventDefault();
    await handleAuthSubmit(event.target, "login");
    return;
  }
  if (event.target.id === "ownerSignupForm") {
    event.preventDefault();
    await handleAuthSubmit(event.target, "signup");
    return;
  }
  if (event.target.id === "addFoodStepForm") {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target).entries());
    state.showAddModal = false;
    openCategoryEditor({
      category: data.category || state.addModalCategory || "Biryani",
      foodType: data.foodType || state.addModalDiet || "Veg",
      item: null,
    });
    return;
  }
  if (event.target.id === "categoryItemForm") {
    event.preventDefault();
    try { await saveEditorItem(event.target); } catch (error) { showToast(error.message); }
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && state.showAddModal) {
    state.showAddModal = false;
    renderSection("Menu Change");
  }
});

if (menuSyncChannel) {
  menuSyncChannel.addEventListener("message", () => {
    if (state.stage === "dashboard") {
      void loadData(true);
    }
  });
}

function updateClock() {
  if ($("#clock")) {
    $("#clock").textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
}
updateClock();
setInterval(updateClock, 30000);
setInterval(() => {
  if (state.stage === "dashboard") {
    void loadData(true);
  }
}, 5000);
void initOwnerPortal();
