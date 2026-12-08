import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://rxnbuniindlhsgogpceb.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ZwMLXlZKDDLDJ7Z4Y5nxtQ_yK5NH5DR";
const WORKSPACE_ID = "a9b1e10e-54c2-4e81-9a8a-3d8a6e92c701";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = (selector) => document.querySelector(selector);

const loginView = $("#login-view");
const appView = $("#app-view");
const loginForm = $("#login-form");
const loginButton = $("#login-button");
const loginMessage = $("#login-message");
const logoutButton = $("#logout-button");
const workspaceMessage = $("#workspace-message");
const sidebar = $("#sidebar");
const backdrop = $("#sidebar-backdrop");

const pageDefinitions = {
  dashboard: { title: "Dashboard", heading: "Your business at a glance", description: "A shared overview of Make a Wish. Financial figures will appear here once the transaction and ledger screens are connected.", icon: "⌂", next: "The dashboard will calculate income, expenses, receivables, payables and account balances from posted journal entries—not manually entered totals." },
  income: { title: "Income", heading: "Income & receivables", description: "Record income when it is earned, even when the customer will pay later. Track the amount due and link collections to the original income record.", icon: "＋", next: "Next build: income categories, customer or sponsor, event/booking link, earned date, amount, draft review and secure posting." },
  expenses: { title: "Expenses", heading: "Expenses & payables", description: "Record business costs when they are incurred, whether they are paid immediately or remain outstanding with a vendor.", icon: "－", next: "Next build: expense categories, vendor, event/booking link, incurred date, amount, payable tracking and secure posting." },
  payments: { title: "Payments", heading: "Collections & payments", description: "Record money actually received or paid through cash, bank or UPI. Payments will be allocated to the relevant income or expense records.", icon: "↔", next: "The payment engine is installed in Supabase. The interface will call its secure record_payment and reverse_payment functions; refunds will be designed separately." },
  bookings: { title: "Bookings", heading: "Events & bookings", description: "Keep event, stall, activity and vendor booking commitments together, including dates, venues, agreed amounts and instalments.", icon: "▦", next: "Next build: create and manage bookings, booking status, parties, venue details, agreed value and linked income/expense records." },
  contacts: { title: "Contacts", heading: "Vendors & business contacts", description: "Maintain a shared directory of vendors, customers, sponsors, malls, suppliers and other business contacts.", icon: "♙", next: "Next build: contact profiles, contact type, phone/email, notes and links to bookings and financial records." },
  accounts: { title: "Accounts", heading: "Cash, bank & account balances", description: "View the chart of accounts and balances derived from posted journal entries. Cash, bank and UPI are tracked separately from receivables and payables.", icon: "▤", next: "Next build: account list, opening balance setup and ledger-based balances. Refundable deposits and transfers will remain balance-sheet items." },
  reports: { title: "Reports", heading: "Business reports", description: "Review accrual-based performance and cash movement separately, with drill-down to the underlying records.", icon: "▥", next: "Next build: profit and loss, cash flow, receivables ageing, payables, event profitability and account summaries." },
  audit: { title: "Audit log", heading: "Activity & change history", description: "Review important changes to financial records and the actions taken by each authorised workspace member.", icon: "◷", next: "Next build: searchable audit history with actor, action, date and before/after details, plus safe reversal history." },
  settings: { title: "Settings", heading: "Workspace settings", description: "Manage the shared workspace preferences, categories and controlled setup options.", icon: "⚙", next: "Next build: category management, business preferences, opening balances, user display details and export settings." }
};

let currentPage = "dashboard";
let activeSession = null;

function displayName(user) {
  const metadata = user?.user_metadata || {};
  return metadata.full_name || metadata.name || (user?.email ? user.email.split("@")[0] : "Team member");
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join("") || "MW";
}

function showLogin(message = "") {
  activeSession = null;
  loginView.classList.remove("hidden");
  appView.classList.add("hidden");
  loginMessage.textContent = message;
  closeSidebar();
}

function closeSidebar() {
  sidebar.classList.remove("open");
  backdrop.classList.remove("show");
}

function openSidebar() {
  sidebar.classList.add("open");
  backdrop.classList.add("show");
}

function setPage(page) {
  if (!pageDefinitions[page]) return;
  currentPage = page;
  const definition = pageDefinitions[page];
  $("#page-title").textContent = definition.title;
  document.querySelectorAll("[data-page]").forEach(button => {
    if (button.classList.contains("nav-item")) {
      const selected = button.dataset.page === page;
      button.classList.toggle("active", selected);
      if (selected) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
  });

  if (page === "dashboard") {
    $("#page-content").innerHTML = dashboardMarkup();
    $("#today-label").textContent = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date());
    $("#welcome-heading").textContent = `Welcome back, ${displayName(activeSession?.user).split(" ")[0]}`;
  } else {
    $("#page-content").innerHTML = `
      <section class="module-intro">
        <p class="eyebrow">WORKSPACE MODULE</p>
        <h2>${definition.heading}</h2>
        <p>${definition.description}</p>
      </section>
      <section class="module-placeholder">
        <div class="placeholder-mark">${definition.icon}</div>
        <h3>This section is being built</h3>
        <p>We are building this module in stages and will connect it to the shared Supabase workspace only after its accounting and permission rules are ready.</p>
        <div class="next-step"><strong>Planned next:</strong> ${definition.next}</div>
      </section>
      <footer class="page-footer">Make a Wish · Shared business workspace · No financial records can be created from this screen yet.</footer>`;
  }
  closeSidebar();
  $("#page-content").focus({ preventScroll: true });
}

function dashboardMarkup() {
  return `
    <section class="welcome-row">
      <div><p class="eyebrow">OVERVIEW</p><h2 id="welcome-heading">Welcome back</h2><p class="muted">Your shared workspace is ready. Here's the current setup status.</p></div>
      <div class="date-chip" id="today-label"></div>
    </section>
    <section class="metric-grid" aria-label="Financial overview">
      <article class="metric-card"><div class="metric-top"><span class="metric-icon income-icon">＋</span><span class="metric-caption">INCOME</span></div><strong class="metric-value">—</strong><span class="metric-note">Available when transaction screens are connected</span></article>
      <article class="metric-card"><div class="metric-top"><span class="metric-icon expense-icon">－</span><span class="metric-caption">EXPENSES</span></div><strong class="metric-value">—</strong><span class="metric-note">Available when transaction screens are connected</span></article>
      <article class="metric-card"><div class="metric-top"><span class="metric-icon receivable-icon">↗</span><span class="metric-caption">TO COLLECT</span></div><strong class="metric-value">—</strong><span class="metric-note">Receivables will be calculated from the ledger</span></article>
      <article class="metric-card"><div class="metric-top"><span class="metric-icon payable-icon">↙</span><span class="metric-caption">TO PAY</span></div><strong class="metric-value">—</strong><span class="metric-note">Payables will be calculated from the ledger</span></article>
    </section>
    <section class="dashboard-columns">
      <article class="panel setup-panel">
        <div class="panel-heading"><div><p class="eyebrow">GETTING READY</p><h3>Workspace foundation</h3></div><span class="neutral-pill">In progress</span></div>
        <div class="setup-list">
          <div class="setup-row"><span class="check-icon">✓</span><div><strong>Shared workspace connected</strong><span>Both authorised users can access the same workspace.</span></div><span class="row-status complete">Ready</span></div>
          <div class="setup-row"><span class="check-icon">✓</span><div><strong>Secure sign-in enabled</strong><span>Email and password authentication with persistent sessions.</span></div><span class="row-status complete">Ready</span></div>
          <div class="setup-row"><span class="pending-icon">○</span><div><strong>Transaction screens</strong><span>Income, expenses and payment workflows are being built.</span></div><span class="row-status pending">Next</span></div>
          <div class="setup-row"><span class="pending-icon">○</span><div><strong>Reports and reconciliation</strong><span>Financial totals will be calculated from posted journal entries.</span></div><span class="row-status pending">Later</span></div>
        </div>
      </article>
      <article class="panel shortcuts-panel">
        <div class="panel-heading"><div><p class="eyebrow">NAVIGATION</p><h3>Workspace modules</h3></div></div>
        <p class="muted panel-description">Choose a section to see what it will contain.</p>
        <div class="shortcut-list">
          <button class="shortcut-item" type="button" data-page="income"><span class="shortcut-icon">＋</span><span><strong>Income</strong><small>Earned income and receivables</small></span><span class="shortcut-arrow">→</span></button>
          <button class="shortcut-item" type="button" data-page="expenses"><span class="shortcut-icon">－</span><span><strong>Expenses</strong><small>Costs, vendors and payables</small></span><span class="shortcut-arrow">→</span></button>
          <button class="shortcut-item" type="button" data-page="bookings"><span class="shortcut-icon">▦</span><span><strong>Bookings</strong><small>Events, stalls and commitments</small></span><span class="shortcut-arrow">→</span></button>
          <button class="shortcut-item" type="button" data-page="contacts"><span class="shortcut-icon">♙</span><span><strong>Contacts</strong><small>Vendors, malls and customers</small></span><span class="shortcut-arrow">→</span></button>
        </div>
      </article>
    </section>
    <p id="workspace-message" class="workspace-message" role="status" aria-live="polite"></p>
    <footer class="page-footer">Make a Wish · Shared business workspace · Financial figures will appear after ledger modules are connected.</footer>`;
}


async function showWorkspace(session) {
  if (!session) return showLogin();
  activeSession = session;
  loginView.classList.add("hidden");
  appView.classList.remove("hidden");

  const name = displayName(session.user);
  $("#signed-in-name").textContent = name;
  $("#signed-in-email").textContent = session.user.email || "";
  $("#user-avatar").textContent = initials(name);
  $("#connection-label").textContent = "Checking workspace…";
  $("#connection-label").previousElementSibling.style.background = "#d9ad5b";

  const { data, error } = await supabase
    .from("workspaces")
    .select("id, name, currency")
    .eq("id", WORKSPACE_ID)
    .single();

  if (error) {
    $("#connection-label").textContent = "Workspace connection issue";
    workspaceMessage.textContent = "You are signed in, but the workspace could not be loaded. Please check your workspace membership and database permissions.";
    console.error("Workspace lookup failed:", error.message);
  } else {
    $("#connection-label").textContent = `${data.name} · ${data.currency}`;
    $("#connection-label").previousElementSibling.style.background = "#65c68f";
    workspaceMessage.textContent = "Shared workspace connected. Financial modules are not enabled yet.";
  }
  const connectionMessage = error
    ? "You are signed in, but the workspace could not be loaded. Please check your workspace membership and database permissions."
    : "Shared workspace connected. Financial modules are not enabled yet.";
  setPage(currentPage);
  $("#workspace-message").textContent = connectionMessage;
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginMessage.textContent = "";
  loginButton.disabled = true;
  loginButton.textContent = "Signing in…";
  const email = $("#email").value.trim();
  const password = $("#password").value;
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  loginButton.disabled = false;
  loginButton.textContent = "Sign in";
  if (error) {
    loginMessage.textContent = error.message;
    return;
  }
  await showWorkspace(data.session);
});

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  const { error } = await supabase.auth.signOut();
  logoutButton.disabled = false;
  if (error) {
    workspaceMessage.textContent = `Sign out failed: ${error.message}`;
    return;
  }
  showLogin("You have signed out.");
});

$("#menu-button").addEventListener("click", openSidebar);
backdrop.addEventListener("click", closeSidebar);
document.addEventListener("click", (event) => {
  const pageButton = event.target.closest("[data-page]");
  if (pageButton) setPage(pageButton.dataset.page);
});

const { data: { session } } = await supabase.auth.getSession();
if (session) await showWorkspace(session);
else showLogin();

supabase.auth.onAuthStateChange((_event, sessionNow) => {
  if (sessionNow) showWorkspace(sessionNow);
  else showLogin();
});
