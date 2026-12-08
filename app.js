import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://rxnbuniindlhsgogpceb.supabase.co";
const SUPABASE_KEY = "sb_publishable_ZwMLXlZKDDLDJ7Z4Y5nxtQ_yK5NH5DR";
const WORKSPACE_ID = "a9b1e10e-54c2-4e81-9a8a-3d8a6e92c701";

const db = createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = selector => document.querySelector(selector);

const money = n => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2
}).format(Number(n || 0));

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const date = value => {
  if (!value) return "—";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(value + "T12:00:00")
    : new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-IN");
};

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

const round2 = n => Math.round(Number(n) * 100) / 100;

let session = null;
let page = "dashboard";
let param = "";
let vendorFilter = "all";
let finMode = "daily";
let finFrom = "";
let finTo = "";
const openVendors = new Set();
let cache = {
  contacts: [], bookings: [], accounts: [], transactions: [],
  payments: [], allocations: [], received: new Map(), accountOf: new Map(),
  malls: [], contracts: [], zones: []
};
let toastTimer = null;
let rendering = false;
let renderAgain = false;

/* ---------- BASIC HELPERS ---------- */

function notify(message, error = false) {
  const el = $("#toast");
  if (!el) {
    console[error ? "error" : "log"](message);
    return;
  }
  el.textContent = message;
  el.style.background = error ? "#962730" : "#115238";
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 4500);
}

function fail(error) {
  console.error(error);
  notify(error?.message || String(error), true);
}

function nameOf(user) {
  return user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "Team member";
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2)
    .map(x => x[0].toUpperCase()).join("") || "MW";
}

function statusPill(cls, label) {
  return `<span class="status-pill ${esc(cls)}">${esc(label)}</span>`;
}

function pageHeader(title, subtitle, action = "") {
  return `<div class="module-header">
    <div>
      <p class="eyebrow">MAKE A WISH</p>
      <h2>${title}</h2>
      <p>${subtitle}</p>
    </div>
    <div class="module-actions">${action}</div>
  </div>`;
}

function button(label, action, cls = "secondary-button") {
  return `<button class="${cls}" type="button" data-action="${action}">${label}</button>`;
}

function input(label, name, type = "text", value = "", required = false, extra = "") {
  return `<div>
    <label>${label}${required ? " *" : ""}</label>
    <input name="${name}" type="${type}" value="${esc(value)}"
      ${required ? "required" : ""} ${extra}>
  </div>`;
}

function select(label, name, options, selected = "", required = false, placeholder = null) {
  return `<div>
    <label>${label}${required ? " *" : ""}</label>
    <select name="${name}" ${required ? "required" : ""}>
      <option value="">${esc(placeholder ?? "Select " + label.toLowerCase())}</option>
      ${options.map(o => {
        const value = typeof o === "string" ? o : o.value;
        const text = typeof o === "string" ? o : o.label;
        return `<option value="${esc(value)}" ${String(value) === String(selected) ? "selected" : ""}>${esc(text)}</option>`;
      }).join("")}
    </select>
  </div>`;
}

function textarea(label, name, value = "") {
  return `<div class="full">
    <label>${label}</label>
    <textarea name="${name}">${esc(value)}</textarea>
  </div>`;
}

function formCard(title, contents, id) {
  return `<section class="content-card">
    <h3 class="card-title">${title}</h3>
    <form id="${id}">
      <div class="form-grid">${contents}</div>
      <div class="form-actions">
        <button type="reset" class="secondary-button">Clear</button>
        <button type="submit" class="primary-button">Save</button>
      </div>
    </form>
  </section>`;
}

function table(headers, rows, empty = "Nothing here yet.") {
  return `<div class="content-card table-wrap">
    <table>
      <thead><tr>${headers.map(h => `<th>${h}</th>`).join("")}</tr></thead>
      <tbody>${rows || `<tr><td colspan="${headers.length}" class="table-empty">${empty}</td></tr>`}</tbody>
    </table>
  </div>`;
}

function metric(label, value, note) {
  const key = {
    "MONEY IN": "income", "RECEIVED": "income",
    "MONEY OUT": "expense", "SHORTFALL": "expense",
    "STILL TO COME": "bookings", "BALANCE": "bookings",
    "QUOTED": "bookings", "AGREED": "bookings"
  }[label] || "financials";

  const icon = document.querySelector(`.nav-item[data-page="${key}"] .nav-icon`);
  const tone = icon ? ([...icon.classList].find(c => c.startsWith("tone-")) || "") : "";
  const svg = icon ? icon.innerHTML : "◈";

  return `<article class="metric-card">
    <div class="metric-top">
      <span class="metric-icon ${tone}">${svg}</span>
      <span class="metric-caption">${label}</span>
    </div>
    <strong class="metric-value">${value}</strong>
    <span class="metric-note">${note}</span>
  </article>`;
}

function notFound(what) {
  return `<section class="content-card"><h3 class="card-title">${what} not found</h3>
    <p class="muted">It may have been removed. Use the Back button.</p></section>`;
}

function profitText(n) {
  return `<span style="color:${n < 0 ? "#a43d3d" : "#24734e"}">${money(n)}</span>`;
}

/* Puts a label on every table cell so tables turn into cards on phones */
function labelTables(root = document) {
  root.querySelectorAll("table").forEach(t => {
    const heads = [...t.querySelectorAll("thead th")].map(th => th.textContent.trim());
    t.querySelectorAll("tbody tr").forEach(tr => {
      [...tr.children].forEach((td, i) => {
        if (td.hasAttribute("colspan")) return;
        if (heads[i]) td.setAttribute("data-label", heads[i]);
      });
    });
  });
}

/* ---------- DATA ---------- */

async function query(tableName, columns = "*") {
  const { data, error } = await db.from(tableName)
    .select(columns)
    .eq("workspace_id", WORKSPACE_ID);

  if (error) throw error;
  return data || [];
}

async function loadBase() {
  const [contacts, bookings, accounts, transactions, payments, allocations,
    malls, contracts, zones] = await Promise.all([
      query("contacts"),
      query("bookings"),
      query("accounts"),
      query("financial_transactions"),
      query("payments"),
      query("payment_allocations", "payment_id,financial_transaction_id,allocated_amount"),
      query("malls"),
      query("mall_contracts"),
      query("contract_zones")
    ]);

  const paymentById = new Map(payments.map(p => [p.id, p]));
  const received = new Map();
  const accountOf = new Map();

  for (const a of allocations) {
    const p = paymentById.get(a.payment_id);
    if (!p || p.status !== "recorded") continue;
    received.set(
      a.financial_transaction_id,
      round2((received.get(a.financial_transaction_id) || 0) + Number(a.allocated_amount))
    );
    accountOf.set(a.financial_transaction_id, p.account_id);
  }

  cache = { contacts, bookings, accounts, transactions, payments, allocations,
    received, accountOf, malls, contracts, zones };
}

function contactName(id) {
  return cache.contacts.find(x => x.id === id)?.name || "—";
}

function bookingName(id) {
  return cache.bookings.find(x => x.id === id)?.booking_name || "—";
}

function accountName(id) {
  return cache.accounts.find(x => x.id === id)?.name || "—";
}

function contactOptions() {
  return cache.contacts.filter(x => x.is_active)
    .map(x => ({ value: x.id, label: x.name }));
}

function accountOptions() {
  return cache.accounts
    .filter(x => x.is_active && ["cash", "bank", "upi"].includes(x.account_type))
    .map(x => ({ value: x.id, label: x.name }));
}

async function refresh() {
  await loadBase();
  await render();
}

/* ---------- NAVIGATION ---------- */

async function go(next, nextParam = "") {
  if (next === page && nextParam === param) {
    await render();
    return;
  }
  page = next;
  param = nextParam;
  history.pushState({ page, param }, "");
  await render();
  window.scrollTo(0, 0);
}

window.addEventListener("popstate", async event => {
  if (!session) return;
  const s = event.state || { page: "dashboard", param: "" };
  page = s.page || "dashboard";
  param = s.param || "";
  try {
    await render();
    window.scrollTo(0, 0);
  } catch (error) {
    fail(error);
  }
});

/* ---------- DATES ---------- */

const IST = "Asia/Kolkata";

const dayNum = s => {
  const [y, m, d] = String(s).slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
};

const dayToIso = n => new Date(n * 86400000).toISOString().slice(0, 10);

const fmtDay = (n, withYear = false) => new Date(n * 86400000).toLocaleDateString("en-IN", {
  day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC"
});

const payDay = p => new Date(p.payment_date).toLocaleDateString("en-CA", { timeZone: IST });

/* ---------- BOOKING MATHS ---------- */

const STAGE = ["On time", "Delay 1", "Delay 2", "Delay 3", "Delay 3+"];
const STAGE_POINTS = [30, 24, 16, 8, 0];

function stageOf(lateDays) {
  if (lateDays <= 0) return 0;
  if (lateDays <= 5) return 1;
  if (lateDays <= 10) return 2;
  if (lateDays <= 15) return 3;
  return 4;
}

function bookingStats(b) {
  const incomes = cache.transactions.filter(t =>
    t.booking_id === b.id && t.transaction_type === "income" && t.status === "posted" &&
    (cache.received.get(t.id) || 0) > 0);

  const received = round2(incomes.reduce((s, t) => s + (cache.received.get(t.id) || 0), 0));
  const agreed = Number(b.agreed_amount || 0);
  const quoted = Number(b.quoted_amount || 0);
  const balance = round2(Math.max(0, agreed - received));
  const cleared = b.status === "completed" || (agreed > 0 && received >= agreed - 0.005);
  const lastPay = incomes.map(t => t.transaction_date).sort().pop() || null;

  const deadlineDay = dayNum(b.booking_date) + 7;
  const clearedDay = cleared && lastPay ? dayNum(lastPay) : dayNum(today());
  const lateDays = clearedDay - deadlineDay;
  const stage = stageOf(lateDays);

  return {
    received, agreed, quoted, balance, cleared,
    shortfall: cleared ? round2(Math.max(0, agreed - received)) : 0,
    deadline: dayToIso(deadlineDay),
    lateDays, stage, points: STAGE_POINTS[stage]
  };
}

function timingNote(b, s) {
  if (!["confirmed", "completed"].includes(b.status)) return "";

  if (s.cleared) {
    const text = s.stage === 0
      ? "Paid on time"
      : `Paid ${s.lateDays} day${s.lateDays === 1 ? "" : "s"} late · ${STAGE[s.stage]}`;
    const short = s.shortfall > 0.005 ? ` · Shortfall ${money(s.shortfall)}` : "";
    return `<small style="color:${s.stage ? "#a43d3d" : "#24734e"}">${text}${short}</small>`;
  }

  if (s.stage === 0) return `<small>Pay by ${date(s.deadline)}</small>`;

  return `<small style="color:#a43d3d">Pending · ${STAGE[s.stage]} so far (${s.lateDays} days late)</small>`;
}

function bookingPill(b, s) {
  if (b.status === "completed") return statusPill("completed", "Complete");
  if (b.status === "cancelled") return statusPill("cancelled", "Cancelled");
  if (b.status === "enquiry") return statusPill("enquiry", "Enquiry");
  if (s.cleared) return statusPill("completed", "Complete");
  if (s.received > 0) return statusPill("draft", "Part-paid");
  return statusPill("confirmed", "Confirmed");
}

/* ---------- VENDOR HEALTH ---------- */

const bandOf = pct => pct >= 75 ? "Excellent" : pct >= 50 ? "Good" : pct >= 25 ? "Average" : "Bad";

const BAND_STYLE = {
  Excellent: ["#eaf5ef", "#24734e"],
  Good: ["#eef3df", "#56701f"],
  Average: ["#fbf3e5", "#966a23"],
  Bad: ["#fbeeee", "#a43d3d"],
  New: ["#f1f2f5", "#748094"]
};

function vendorHealth(contactId) {
  const items = cache.bookings
    .filter(b => b.contact_id === contactId && ["confirmed", "completed"].includes(b.status))
    .map(b => ({ b, s: bookingStats(b) }));

  if (!items.length) return null;

  const closed = items.filter(x => x.s.cleared);
  const closedAgreed = closed.reduce((t, x) => t + x.s.agreed, 0);
  const shortfall = closed.reduce((t, x) => t + x.s.shortfall, 0);
  const shortfallPct = closedAgreed > 0 ? shortfall / closedAgreed : 0;

  const collection = Math.round(Math.min(55, 55 * Math.max(0, 1 - 1.5 * shortfallPct) * 1.1));
  const timing = Math.round(items.reduce((t, x) => t + x.s.points, 0) / items.length);

  const quotedTotal = items.reduce((t, x) => t + x.s.quoted, 0);
  const agreedTotal = items.reduce((t, x) => t + x.s.agreed, 0);
  const discount = quotedTotal > 0 ? (quotedTotal - agreedTotal) / quotedTotal : 0;
  const negRaw = discount <= 0.3 ? 15 : 15 * Math.max(0, 1 - (discount - 0.3) / 0.4);
  const negotiation = Math.round(Math.min(15, negRaw * 1.1));

  const total = collection + timing + negotiation;
  const worstStage = Math.max(...items.map(x => x.s.stage));

  const lostCollection = collection < 55
    ? closed.filter(x => x.s.shortfall > 0.005).map(x =>
      `"${x.b.booking_name}": paid ${money(x.s.received)} of ${money(x.s.agreed)} agreed. Shortfall ${money(x.s.shortfall)} (${Math.round(x.s.shortfall / x.s.agreed * 100)}%).`)
    : [];

  const lostTiming = timing < 30
    ? items.filter(x => x.s.stage > 0).map(x => x.s.cleared
      ? `"${x.b.booking_name}": paid ${x.s.lateDays} days after the deadline (${STAGE[x.s.stage]}).`
      : `"${x.b.booking_name}": still unpaid, ${x.s.lateDays} days after the deadline (${STAGE[x.s.stage]} so far).`)
    : [];

  const lostNegotiation = negotiation < 15
    ? [`Discount of ${Math.round(discount * 100)}% from the quoted prices (${money(quotedTotal)} → ${money(agreedTotal)}).`]
    : [];

  return {
    total, label: bandOf(total), collection, timing, negotiation,
    discountPct: Math.round(discount * 100), worstStage, count: items.length,
    lostCollection, lostTiming, lostNegotiation
  };
}

function markerButton(id, text, label) {
  const [bg, fg] = BAND_STYLE[label] || BAND_STYLE.New;
  return `<button type="button" class="small-button" data-toggle-vendor="${id}"
    style="background:${bg};color:${fg};border-color:transparent;font-size:11px">${esc(text)} ▾</button>`;
}

function healthPanel(h, filter) {
  const row = (title, score, max, lost) => `
    <div style="display:flex;gap:14px;padding:9px 0;border-bottom:1px solid #e7ebf1;flex-wrap:wrap">
      <div style="width:110px"><strong>${title}</strong></div>
      <div style="width:70px">${score} / ${max}</div>
      <div style="flex:1;min-width:220px">${lost.length
        ? lost.map(x => `<div style="color:#a43d3d">${esc(x)}</div>`).join("")
        : `<span style="color:#24734e">✓ Nothing lost</span>`}</div>
    </div>`;

  const parts = [];
  if (filter === "all" || filter === "collection") parts.push(row("Collection", h.collection, 55, h.lostCollection));
  if (filter === "all" || filter === "timing") parts.push(row("Timing", h.timing, 30, h.lostTiming));
  if (filter === "all" || filter === "negotiation") parts.push(row("Negotiation", h.negotiation, 15, h.lostNegotiation));

  return `<div style="padding:4px 6px 8px">${parts.join("")}</div>`;
}

/* ---------- PHONE / WHATSAPP ---------- */

function phoneDigits(phone) {
  let d = String(phone || "").replace(/\D/g, "").replace(/^0+/, "");
  if (d.length === 10) d = "91" + d;
  return d;
}

function chaseButtons(contact, text = "") {
  const d = phoneDigits(contact.phone);

  if (!d) {
    return `<button class="small-button" data-edit-contact="${contact.id}">Add phone</button>`;
  }

  const wa = `https://wa.me/${d}` + (text ? `?text=${encodeURIComponent(text)}` : "");

  return `<a class="small-button" href="${wa}" target="_blank" rel="noopener">WhatsApp</a>
    <a class="small-button" href="tel:+${d}">Call</a>`;
}

function overdueList() {
  const map = new Map();

  for (const b of cache.bookings) {
    if (b.status !== "confirmed") continue;

    const c = cache.contacts.find(x => x.id === b.contact_id);
    if (!c) continue;

    const s = bookingStats(b);
    if (s.cleared || s.stage === 0 || s.balance <= 0.005) continue;

    if (!map.has(c.id)) map.set(c.id, { c, items: [], owed: 0, maxDays: 0, worst: 0 });

    const e = map.get(c.id);
    e.items.push({ b, s });
    e.owed = round2(e.owed + s.balance);
    e.maxDays = Math.max(e.maxDays, s.lateDays);
    e.worst = Math.max(e.worst, s.stage);
  }

  return [...map.values()].sort((a, b) => b.maxDays - a.maxDays);
}

function reminderText(e) {
  const name = e.c.name;

  if (e.items.length === 1) {
    const { b, s } = e.items[0];
    return `Hi ${name}, a reminder that ${money(s.balance)} for ${b.booking_name} was due on ${fmtDay(dayNum(s.deadline), true)}. Please pay at your earliest.`;
  }

  const lines = e.items.map(({ b, s }) =>
    `${money(s.balance)} for ${b.booking_name} (due ${fmtDay(dayNum(s.deadline), true)})`).join("; ");

  return `Hi ${name}, a reminder about pending payments: ${lines}. Please pay at your earliest.`;
}

/* ---------- RENDER ---------- */

async function render() {
  if (!session) return;

  if (rendering) {
    renderAgain = true;
    return;
  }

  rendering = true;

  try {
    do {
      renderAgain = false;

      const navPage = { booking: "bookings", vendor: "vendors", period: "financials", mall: "malls" }[page] || page;

      document.querySelectorAll(".nav-item").forEach(b => {
        b.classList.toggle("active", b.dataset.page === navPage);
      });

      const titles = {
        dashboard: "Dashboard",
        income: "Income",
        expense: "Expense",
        financials: "Financials",
        period: "Entries",
        bookings: "Bookings",
        booking: "Booking",
        vendors: "Vendors",
        vendor: "Vendor",
        malls: "Malls",
        mall: "Mall"
      };

      $("#page-title").textContent = titles[page] || "Dashboard";

      const views = {
        dashboard: dashboardView,
        income: () => entriesView("income"),
        expense: () => entriesView("expense"),
        financials: financialsView,
        period: periodView,
        bookings: bookingsView,
        booking: bookingView,
        vendors: vendorsView,
        vendor: vendorView,
        malls: mallsView,
        mall: mallView
      };

      const back = page === "dashboard"
        ? ""
        : `<button class="back-button" type="button" data-back>← Back</button>`;

      $("#page-content").innerHTML = back + await (views[page] || dashboardView)();
      labelTables($("#page-content"));
    } while (renderAgain);
  } finally {
    rendering = false;
  }
}

/* ---------- DASHBOARD ---------- */

function balances() {
  const out = { cash: 0, bank: 0, upi: 0 };
  const typeOf = new Map(cache.accounts.map(a => [a.id, a.account_type]));

  for (const a of cache.accounts) {
    if (a.account_type in out) out[a.account_type] += Number(a.opening_balance || 0);
  }

  for (const p of cache.payments) {
    if (p.status !== "recorded") continue;
    const t = typeOf.get(p.account_id);
    if (!(t in out)) continue;
    out[t] += p.payment_type === "received" ? Number(p.amount) : -Number(p.amount);
  }

  return out;
}

async function dashboardView() {
  const recorded = cache.payments.filter(p => p.status === "recorded");
  const moneyIn = recorded.filter(p => p.payment_type === "received")
    .reduce((s, p) => s + Number(p.amount), 0);
  const moneyOut = recorded.filter(p => p.payment_type === "paid")
    .reduce((s, p) => s + Number(p.amount), 0);

  const bal = balances();

  const pending = cache.bookings
    .filter(b => b.status === "confirmed")
    .map(b => ({ b, s: bookingStats(b) }))
    .filter(x => !x.s.cleared)
    .sort((a, b) => a.s.deadline.localeCompare(b.s.deadline));

  const toCome = pending.reduce((s, x) => s + x.s.balance, 0);

  const rows = pending.map(({ b, s }) => `<tr>
    <td><strong>${esc(b.booking_name)}</strong></td>
    <td>${esc(contactName(b.contact_id))}</td>
    <td>${money(s.balance)}</td>
    <td>${timingNote(b, s)}</td>
    <td><button class="small-button" data-open-booking="${b.id}">Open</button></td>
  </tr>`).join("");

  return `
    <section class="welcome-row">
      <div>
        <p class="eyebrow">OVERVIEW</p>
        <h2>Welcome back, ${esc(nameOf(session.user).split(" ")[0])}</h2>
        <p>Your shared Make a Wish business workspace.</p>
      </div>
      <div class="module-actions">
        <div class="date-chip">${date(today())}</div>
        ${button("＋ New booking", "quick-booking", "primary-button")}
      </div>
    </section>

    <section class="metric-grid">
      ${metric("MONEY IN", money(moneyIn), "Income received")}
      ${metric("MONEY OUT", money(moneyOut), "Expenses paid")}
      ${metric("PROFIT", money(moneyIn - moneyOut), "Money in minus money out")}
      ${metric("STILL TO COME", money(toCome), "Balance on open bookings")}
    </section>

    <section class="metric-grid">
      ${metric("CASH", money(bal.cash), "In hand")}
      ${metric("BANK", money(bal.bank), "In the bank")}
      ${metric("UPI", money(bal.upi), "In UPI")}
      ${metric("TOTAL", money(bal.cash + bal.bank + bal.upi), "Cash + Bank + UPI")}
    </section>

    <section class="content-card">
      <h3 class="card-title">Bookings with a balance pending</h3>
      ${table(["Booking", "Vendor", "Balance", "Payment timing", ""], rows, "No pending balances.")}
    </section>`;
}

/* ---------- INCOME / EXPENSE ---------- */

function entriesView(type) {
  const isIncome = type === "income";

  const rows = cache.transactions
    .filter(t => t.transaction_type === type && t.status !== "reversed")
    .sort((a, b) => String(b.transaction_date).localeCompare(String(a.transaction_date)) ||
      String(b.created_at).localeCompare(String(a.created_at)))
    .map(t => {
      const accountId = cache.accountOf.get(t.id);
      const accountCell = accountId
        ? esc(accountName(accountId))
        : `<span style="color:#a43d3d">${isIncome ? "Not received" : "Not paid"}</span>`;

      const action = t.status === "draft"
        ? `${statusPill("draft", "draft")} <button class="small-button" data-undo="${t.id}">Delete</button>`
        : `<button class="small-button" data-undo="${t.id}">Undo</button>`;

      const extra = t.booking_id ? bookingName(t.booking_id) : "—";

      return `<tr>
        <td>${date(t.transaction_date)}</td>
        <td><strong>${esc(t.description)}</strong><small>${esc(t.contact_id ? contactName(t.contact_id) : "")}</small></td>
        <td>${esc(extra)}</td>
        <td>${accountCell}</td>
        <td>${money(t.amount)}</td>
        <td><div class="table-actions">${action}</div></td>
      </tr>`;
    }).join("");

  return pageHeader(
    isIncome ? "Income" : "Expense",
    isIncome ? "Money that has been received." : "Money that has gone out.",
    button(isIncome ? "＋ Add income" : "＋ Add expense",
      isIncome ? "show-income-form" : "show-expense-form", "primary-button")) +
    `<div class="module-note">Saved entries count straight away. Made a mistake? Click Undo.</div>
    <div id="entry-form-area"></div>` +
    table(["Date", "Note", "Booking", isIncome ? "Received into" : "Paid from", "Amount", ""], rows);
}

function openBookingOptions() {
  return cache.bookings.filter(x => x.status === "confirmed").map(x => ({
    value: x.id,
    label: `${x.booking_name} — ${contactName(x.contact_id)} (balance ${money(bookingStats(x).balance)})`
  }));
}

function incomeForm(prefillBookingId = "") {
  const b = cache.bookings.find(x => x.id === prefillBookingId);
  const balance = b ? bookingStats(b).balance : "";

  return formCard(b ? `Add payment — ${esc(b.booking_name)}` : "New income",
    `${input("Date", "transaction_date", "date", today(), true)}
    ${input("Amount (₹)", "amount", "number", balance, true, 'min="0.01" step="0.01"')}
    ${select("Received into", "account_id", accountOptions(), "", true, "Choose Cash, Bank or UPI")}
    ${input("Note", "description", "text", b ? "Payment — " + b.booking_name : "", true)}
    ${select("Booking (optional)", "booking_id", openBookingOptions(), b ? b.id : "", false, "None")}
    <div class="final-row ${b ? "" : "hidden"}">
      <label>Is this the last payment for the booking?</label>
      <select name="final">
        <option value="more">No, more to come</option>
        <option value="final">Yes, final payment</option>
      </select>
    </div>`,
    "income-form");
}

function expenseForm() {
  const bookings = cache.bookings.filter(x => x.status !== "cancelled")
    .map(x => ({ value: x.id, label: x.booking_name }));

  return formCard("New expense",
    `${input("Date", "transaction_date", "date", today(), true)}
    ${input("Amount (₹)", "amount", "number", "", true, 'min="0.01" step="0.01"')}
    ${select("Paid from", "account_id", accountOptions(), "", true, "Choose Cash, Bank or UPI")}
    ${input("Note", "description", "text", "", true)}
    ${select("Vendor (optional)", "contact_id", contactOptions(), "", false, "None")}
    ${select("Booking (optional)", "booking_id", bookings, "", false, "None")}`,
    "expense-form");
}

/* ---------- FINANCIALS ---------- */

function periodOf(iso, mode) {
  const n = dayNum(iso);

  if (mode === "weekly") {
    const dow = (n + 4) % 7;
    const mon = n - ((dow + 6) % 7);
    return {
      key: dayToIso(mon), from: dayToIso(mon), to: dayToIso(mon + 6),
      label: `${fmtDay(mon)} – ${fmtDay(mon + 6, true)}`
    };
  }

  if (mode === "monthly") {
    const [y, m] = iso.split("-").map(Number);
    const first = Date.UTC(y, m - 1, 1) / 86400000;
    const last = Date.UTC(y, m, 0) / 86400000;
    return {
      key: iso.slice(0, 7), from: dayToIso(first), to: dayToIso(last),
      label: new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-IN", {
        month: "long", year: "numeric", timeZone: "UTC"
      })
    };
  }

  return {
    key: iso, from: iso, to: iso,
    label: new Date(n * 86400000).toLocaleDateString("en-IN", {
      weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
    })
  };
}

function recordedPayments() {
  return cache.payments.filter(p => p.status === "recorded")
    .map(p => ({ p, day: payDay(p) }));
}

function sumList(list) {
  let inn = 0, out = 0;
  for (const x of list) {
    if (x.p.payment_type === "received") inn += Number(x.p.amount);
    else out += Number(x.p.amount);
  }
  return { inn: round2(inn), out: round2(out), n: list.length };
}

function groupBy(list, mode) {
  const map = new Map();

  for (const x of list) {
    const per = periodOf(x.day, mode);
    if (!map.has(per.key)) map.set(per.key, { ...per, items: [] });
    map.get(per.key).items.push(x);
  }

  return [...map.values()]
    .map(g => ({ ...g, ...sumList(g.items) }))
    .sort((a, b) => b.key.localeCompare(a.key));
}

function paymentNote(p) {
  const a = cache.allocations.find(x => x.payment_id === p.id);
  const t = a ? cache.transactions.find(x => x.id === a.financial_transaction_id) : null;
  return t ? t.description : (p.notes || "Payment");
}

async function financialsView() {
  const t = today();

  if (!finFrom || !finTo) {
    finFrom = t.slice(0, 8) + "01";
    finTo = t;
  }

  const rec = recordedPayments();
  let current, noteLabel, groups;

  if (finMode === "custom") {
    const list = rec.filter(x => x.day >= finFrom && x.day <= finTo);
    current = sumList(list);
    noteLabel = `${fmtDay(dayNum(finFrom), true)} – ${fmtDay(dayNum(finTo), true)}`;
    groups = groupBy(list, "daily");
  } else {
    const per = periodOf(t, finMode);
    current = sumList(rec.filter(x => x.day >= per.from && x.day <= per.to));
    noteLabel = finMode === "daily" ? "Today" : finMode === "weekly" ? "This week" : "This month";
    groups = groupBy(rec, finMode);
  }

  const modes = [["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"], ["custom", "Custom range"]];

  const buttons = modes.map(([key, label]) =>
    `<button type="button" class="${finMode === key ? "primary-button" : "secondary-button"}"
      data-fmode="${key}">${label}</button>`).join("");

  const rangeForm = finMode === "custom" ? `
    <section class="content-card">
      <form id="range-form">
        <div class="form-grid">
          ${input("From", "from", "date", finFrom, true)}
          ${input("To", "to", "date", finTo, true)}
        </div>
        <div class="form-actions"><button type="submit" class="primary-button">Show</button></div>
      </form>
    </section>` : "";

  const rows = groups.map(g => `<tr>
    <td><strong>${esc(g.label)}</strong></td>
    <td>${money(g.inn)}</td>
    <td>${money(g.out)}</td>
    <td>${profitText(g.inn - g.out)}</td>
    <td><button class="small-button" data-open-period="${g.from}|${g.to}">Open</button></td>
  </tr>`).join("");

  return pageHeader("Financials", "Money actually received and paid, by period. Weeks run Monday to Sunday.") +
    `<div class="module-actions" style="margin-bottom:16px">${buttons}</div>
    ${rangeForm}
    <section class="metric-grid">
      ${metric("MONEY IN", money(current.inn), noteLabel)}
      ${metric("MONEY OUT", money(current.out), noteLabel)}
      ${metric("PROFIT", profitText(current.inn - current.out), noteLabel)}
      ${metric("ENTRIES", current.n, noteLabel)}
    </section>` +
    table(["Period", "Money in", "Money out", "Profit", ""], rows, "No money moved in this period.");
}

async function periodView() {
  const [from, to] = param.split("|");
  if (!from || !to) return notFound("Period");

  const list = recordedPayments()
    .filter(x => x.day >= from && x.day <= to)
    .sort((a, b) => b.day.localeCompare(a.day) || String(b.p.payment_date).localeCompare(String(a.p.payment_date)));

  const totals = sumList(list);

  const label = from === to
    ? fmtDay(dayNum(from), true)
    : `${fmtDay(dayNum(from), true)} – ${fmtDay(dayNum(to), true)}`;

  const rows = list.map(({ p, day }) => `<tr>
    <td>${date(day)}</td>
    <td>${p.payment_type === "received" ? "Money in" : "Money out"}</td>
    <td>${esc(paymentNote(p))}<small>${esc(p.contact_id ? contactName(p.contact_id) : "")}</small></td>
    <td>${esc(accountName(p.account_id))}</td>
    <td>${money(p.amount)}</td>
  </tr>`).join("");

  return pageHeader("Entries", esc(label)) +
    `<section class="metric-grid">
      ${metric("MONEY IN", money(totals.inn), label)}
      ${metric("MONEY OUT", money(totals.out), label)}
      ${metric("PROFIT", profitText(totals.inn - totals.out), label)}
      ${metric("ENTRIES", totals.n, label)}
    </section>` +
    table(["Date", "Type", "Note", "Account", "Amount"], rows, "No entries in this period.");
}

/* ---------- BOOKINGS ---------- */

async function bookingsView() {
  const rows = [...cache.bookings]
    .sort((a, b) => String(b.booking_date).localeCompare(String(a.booking_date)))
    .map(b => {
      const s = bookingStats(b);
      const quotedNote = s.quoted !== s.agreed ? `<small>Quoted ${money(s.quoted)}</small>` : "";
      const canPay = b.status === "confirmed" && !s.cleared;

      return `<tr>
        <td><strong>${esc(b.booking_name)}</strong><small>${esc(b.mall_name || "")}</small></td>
        <td>${esc(contactName(b.contact_id))}</td>
        <td>${date(b.booking_date)}</td>
        <td>${money(s.agreed)}${quotedNote}</td>
        <td>${money(s.received)}</td>
        <td>${money(s.balance)}</td>
        <td>${bookingPill(b, s)}${timingNote(b, s)}</td>
        <td><div class="table-actions">
          ${canPay ? `<button class="small-button" data-add-payment="${b.id}">Add payment</button>` : ""}
          <button class="small-button" data-open-booking="${b.id}">Open</button>
          <button class="small-button" data-edit-booking="${b.id}">Edit</button>
        </div></td>
      </tr>`;
    }).join("");

  return pageHeader("Bookings", "Each booking is a vendor who will pay you over time.",
    button("＋ New booking", "show-booking-form", "primary-button")) +
    `<div id="booking-form-area"></div>` +
    table(["Booking", "Vendor", "Booking date", "Agreed", "Received", "Balance", "Status", ""], rows);
}

function bookingForm(existing = null) {
  const b = existing || {};

  return formCard(existing ? "Edit booking" : "New booking",
    `<input type="hidden" name="id" value="${esc(b.id || "")}">
    ${select("Vendor", "contact_id", contactOptions(), b.contact_id || "", false, "Choose a vendor")}
    ${input("Or add a new vendor (full name)", "new_vendor", "text", "")}
    ${input("New vendor's phone (for WhatsApp / call)", "new_vendor_phone", "tel", "")}
    ${input("Booking name (e.g. Winter Mall Stall 4)", "booking_name", "text", b.booking_name || "", true)}
    ${input("Mall / venue", "mall_name", "text", b.mall_name || "")}
    ${input("Booking date", "booking_date", "date", b.booking_date || today(), true)}
    ${select("Status", "status", [
      { value: "enquiry", label: "Enquiry" },
      { value: "confirmed", label: "Confirmed" },
      { value: "completed", label: "Complete" },
      { value: "cancelled", label: "Cancelled" }
    ], b.status || "confirmed", true)}
    ${input("Quoted amount (₹)", "quoted_amount", "number", b.quoted_amount ?? "", true, 'min="0" step="0.01"')}
    ${input("Agreed amount (₹)", "agreed_amount", "number", b.agreed_amount ?? "", true, 'min="0" step="0.01"')}
    ${textarea("Notes", "notes", b.notes || "")}
    <div class="full"><p class="muted">Booking date is the day the price was agreed and the stall confirmed. The vendor has 7 days from this date to pay. For an enquiry, set the status to Enquiry and update the date when the price is agreed.</p></div>`,
    "booking-form");
}

async function bookingView() {
  const b = cache.bookings.find(x => x.id === param);
  if (!b) return notFound("Booking");

  const s = bookingStats(b);
  const canPay = b.status === "confirmed" && !s.cleared;

  const rows = cache.transactions
    .filter(t => t.booking_id === b.id && t.transaction_type === "income" && t.status === "posted")
    .sort((a, c) => String(a.transaction_date).localeCompare(String(c.transaction_date)))
    .map(t => {
      const accountId = cache.accountOf.get(t.id);
      return `<tr>
        <td>${date(t.transaction_date)}</td>
        <td>${esc(t.description)}</td>
        <td>${accountId ? esc(accountName(accountId)) : '<span style="color:#a43d3d">Not received</span>'}</td>
        <td>${money(t.amount)}</td>
        <td><button class="small-button" data-undo="${t.id}">Undo</button></td>
      </tr>`;
    }).join("");

  const actions =
    (canPay ? `<button class="primary-button" type="button" data-add-payment="${b.id}">＋ Add payment</button>` : "") +
    `<button class="secondary-button" type="button" data-edit-booking="${b.id}">Edit</button>`;

  return pageHeader(esc(b.booking_name),
    `${esc(contactName(b.contact_id))} · Booked ${date(b.booking_date)} · ${bookingPill(b, s)}`, actions) +
    `<section class="metric-grid">
      ${metric("QUOTED", money(s.quoted), "First price")}
      ${metric("AGREED", money(s.agreed), "Closed at")}
      ${metric("RECEIVED", money(s.received), "Paid so far")}
      ${metric("BALANCE", money(s.balance), s.cleared ? "Cleared" : "Still to come")}
    </section>
    <div class="module-note" style="background:#e6f0ea;color:#176b48">${timingNote(b, s) || "Timing starts once the booking is confirmed."}</div>
    <div id="booking-form-area"></div>
    <h3 class="card-title" style="margin:6px 2px 10px">Payments</h3>` +
    table(["Date", "Note", "Received into", "Amount", ""], rows, "No payments yet.");
}

/* ---------- VENDORS ---------- */

function vendorFilters() {
  const filters = [
    ["all", "All"], ["overdue", "Overdue"], ["collection", "Collection"],
    ["timing", "Timing"], ["negotiation", "Negotiation"]
  ].map(([key, label]) =>
    `<button type="button" class="${vendorFilter === key ? "primary-button" : "secondary-button"}"
      data-vfilter="${key}">${label}</button>`).join("");

  return `<div class="module-actions" style="margin-bottom:16px">${filters}</div>`;
}

async function vendorsView() {
  const head = pageHeader("Vendors", "Click a marker to see where a vendor lost points.",
    button("＋ Add vendor", "show-vendor-form", "primary-button")) +
    vendorFilters() +
    `<div id="vendor-form-area"></div>`;

  if (vendorFilter === "overdue") {
    const rows = overdueList().map(e => `<tr>
      <td><strong>${esc(e.c.name)}</strong><small>${esc(e.items.map(x => x.b.booking_name).join(", "))}</small></td>
      <td>${money(e.owed)}</td>
      <td><span style="color:#a43d3d">${STAGE[e.worst]} · ${e.maxDays} days</span></td>
      <td><div class="table-actions">${chaseButtons(e.c, reminderText(e))}
        <button class="small-button" data-open-vendor="${e.c.id}">Open</button></div></td>
    </tr>`).join("");

    return head + table(["Vendor", "Owed", "Overdue by", "Chase"], rows, "No overdue payments.");
  }

  const all = cache.contacts.filter(c => c.is_active)
    .map(c => ({ c, h: vendorHealth(c.id) }));

  let list;
  if (vendorFilter === "collection") {
    list = all.filter(v => v.h && v.h.collection < 55).sort((a, b) => a.h.collection - b.h.collection);
  } else if (vendorFilter === "timing") {
    list = all.filter(v => v.h && v.h.timing < 30).sort((a, b) => a.h.timing - b.h.timing);
  } else if (vendorFilter === "negotiation") {
    list = all.filter(v => v.h && v.h.negotiation < 15).sort((a, b) => b.h.discountPct - a.h.discountPct);
  } else {
    list = [...all].sort((a, b) => (a.h ? a.h.total : 1000) - (b.h ? b.h.total : 1000));
  }

  const rows = list.map(({ c, h }) => {
    let marker;

    if (!h) {
      const [bg, fg] = BAND_STYLE.New;
      marker = `<span class="status-pill" style="background:${bg};color:${fg};border-color:transparent">New · no bookings yet</span>`;
    } else if (vendorFilter === "collection") {
      marker = markerButton(c.id, `${bandOf(h.collection / 55 * 100)} · ${h.collection}/55`, bandOf(h.collection / 55 * 100));
    } else if (vendorFilter === "timing") {
      marker = markerButton(c.id, `${STAGE[h.worstStage]} · ${h.timing}/30`, bandOf(h.timing / 30 * 100));
    } else if (vendorFilter === "negotiation") {
      marker = markerButton(c.id, `${h.negotiation}/15 · ${h.discountPct}% off`, bandOf(h.negotiation / 15 * 100));
    } else {
      marker = markerButton(c.id, `${h.label} · ${h.total}`, h.label);
    }

    const panel = h && openVendors.has(c.id)
      ? `<tr><td colspan="4" style="background:#fafbfc">${healthPanel(h, vendorFilter)}</td></tr>`
      : "";

    return `<tr>
      <td><strong>${esc(c.name)}</strong><small>${esc(c.phone || "")}</small></td>
      <td>${h ? h.count : 0}</td>
      <td>${marker}</td>
      <td><div class="table-actions">
        <button class="small-button" data-open-vendor="${c.id}">Open</button>
        <button class="small-button" data-edit-contact="${c.id}">Edit</button>
      </div></td>
    </tr>${panel}`;
  }).join("");

  return head + table(["Vendor", "Bookings", "Health", ""], rows, "No vendors to show here.");
}

function vendorForm(existing = null) {
  const c = existing || {};

  return formCard(existing ? "Edit vendor" : "New vendor",
    `<input type="hidden" name="id" value="${esc(c.id || "")}">
    ${input("Vendor name (full name)", "name", "text", c.name || "", true)}
    ${input("Phone", "phone", "tel", c.phone || "")}`,
    "vendor-form");
}

async function vendorView() {
  const c = cache.contacts.find(x => x.id === param);
  if (!c) return notFound("Vendor");

  const h = vendorHealth(c.id);

  const items = cache.bookings
    .filter(b => b.contact_id === c.id)
    .sort((a, b) => String(b.booking_date).localeCompare(String(a.booking_date)))
    .map(b => ({ b, s: bookingStats(b) }));

  const live = items.filter(x => ["confirmed", "completed"].includes(x.b.status));
  const agreed = live.reduce((t, x) => t + x.s.agreed, 0);
  const received = live.reduce((t, x) => t + x.s.received, 0);
  const shortfall = live.reduce((t, x) => t + x.s.shortfall, 0);
  const toCome = live.filter(x => !x.s.cleared).reduce((t, x) => t + x.s.balance, 0);

  const bookingRows = items.map(({ b, s }) => `<tr>
    <td><strong>${esc(b.booking_name)}</strong><small>${esc(b.mall_name || "")}</small></td>
    <td>${date(b.booking_date)}</td>
    <td>${money(s.agreed)}</td>
    <td>${money(s.received)}</td>
    <td>${money(s.balance)}</td>
    <td>${bookingPill(b, s)}${timingNote(b, s)}</td>
    <td><button class="small-button" data-open-booking="${b.id}">Open</button></td>
  </tr>`).join("");

  const payRows = cache.transactions
    .filter(t => t.contact_id === c.id && t.transaction_type === "income" &&
      t.status === "posted" && (cache.received.get(t.id) || 0) > 0)
    .sort((a, b) => String(b.transaction_date).localeCompare(String(a.transaction_date)))
    .map(t => {
      const b = cache.bookings.find(x => x.id === t.booking_id);
      let flag = "—";

      if (b) {
        const late = dayNum(t.transaction_date) - (dayNum(b.booking_date) + 7);
        flag = late > 0
          ? `<span style="color:#a43d3d">${late} day${late === 1 ? "" : "s"} late</span>`
          : `<span style="color:#24734e">On time</span>`;
      }

      const accountId = cache.accountOf.get(t.id);

      return `<tr>
        <td>${date(t.transaction_date)}</td>
        <td>${esc(b ? b.booking_name : "—")}</td>
        <td>${accountId ? esc(accountName(accountId)) : "—"}</td>
        <td>${money(cache.received.get(t.id) || 0)}</td>
        <td>${flag}</td>
      </tr>`;
    }).join("");

  const healthBlock = h
    ? `<section class="content-card">
        <h3 class="card-title">Health · ${esc(h.label)} · ${h.total} / 100</h3>
        ${healthPanel(h, "all")}
      </section>`
    : `<div class="module-note" style="background:#f1f2f5;color:#748094">New vendor — no confirmed bookings yet, so no score.</div>`;

  return pageHeader(esc(c.name), esc(c.phone || "No phone saved"),
    `${chaseButtons(c)}<button class="secondary-button" type="button" data-edit-contact="${c.id}">Edit</button>`) +
    `<div id="vendor-form-area"></div>
    <section class="metric-grid">
      ${metric("AGREED", money(agreed), "Across all bookings")}
      ${metric("RECEIVED", money(received), "Paid so far")}
      ${metric("SHORTFALL", money(shortfall), "Unpaid on closed bookings")}
      ${metric("STILL TO COME", money(toCome), "Open balances")}
    </section>
    ${healthBlock}
    <h3 class="card-title" style="margin:6px 2px 10px">Payment history</h3>` +
    table(["Date", "Booking", "Received into", "Amount", "Timing"], payRows, "No payments yet.") +
    `<h3 class="card-title" style="margin:6px 2px 10px">Bookings</h3>` +
    table(["Booking", "Booking date", "Agreed", "Received", "Balance", "Status", ""], bookingRows, "No bookings yet.");
}

/* ---------- MALLS ---------- */

function currentContract(mallId) {
  const t = today();
  return cache.contracts.find(c => c.mall_id === mallId && c.start_date <= t && c.end_date >= t);
}

function zonesOf(contractId) {
  return cache.zones.filter(z => z.contract_id === contractId)
    .sort((a, b) => a.name.localeCompare(b.name));
}

function rentText(c) {
  return `${money(c.rent_amount)} ${c.rent_frequency === "weekly" ? "per week" : "per month"}`;
}

function mallsView() {
  const rows = [...cache.malls]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(m => {
      const c = currentContract(m.id);
      return `<tr>
        <td><strong>${esc(m.name)}</strong><small>${esc(m.address || "")}</small></td>
        <td>${c ? `${date(c.start_date)} – ${date(c.end_date)}` : "No active contract"}</td>
        <td>${c ? rentText(c) : "—"}</td>
        <td>${c ? zonesOf(c.id).reduce((s, z) => s + z.stall_count, 0) : "—"}</td>
        <td><div class="table-actions">
          <button class="small-button" data-open-mall="${m.id}">Open</button>
        </div></td>
      </tr>`;
    }).join("");

  return pageHeader("Malls", "Contracts, zones and stalls for each mall.",
    `<button class="primary-button" type="button" data-mall-form="">＋ Add mall</button>`) +
    `<div id="mall-form-area"></div>` +
    table(["Mall", "Current contract", "Rent", "Stalls", ""], rows, "No malls yet.");
}

function mallView() {
  const m = cache.malls.find(x => x.id === param);
  if (!m) return notFound("Mall");

  const contracts = cache.contracts.filter(c => c.mall_id === m.id)
    .sort((a, b) => b.start_date.localeCompare(a.start_date));

  const contractBlocks = contracts.map(c => {
    const rows = zonesOf(c.id).map(z => `<tr>
      <td><strong>${esc(z.name)}</strong></td>
      <td>${esc((z.stall_numbers || []).join(", ") || "Not numbered yet")}</td>
      <td>${z.stall_count}</td>
      <td>${money(z.price_per_day)}</td>
      <td><button class="small-button" data-zone-form="${c.id}|${z.id}">Edit</button></td>
    </tr>`).join("");

    return `<section class="content-card">
      <h3 class="card-title">${date(c.start_date)} – ${date(c.end_date)} · ${rentText(c)}</h3>
      <div class="module-actions">
        <button class="small-button" data-contract-form="${c.id}">Edit contract</button>
        <button class="small-button" data-zone-form="${c.id}|">＋ Add zone</button>
      </div>
    </section>` +
      table(["Zone", "Stall numbers", "Stalls", "Price per day", ""], rows, "No zones yet.");
  }).join("");

  const name = m.name.trim().toLowerCase();

  const bookingRows = cache.bookings
    .filter(b => b.mall_id === m.id ||
      (!b.mall_id && (b.mall_name || "").trim().toLowerCase() === name))
    .map(b => {
      const s = bookingStats(b);
      return `<tr>
        <td><strong>${esc(b.booking_name)}</strong></td>
        <td>${esc(contactName(b.contact_id))}</td>
        <td>${money(s.agreed)}</td>
        <td>${money(s.received)}</td>
        <td>${bookingPill(b, s)}</td>
        <td><button class="small-button" data-open-booking="${b.id}">Open</button></td>
      </tr>`;
    }).join("");

  return pageHeader(esc(m.name), esc(m.address || ""),
    `<button class="primary-button" type="button" data-contract-form="">＋ Add contract</button>
     <button class="secondary-button" type="button" data-mall-form="${m.id}">Edit mall</button>`) +
    `<div id="mall-form-area"></div>` +
    (contractBlocks || `<div class="module-note">No contracts yet.</div>`) +
    `<h3 class="card-title">Bookings and enquiries</h3>` +
    table(["Booking", "Vendor", "Agreed", "Received", "Status", ""], bookingRows, "No bookings yet.");
}

function mallForm(m = {}) {
  return formCard(m.id ? "Edit mall" : "New mall",
    `<input type="hidden" name="id" value="${esc(m.id || "")}">
    ${input("Mall name", "name", "text", m.name || "", true)}
    ${input("Address", "address", "text", m.address || "")}`,
    "mall-form");
}

function contractForm(c = {}) {
  return formCard(c.id ? "Edit contract" : "New contract",
    `<input type="hidden" name="id" value="${esc(c.id || "")}">
    ${input("Start date", "start_date", "date", c.start_date || today(), true)}
    ${input("End date", "end_date", "date", c.end_date || "", true)}
    ${input("Rent (₹)", "rent_amount", "number", c.rent_amount ?? "", true, 'min="0" step="0.01"')}
    ${select("Rent due", "rent_frequency", [
      { value: "monthly", label: "Monthly" },
      { value: "weekly", label: "Weekly" }
    ], c.rent_frequency || "monthly", true)}`,
    "contract-form");
}

function zoneForm(contractId, z = {}) {
  return formCard(z.id ? "Edit zone" : "New zone",
    `<input type="hidden" name="id" value="${esc(z.id || "")}">
    <input type="hidden" name="contract_id" value="${esc(contractId)}">
    ${input("Zone name", "name", "text", z.name || "", true)}
    ${input("Price per stall per day (₹)", "price_per_day", "number", z.price_per_day ?? "", true, 'min="0" step="0.01"')}
    ${input("Stall numbers (e.g. A1-A10, A15)", "stall_numbers", "text", (z.stall_numbers || []).join(", "), true)}`,
    "zone-form");
}

/* "A1-A5, B2" becomes A1, A2, A3, A4, A5, B2 */
function parseStalls(text) {
  const out = [];

  for (const part of text.split(",").map(s => s.trim().toUpperCase()).filter(Boolean)) {
    const r = part.match(/^([A-Z]*)(\d+)\s*-\s*([A-Z]*)(\d+)$/);

    if (!r) {
      out.push(part);
      continue;
    }

    const from = Number(r[2]);
    const to = Number(r[4]);

    if ((r[3] && r[3] !== r[1]) || to < from || to - from > 500) {
      throw new Error("Check this stall range: " + part);
    }

    for (let n = from; n <= to; n++) out.push(r[1] + n);
  }

  if (!out.length) throw new Error("Enter at least one stall number.");
  if (new Set(out).size !== out.length) throw new Error("A stall number is repeated.");

  return out;
}

/* ---------- SAVING ---------- */

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function nullable(value) {
  return value === "" || value === undefined ? null : value;
}

async function saveRow(tableName, id, values) {
  const request = id
    ? db.from(tableName).update(values).eq("id", id).eq("workspace_id", WORKSPACE_ID)
    : db.from(tableName).insert({ ...values, workspace_id: WORKSPACE_ID });

  const { error } = await request;
  if (error) throw error;
}

async function saveMall(form) {
  const f = formData(form);
  const name = f.name.trim();

  if (!name) throw new Error("Enter the mall's name.");

  if (cache.malls.some(m => m.id !== f.id && m.name.trim().toLowerCase() === name.toLowerCase())) {
    throw new Error("This mall already exists.");
  }

  const values = { name, address: nullable(f.address) };
  if (!f.id) values.is_active = true;

  await saveRow("malls", f.id, values);
  notify("Mall saved.");
  await refresh();
}

async function saveContract(form) {
  const f = formData(form);

  if (f.end_date < f.start_date) {
    throw new Error("The end date cannot be before the start date.");
  }

  const overlap = cache.contracts.some(c => c.mall_id === param && c.id !== f.id &&
    f.start_date <= c.end_date && f.end_date >= c.start_date);

  if (overlap) throw new Error("These dates overlap another contract for this mall.");

  const values = {
    mall_id: param,
    start_date: f.start_date,
    end_date: f.end_date,
    rent_amount: round2(f.rent_amount),
    rent_frequency: f.rent_frequency
  };

  if (!f.id) {
    values.total_stalls = 0;
    values.created_by = session.user.id;
  }

  await saveRow("mall_contracts", f.id, values);
  notify("Contract saved.");
  await refresh();
}

async function saveZone(form) {
  const f = formData(form);
  const stalls = parseStalls(f.stall_numbers);
  const others = zonesOf(f.contract_id).filter(z => z.id !== f.id);
  const used = new Set(others.flatMap(z => z.stall_numbers || []));
  const clash = stalls.find(s => used.has(s));

  if (clash) throw new Error(`Stall ${clash} is already in another zone.`);

  await saveRow("contract_zones", f.id, {
    contract_id: f.contract_id,
    name: f.name.trim(),
    price_per_day: round2(f.price_per_day),
    stall_numbers: stalls,
    stall_count: stalls.length
  });

  const total = others.reduce((s, z) => s + z.stall_count, 0) + stalls.length;
  await saveRow("mall_contracts", f.contract_id, { total_stalls: total });

  notify("Zone saved.");
  await refresh();
}

async function createEntry({ type, entryDate, amount, description, accountId, contactId, bookingId }) {
  const { data: created, error: insertError } = await db
    .from("financial_transactions")
    .insert({
      workspace_id: WORKSPACE_ID,
      transaction_type: type,
      transaction_date: entryDate,
      description,
      amount,
      category_id: null,
      contact_id: contactId,
      booking_id: bookingId,
      status: "draft",
      created_by: session.user.id
    })
    .select("id")
    .single();

  if (insertError) throw insertError;

  const id = created.id;

  const { error: postError } = await db.rpc("post_financial_transaction", {
    p_transaction_id: id
  });

  if (postError) {
    await db.from("financial_transactions").delete()
      .eq("id", id).eq("workspace_id", WORKSPACE_ID).eq("status", "draft");
    throw postError;
  }

  const method = cache.accounts.find(a => a.id === accountId)?.account_type || "other";

  const { error: payError } = await db.rpc("record_payment", {
    p_workspace_id: WORKSPACE_ID,
    p_payment_type: type === "income" ? "received" : "paid",
    p_amount: amount,
    p_account_id: accountId,
    p_payment_method: method,
    p_payment_date: new Date(entryDate + "T12:00:00+05:30").toISOString(),
    p_contact_id: contactId,
    p_booking_id: bookingId,
    p_transaction_reference: null,
    p_notes: null,
    p_allocations: [{ transaction_id: id, amount }]
  });

  if (payError) {
    const { error: cleanupError } = await db.rpc("reverse_financial_transaction", {
      p_transaction_id: id
    });

    throw new Error(cleanupError
      ? `Could not record the money (${payError.message}) and the entry could not be cleaned up. Please check the ${type} page.`
      : payError.message);
  }

  return id;
}

async function saveIncome(form) {
  const f = formData(form);
  const amount = round2(f.amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Enter an amount greater than zero.");
  }

  let booking = null;
  let stats = null;

  if (f.booking_id) {
    booking = cache.bookings.find(b => b.id === f.booking_id);
    if (!booking) throw new Error("Booking not found.");
    stats = bookingStats(booking);

    if (amount > stats.balance + 0.005) {
      throw new Error(`This is more than the balance left (${money(stats.balance)}). Edit the agreed amount first if it has changed.`);
    }
  }

  await createEntry({
    type: "income",
    entryDate: f.transaction_date,
    amount,
    description: f.description.trim(),
    accountId: f.account_id,
    contactId: booking ? booking.contact_id : null,
    bookingId: booking ? booking.id : null
  });

  if (booking) {
    const closes = f.final === "final" || stats.received + amount >= stats.agreed - 0.005;

    if (closes) {
      const { error } = await db.from("bookings")
        .update({ status: "completed" })
        .eq("id", booking.id)
        .eq("workspace_id", WORKSPACE_ID);

      if (error) {
        notify("Payment saved, but the booking could not be closed: " + error.message, true);
        await refresh();
        return;
      }
    }
  }

  notify("Income saved.");
  await refresh();
}

async function saveExpense(form) {
  const f = formData(form);
  const amount = round2(f.amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Enter an amount greater than zero.");
  }

  await createEntry({
    type: "expense",
    entryDate: f.transaction_date,
    amount,
    description: f.description.trim(),
    accountId: f.account_id,
    contactId: nullable(f.contact_id),
    bookingId: nullable(f.booking_id)
  });

  notify("Expense saved.");
  await refresh();
}

async function saveBooking(form) {
  const f = formData(form);
  const id = f.id;

  const quoted = round2(f.quoted_amount);
  const agreed = round2(f.agreed_amount);

  if (!Number.isFinite(quoted) || !Number.isFinite(agreed) || quoted < 0 || agreed < 0) {
    throw new Error("Enter valid quoted and agreed amounts.");
  }

  if (agreed > quoted + 0.005) {
    throw new Error("The agreed amount cannot be more than the quoted amount.");
  }

  let contactId = nullable(f.contact_id);
  const newVendor = (f.new_vendor || "").trim();

  if (!contactId && !newVendor) {
    throw new Error("Choose a vendor or type a new vendor name.");
  }

  if (newVendor) {
    const existing = cache.contacts.find(c => c.name.trim().toLowerCase() === newVendor.toLowerCase());

    if (existing) {
      contactId = existing.id;
    } else {
      const { data, error } = await db.from("contacts").insert({
        workspace_id: WORKSPACE_ID,
        name: newVendor,
        contact_type: "vendor",
        phone: nullable((f.new_vendor_phone || "").trim()),
        is_active: true
      }).select("id").single();

      if (error) throw error;
      contactId = data.id;
    }
  }

  const payload = {
    workspace_id: WORKSPACE_ID,
    booking_name: f.booking_name.trim(),
    contact_id: contactId,
    mall_name: nullable(f.mall_name),
    booking_date: f.booking_date,
    quoted_amount: quoted,
    discount_amount: round2(quoted - agreed),
    agreed_amount: agreed,
    status: f.status,
    notes: nullable(f.notes)
  };

  if (id) {
    const { error } = await db.from("bookings").update(payload)
      .eq("id", id).eq("workspace_id", WORKSPACE_ID);
    if (error) throw error;
  } else {
    payload.created_by = session.user.id;
    const { error } = await db.from("bookings").insert(payload);
    if (error) throw error;
  }

  notify(id ? "Booking updated." : "Booking created.");
  await refresh();
}

async function saveVendor(form) {
  const f = formData(form);
  const id = f.id;
  const name = f.name.trim();

  if (!name) throw new Error("Enter the vendor's name.");

  if (id) {
    const { error } = await db.from("contacts")
      .update({ name, phone: nullable(f.phone) })
      .eq("id", id).eq("workspace_id", WORKSPACE_ID);
    if (error) throw error;
  } else {
    const { error } = await db.from("contacts").insert({
      workspace_id: WORKSPACE_ID,
      name,
      contact_type: "vendor",
      phone: nullable(f.phone),
      is_active: true
    });
    if (error) throw error;
  }

  notify(id ? "Vendor updated." : "Vendor added.");
  await refresh();
}

async function saveRange(form) {
  const f = formData(form);

  if (!f.from || !f.to) throw new Error("Choose both dates.");
  if (f.to < f.from) throw new Error("The end date cannot be before the start date.");

  finFrom = f.from;
  finTo = f.to;
  await render();
}

async function undoEntry(id) {
  const tx = cache.transactions.find(t => t.id === id);
  if (!tx) return;

  const message = tx.status === "draft"
    ? "Delete this draft entry?"
    : "Undo this entry? It will stop counting.";

  if (!confirm(message)) return;

  try {
    if (tx.status === "draft") {
      const { error } = await db.from("financial_transactions").delete()
        .eq("id", id).eq("workspace_id", WORKSPACE_ID).eq("status", "draft");
      if (error) throw error;
    } else {
      const paymentIds = [...new Set(
        cache.allocations.filter(a => a.financial_transaction_id === id).map(a => a.payment_id)
      )].filter(pid => cache.payments.find(p => p.id === pid)?.status === "recorded");

      for (const pid of paymentIds) {
        if (cache.allocations.some(a => a.payment_id === pid && a.financial_transaction_id !== id)) {
          throw new Error("This payment is shared with other entries, so it cannot be undone here.");
        }
      }

      for (const pid of paymentIds) {
        const { error } = await db.rpc("reverse_payment", { p_payment_id: pid });
        if (error) throw error;
      }

      const { error } = await db.rpc("reverse_financial_transaction", { p_transaction_id: id });
      if (error) throw error;

      const booking = cache.bookings.find(b => b.id === tx.booking_id);

      if (booking && tx.transaction_type === "income" && booking.status === "completed") {
        const { error: bookingError } = await db.from("bookings")
          .update({ status: "confirmed" })
          .eq("id", booking.id).eq("workspace_id", WORKSPACE_ID);
        if (bookingError) throw bookingError;
      }
    }
  } catch (error) {
    await refresh().catch(() => {});
    throw error;
  }

  notify("Done.");
  await refresh();
}

/* ---------- FORM DISPLAY ---------- */

function showForm(areaId, html) {
  const area = $("#" + areaId);
  if (!area) return;

  area.innerHTML = html;
  labelTables(area);
  area.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------- EVENT HANDLERS ---------- */

document.addEventListener("click", async event => {
  try {
    const nav = event.target.closest(".nav-item[data-page]");
    if (nav) {
      $("#sidebar")?.classList.remove("open");
      $("#sidebar-backdrop")?.classList.remove("show");
      await go(nav.dataset.page);
      return;
    }

    if (event.target.closest("[data-back]")) {
      history.back();
      return;
    }

    const actionButton = event.target.closest("[data-action]");
    if (actionButton) {
      const action = actionButton.dataset.action;

      if (action === "show-income-form") showForm("entry-form-area", incomeForm());
      else if (action === "show-expense-form") showForm("entry-form-area", expenseForm());
      else if (action === "show-booking-form") showForm("booking-form-area", bookingForm());
      else if (action === "show-vendor-form") showForm("vendor-form-area", vendorForm());
      else if (action === "quick-booking") {
        await go("bookings");
        showForm("booking-form-area", bookingForm());
      }
      return;
    }

    const openMall = event.target.closest("[data-open-mall]");
    if (openMall) {
      await go("mall", openMall.dataset.openMall);
      return;
    }

    const mallButton = event.target.closest("[data-mall-form]");
    if (mallButton) {
      const record = cache.malls.find(m => m.id === mallButton.dataset.mallForm);
      showForm("mall-form-area", mallForm(record));
      return;
    }

    const contractButton = event.target.closest("[data-contract-form]");
    if (contractButton) {
      const record = cache.contracts.find(c => c.id === contractButton.dataset.contractForm);
      showForm("mall-form-area", contractForm(record));
      return;
    }

    const zoneButton = event.target.closest("[data-zone-form]");
    if (zoneButton) {
      const [contractId, zoneId] = zoneButton.dataset.zoneForm.split("|");
      const record = cache.zones.find(z => z.id === zoneId);
      showForm("mall-form-area", zoneForm(contractId, record));
      return;
    }

    const openBooking = event.target.closest("[data-open-booking]");
    if (openBooking) {
      await go("booking", openBooking.dataset.openBooking);
      return;
    }

    const openVendor = event.target.closest("[data-open-vendor]");
    if (openVendor) {
      await go("vendor", openVendor.dataset.openVendor);
      return;
    }

    const openPeriod = event.target.closest("[data-open-period]");
    if (openPeriod) {
      await go("period", openPeriod.dataset.openPeriod);
      return;
    }

    const fmode = event.target.closest("[data-fmode]");
    if (fmode) {
      finMode = fmode.dataset.fmode;
      await render();
      return;
    }

    const addPayment = event.target.closest("[data-add-payment]");
    if (addPayment) {
      showForm("booking-form-area", incomeForm(addPayment.dataset.addPayment));
      return;
    }

    const editBooking = event.target.closest("[data-edit-booking]");
    if (editBooking) {
      const record = cache.bookings.find(b => b.id === editBooking.dataset.editBooking);
      if (record) showForm("booking-form-area", bookingForm(record));
      return;
    }

    const editContact = event.target.closest("[data-edit-contact]");
    if (editContact) {
      const record = cache.contacts.find(c => c.id === editContact.dataset.editContact);
      if (record) showForm("vendor-form-area", vendorForm(record));
      return;
    }

    const undo = event.target.closest("[data-undo]");
    if (undo) {
      await undoEntry(undo.dataset.undo);
      return;
    }

    const filter = event.target.closest("[data-vfilter]");
    if (filter) {
      vendorFilter = filter.dataset.vfilter;
      await render();
      return;
    }

    const toggleVendor = event.target.closest("[data-toggle-vendor]");
    if (toggleVendor) {
      const id = toggleVendor.dataset.toggleVendor;
      if (openVendors.has(id)) openVendors.delete(id);
      else openVendors.add(id);
      await render();
      return;
    }

    if (event.target.closest("#menu-button")) {
      $("#sidebar")?.classList.toggle("open");
      $("#sidebar-backdrop")?.classList.toggle("show");
      return;
    }

    if (event.target.closest("#sidebar-backdrop")) {
      $("#sidebar")?.classList.remove("open");
      $("#sidebar-backdrop")?.classList.remove("show");
      return;
    }

    if (event.target.closest("#logout-button")) {
      const { error } = await db.auth.signOut();
      if (error) throw error;
      return;
    }

    if (event.target.closest("#retry-load")) {
      await refresh();
      return;
    }
  } catch (error) {
    fail(error);
  }
});

document.addEventListener("change", event => {
  const el = event.target;
  const form = el.form;

  if (!form || form.getAttribute("id") !== "income-form" || el.name !== "booking_id") return;

  form.querySelector(".final-row")?.classList.toggle("hidden", !el.value);

  const booking = cache.bookings.find(b => b.id === el.value);
  const amountField = form.querySelector('[name="amount"]');

  if (booking && amountField && !amountField.value) {
    amountField.value = bookingStats(booking).balance || "";
  }
});

document.addEventListener("submit", async event => {
  const form = event.target;

  const handlers = {
    "income-form": saveIncome,
    "expense-form": saveExpense,
    "booking-form": saveBooking,
    "vendor-form": saveVendor,
    "range-form": saveRange,
    "mall-form": saveMall,
    "contract-form": saveContract,
    "zone-form": saveZone
  };

  const handler = handlers[form.getAttribute("id")];
  if (!handler) return;

  event.preventDefault();

  const submitButton = form.querySelector('button[type="submit"]');
  if (submitButton) submitButton.disabled = true;

  try {
    await handler(form);
  } catch (error) {
    fail(error);
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
});

/* ---------- LOGIN AND STARTUP ---------- */

function showLogin(message = "") {
  $("#login-view").classList.remove("hidden");
  $("#app-view").classList.add("hidden");

  const messageEl = $("#login-message");
  if (messageEl) messageEl.textContent = message;
}

async function showWorkspace(currentSession) {
  session = currentSession;

  if (!session) {
    showLogin();
    return;
  }

  $("#login-view").classList.add("hidden");
  $("#app-view").classList.remove("hidden");

  const userName = nameOf(session.user);

  if ($("#signed-in-name")) $("#signed-in-name").textContent = userName;
  if ($("#signed-in-email")) $("#signed-in-email").textContent = session.user.email || "";
  if ($("#user-avatar")) $("#user-avatar").textContent = initials(userName);
  if ($("#connection-label")) $("#connection-label").textContent = "Connected";

  page = "dashboard";
  param = "";
  vendorFilter = "all";
  finMode = "daily";
  openVendors.clear();
  history.replaceState({ page, param }, "");

  try {
    await refresh();
  } catch (error) {
    fail(error);
    $("#page-content").innerHTML =
      `<section class="content-card"><h3>Unable to load workspace</h3>
      <p>${esc(error.message || error)}</p>
      <button class="primary-button" type="button" id="retry-load">Try again</button></section>`;
  }
}

const loginForm = $("#login-form");

if (loginForm) {
  loginForm.addEventListener("submit", async event => {
    event.preventDefault();

    const email = $("#email").value.trim();
    const password = $("#password").value;
    const loginButton = $("#login-button");
    const message = $("#login-message");

    if (message) message.textContent = "";
    loginButton.disabled = true;
    loginButton.textContent = "Signing in...";

    try {
      const { data, error } = await db.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await showWorkspace(data.session);
    } catch (error) {
      console.error(error);
      if (message) message.textContent = error.message || "Unable to sign in.";
    } finally {
      loginButton.disabled = false;
      loginButton.textContent = "Sign In";
    }
  });
}

db.auth.onAuthStateChange((event, newSession) => {
  if (event === "INITIAL_SESSION") return;

  if (!newSession) {
    session = null;
    showLogin();
    return;
  }

  if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
    session = newSession;
  }
});

async function startApp() {
  try {
    const { data, error } = await db.auth.getSession();
    if (error) throw error;

    if (data.session) {
      await showWorkspace(data.session);
    } else {
      showLogin();
    }
  } catch (error) {
    fail(error);
    showLogin("Unable to connect. Please refresh and try again.");
  }
}

startApp();