import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://rxnbuniindlhsgogpceb.supabase.co";
const SUPABASE_KEY = "sb_publishable_ZwMLXlZKDDLDJ7Z4Y5nxtQ_yK5NH5DR";
const WORKSPACE_ID = "a9b1e10e-54c2-4e81-9a8a-3d8a6e92c701";

const db = createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = s => document.querySelector(s);
const money = n => new Intl.NumberFormat("en-IN", {
  style:"currency", currency:"INR", maximumFractionDigits:2
}).format(Number(n || 0));
const date = d => d ? new Date(d).toLocaleDateString("en-IN") : "—";
const today = () => new Date().toISOString().slice(0,10);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[c]));
const uid = () => crypto.randomUUID();

let session = null;
let page = "dashboard";
let cache = {contacts:[],bookings:[],accounts:[],categories:[],transactions:[],payments:[]};
let toastTimer;

function notify(message, error=false) {
  const el = $("#toast");
  el.textContent = message;
  el.style.background = error ? "#8e3030" : "#111d30";
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3500);
}

function fail(error) {
  console.error(error);
  notify(error?.message || String(error), true);
}

function nameOf(user) {
  return user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] || "Team member";
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0,2)
    .map(x => x[0].toUpperCase()).join("") || "MW";
}

function statusPill(status) {
  return `<span class="status-pill ${esc(status)}">${esc(status)}</span>`;
}

function pageHeader(title, subtitle, action="") {
  return `<div class="module-header">
    <div><p class="eyebrow">MAKE A WISH / WORKSPACE</p>
    <h2>${title}</h2><p>${subtitle}</p></div>
    <div class="module-actions">${action}</div>
  </div>`;
}

function button(label, action, cls="secondary-button") {
  return `<button class="${cls}" type="button" data-action="${action}">${label}</button>`;
}

function input(label, name, type="text", value="", required=false, extra="") {
  return `<div><label>${label}${required?" *":""}</label>
    <input name="${name}" type="${type}" value="${esc(value)}"
      ${required?"required":""} ${extra}></div>`;
}

function select(label, name, options, selected="", required=false) {
  return `<div><label>${label}${required?" *":""}</label>
    <select name="${name}" ${required?"required":""}>
      <option value="">Select ${label.toLowerCase()}</option>
      ${options.map(o => {
        const v = typeof o === "string" ? o : o.value;
        const t = typeof o === "string" ? o : o.label;
        return `<option value="${esc(v)}" ${v===selected?"selected":""}>${esc(t)}</option>`;
      }).join("")}
    </select></div>`;
}

function textarea(label,name,value="") {
  return `<div class="full"><label>${label}</label>
    <textarea name="${name}">${esc(value)}</textarea></div>`;
}

function formCard(title, contents, id="record-form") {
  return `<section class="content-card"><h3 class="card-title">${title}</h3>
    <form id="${id}"><div class="form-grid">${contents}</div>
    <div class="form-actions">
      <button type="reset" class="secondary-button">Clear</button>
      <button type="submit" class="primary-button">Save</button>
    </div></form></section>`;
}

function table(headers, rows, empty="No records found.") {
  return `<div class="content-card table-wrap"><table>
    <thead><tr>${headers.map(h=>`<th>${h}</th>`).join("")}</tr></thead>
    <tbody>${rows || `<tr><td colspan="${headers.length}" class="table-empty">${empty}</td></tr>`}</tbody>
  </table></div>`;
}

async function query(tableName, columns="*") {
  const {data,error} = await db.from(tableName).select(columns)
    .eq("workspace_id",WORKSPACE_ID);
  if(error) throw error;
  return data || [];
}

async function loadBase() {
  const [contacts,bookings,accounts,categories,transactions,payments] =
    await Promise.all([
      query("contacts"),
      query("bookings"),
      query("accounts"),
      query("categories"),
      query("financial_transactions"),
      query("payments")
    ]);
  cache = {contacts,bookings,accounts,categories,transactions,payments};
}

function contactName(id) {
  return cache.contacts.find(x=>x.id===id)?.name || "—";
}
function bookingName(id) {
  return cache.bookings.find(x=>x.id===id)?.booking_name || "—";
}
function accountName(id) {
  return cache.accounts.find(x=>x.id===id)?.name || "—";
}
function categoryName(id) {
  return cache.categories.find(x=>x.id===id)?.name || "Uncategorised";
}
function contactOptions() {
  return cache.contacts.filter(x=>x.is_active).map(x=>({value:x.id,label:x.name}));
}
function bookingOptions() {
  return cache.bookings.filter(x=>x.status!=="cancelled")
    .map(x=>({value:x.id,label:x.booking_name}));
}
function accountOptions() {
  return cache.accounts.filter(x=>x.is_active && ["cash","bank","upi"].includes(x.account_type))
    .map(x=>({value:x.id,label:`${x.name} (${x.account_type})`}));
}
function categoryOptions(type) {
  return cache.categories.filter(x=>x.is_active && x.category_type===type)
    .map(x=>({value:x.id,label:x.name}));
}

async function refresh() {
  await loadBase();
  await render();
}

async function render() {
  document.querySelectorAll(".nav-item").forEach(b =>
    b.classList.toggle("active",b.dataset.page===page));
  $("#page-title").textContent = ({
    dashboard:"Dashboard",income:"Income",expenses:"Expenses",
    payments:"Payments",bookings:"Bookings",contacts:"Contacts",
    accounts:"Accounts",reports:"Reports",audit:"Audit log",settings:"Settings"
  })[page] || "Workspace";

  const views = {
    dashboard: dashboardView,
    contacts: contactsView,
    bookings: bookingsView,
    income: () => transactionView("income"),
    expenses: () => transactionView("expense"),
    payments: paymentsView,
    accounts: accountsView,
    reports: reportsView,
    audit: auditView,
    settings: settingsView
  };
  $("#page-content").innerHTML = await views[page]();
  $("#page-content").focus({preventScroll:true});
}

function outstanding(transaction) {
  const allocated = cache.payments
    .filter(p=>p.status==="recorded" &&
      p.payment_type===(transaction.transaction_type==="income"?"received":"paid"))
    .reduce((sum,p)=>{
      const allocs = p.payment_allocations || [];
      return sum + allocs.filter(a=>a.financial_transaction_id===transaction.id)
        .reduce((s,a)=>s+Number(a.allocated_amount),0);
    },0);
  return Math.max(0,Number(transaction.amount)-allocated);
}

async function loadAllocations() {
  const {data,error} = await db.from("payment_allocations")
    .select("payment_id,financial_transaction_id,allocated_amount")
    .eq("workspace_id",WORKSPACE_ID);
  if(error) throw error;
  const map = new Map();
  for(const a of data || []) {
    if(!map.has(a.payment_id)) map.set(a.payment_id,[]);
    map.get(a.payment_id).push(a);
  }
  cache.payments = cache.payments.map(p=>({...p,payment_allocations:map.get(p.id)||[]}));
}

async function dashboardView() {
  await loadAllocations();
  const posted = cache.transactions.filter(t=>t.status==="posted");
  const income = posted.filter(t=>t.transaction_type==="income")
    .reduce((s,t)=>s+Number(t.amount),0);
  const expenses = posted.filter(t=>t.transaction_type==="expense")
    .reduce((s,t)=>s+Number(t.amount),0);
  const receivable = posted.filter(t=>t.transaction_type==="income")
    .reduce((s,t)=>s+outstanding(t),0);
  const payable = posted.filter(t=>t.transaction_type==="expense")
    .reduce((s,t)=>s+outstanding(t),0);
  const recent = [...cache.transactions].sort((a,b)=>
    new Date(b.created_at)-new Date(a.created_at)).slice(0,6);

  return `
    <section class="welcome-row">
      <div><p class="eyebrow">OVERVIEW</p>
      <h2>Welcome back, ${esc(nameOf(session.user).split(" ")[0])}</h2>
      <p>Your shared Make a Wish business workspace.</p></div>
      <div class="date-chip">${date(today())}</div>
    </section>
    <section class="metric-grid">
      ${metric("INCOME",money(income),"Posted income")}
      ${metric("EXPENSES",money(expenses),"Posted expenses")}
      ${metric("TO COLLECT",money(receivable),"Outstanding receivables")}
      ${metric("TO PAY",money(payable),"Outstanding payables")}
    </section>
    <section class="dashboard-columns">
      <article class="panel">
        <div class="panel-heading"><h3>Quick actions</h3></div>
        <div class="shortcut-list">
          ${shortcut("＋","New income","income")}
          ${shortcut("－","New expense","expenses")}
          ${shortcut("▦","New booking","bookings")}
          ${shortcut("↔","Record payment","payments")}
          ${shortcut("♙","Add contact","contacts")}
        </div>
      </article>
      <article class="panel">
        <div class="panel-heading"><h3>Business summary</h3></div>
        <div class="summary-line"><span>Net result</span><strong>${money(income-expenses)}</strong></div>
        <div class="summary-line"><span>Total bookings</span><strong>${cache.bookings.length}</strong></div>
        <div class="summary-line"><span>Active contacts</span><strong>${cache.contacts.filter(c=>c.is_active).length}</strong></div>
        <div class="summary-line"><span>Draft transactions</span><strong>${cache.transactions.filter(t=>t.status==="draft").length}</strong></div>
      </article>
    </section>
    <section class="content-card">
      <h3 class="card-title">Recent financial activity</h3>
      ${table(["Date","Description","Type","Amount","Status"],
        recent.map(t=>`<tr><td>${date(t.transaction_date)}</td>
          <td>${esc(t.description)}</td><td>${esc(t.transaction_type)}</td>
          <td>${money(t.amount)}</td><td>${statusPill(t.status)}</td></tr>`).join(""))}
    </section>
    <footer class="page-footer">Figures are based on posted financial transactions. Payments are tracked separately.</footer>`;
}

function metric(label,value,note) {
  return `<article class="metric-card"><div class="metric-top">
    <span class="metric-icon">◈</span><span class="metric-caption">${label}</span></div>
    <strong class="metric-value">${value}</strong><span class="metric-note">${note}</span></article>`;
}
function shortcut(icon,label,target) {
  return `<button class="shortcut-item" data-goto="${target}">
    <span class="shortcut-icon">${icon}</span><span><strong>${label}</strong>
    <small>Open ${target}</small></span><span>→</span></button>`;
}

async function contactsView() {
  const rows = cache.contacts.map(c=>`<tr>
    <td><strong>${esc(c.name)}</strong><small>${esc(c.email||"")}</small></td>
    <td>${esc(c.contact_type)}</td><td>${esc(c.phone||"—")}</td>
    <td>${c.is_active?"Active":"Inactive"}</td>
    <td><button class="small-button" data-edit-contact="${c.id}">Edit</button></td>
  </tr>`).join("");
  return pageHeader("Contacts","Customers, vendors, suppliers, sponsors and malls.",
    button("＋ Add contact","show-contact-form","primary-button"))+
    `<div id="contact-form-area"></div>`+
    table(["Name / Email","Type","Phone","Status",""],rows);
}

function contactForm(existing=null) {
  const c=existing||{};
  return formCard(existing?"Edit contact":"New contact",
    `<input type="hidden" name="id" value="${esc(c.id||"")}">
    ${input("Contact name","name","text",c.name||"",true)}
    ${select("Contact type","contact_type",["customer","vendor","both"],c.contact_type||"customer",true)}
    ${input("Phone","phone","tel",c.phone||"")}
    ${input("Email","email","email",c.email||"")}
    ${input("Address","address","text",c.address||"")}
    ${textarea("Notes","notes",c.notes||"")}
    <div><label>Active</label><select name="is_active">
      <option value="true" ${c.is_active!==false?"selected":""}>Yes</option>
      <option value="false" ${c.is_active===false?"selected":""}>No</option>
    </select></div>`,"contact-form");
}

async function bookingsView() {
  const rows = cache.bookings.sort((a,b)=>b.booking_date.localeCompare(a.booking_date))
    .map(b=>`<tr><td><strong>${esc(b.booking_name)}</strong>
      <small>${esc(b.event_name||"")}</small></td>
      <td>${esc(contactName(b.contact_id))}</td>
      <td>${esc(b.mall_name||"—")}</td><td>${date(b.booking_date)}</td>
      <td>${money(b.agreed_amount)}</td><td>${statusPill(b.status)}</td>
      <td><button class="small-button" data-edit-booking="${b.id}">Edit</button></td></tr>`).join("");
  return pageHeader("Bookings","Record each event, stall, sponsorship or vendor booking separately.",
    button("＋ New booking","show-booking-form","primary-button"))+
    `<div id="booking-form-area"></div>`+
    table(["Booking","Contact","Venue / Mall","Booking date","Agreed amount","Status",""],rows);
}

function bookingForm(existing=null) {
  const b=existing||{};
  return formCard(existing?"Edit booking":"New booking",
    `<input type="hidden" name="id" value="${esc(b.id||"")}">
    ${input("Booking name","booking_name","text",b.booking_name||"",true)}
    ${input("Event name","event_name","text",b.event_name||"")}
    ${select("Customer / contact","contact_id",contactOptions(),b.contact_id||"")}
    ${input("Mall / venue","mall_name","text",b.mall_name||"")}
    ${input("Booking date","booking_date","date",b.booking_date||today(),true)}
    ${input("Event start date","event_start_date","date",b.event_start_date||"")}
    ${input("Event end date","event_end_date","date",b.event_end_date||"")}
    ${input("Quoted amount (₹)","quoted_amount","number",b.quoted_amount??"0",true,'min="0" step="0.01"')}
    ${input("Discount (₹)","discount_amount","number",b.discount_amount??"0",true,'min="0" step="0.01"')}
    ${input("Agreed amount (₹)","agreed_amount","number",b.agreed_amount??"0",true,'min="0" step="0.01"')}
    ${select("Status","status",["enquiry","confirmed","completed","cancelled"],b.status||"confirmed",true)}
    ${textarea("Notes","notes",b.notes||"")}
    <div class="full"><p class="muted">Agreed amount must equal quoted amount minus discount.</p></div>`,"booking-form");
}

async function transactionView(type) {
  const isIncome=type==="income";
  const rows=cache.transactions.filter(t=>t.transaction_type===type)
    .sort((a,b)=>b.transaction_date.localeCompare(a.transaction_date))
    .map(t=>`<tr><td>${date(t.transaction_date)}</td>
      <td><strong>${esc(t.description)}</strong><small>${esc(contactName(t.contact_id))}</small></td>
      <td>${esc(categoryName(t.category_id))}</td><td>${esc(bookingName(t.booking_id))}</td>
      <td>${money(t.amount)}</td><td>${statusPill(t.status)}</td>
      <td><div class="table-actions">
        ${t.status==="draft"?`<button class="small-button" data-post="${t.id}">Post</button>
        <button class="small-button" data-edit-tx="${t.id}">Edit</button>
        <button class="small-button" data-delete-tx="${t.id}">Delete</button>`:""}
        ${t.status==="posted"?`<button class="small-button" data-reverse-tx="${t.id}">Reverse</button>`:""}
      </div></td></tr>`).join("");
  return pageHeader(isIncome?"Income & receivables":"Expenses & payables",
    isIncome?"Record income when earned, even if payment is due later.":"Record expenses when incurred, even if the vendor is not yet paid.",
    button(isIncome?"＋ Add income":"＋ Add expense","show-tx-form","primary-button"))+
    `<div class="module-note">New records are saved as drafts. Posting creates the accounting journal entry. Posted transactions cannot be edited or deleted.</div>
    <div id="tx-form-area"></div>`+
    table(["Date","Description / Contact","Category","Booking","Amount","Status","Actions"],rows);
}

function transactionForm(type,existing=null) {
  const t=existing||{};
  return formCard(existing?"Edit draft":"New "+type,
    `<input type="hidden" name="id" value="${esc(t.id||"")}">
    ${input("Description","description","text",t.description||"",true)}
    ${input("Date","transaction_date","date",t.transaction_date||today(),true)}
    ${select("Category","category_id",categoryOptions(type),t.category_id||"")}
    ${select("Contact","contact_id",contactOptions(),t.contact_id||"")}
    ${select("Booking","booking_id",bookingOptions(),t.booking_id||"")}
    ${input("Amount (₹)","amount","number",t.amount||"",true,'min="0.01" step="0.01"')}
    ${textarea("Notes","notes",t.notes||"")}`,"tx-form");
}

async function paymentsView() {
  const allocations=await db.from("payment_allocations")
    .select("payment_id,financial_transaction_id,allocated_amount")
    .eq("workspace_id",WORKSPACE_ID);
  if(allocations.error) throw allocations.error;
  const rows=cache.payments.sort((a,b)=>b.payment_date.localeCompare(a.payment_date))
    .map(p=>{
      const type=p.payment_type==="received"?"Received":"Paid";
      const allocated=(allocations.data||[]).filter(a=>a.payment_id===p.id)
        .reduce((s,a)=>s+Number(a.allocated_amount),0);
      return `<tr><td>${date(p.payment_date)}</td><td>${type}</td>
        <td>${esc(contactName(p.contact_id))}</td><td>${esc(accountName(p.account_id))}</td>
        <td>${money(p.amount)}</td><td>${money(allocated)}</td>
        <td>${statusPill(p.status)}</td><td>${p.status==="recorded"?
          `<button class="small-button" data-reverse-payment="${p.id}">Reverse</button>`:""}</td></tr>`;
    }).join("");
  return pageHeader("Payments","Record money received and money paid. Allocate payments to posted transactions.",
    button("＋ Record payment","show-payment-form","primary-button"))+
    `<div class="module-note">Payments affect cash/bank/UPI and receivables/payables. They do not create income or expenses a second time. Refund workflows are not enabled yet.</div>
    <div id="payment-form-area"></div>`+
    table(["Date","Type","Contact","Account","Amount","Allocated","Status",""],rows);
}

async function paymentForm() {
  await loadAllocations();
  const typeOptions=["received","paid"];
  return formCard("Record a payment",
    `${select("Payment type","payment_type",typeOptions,"received",true)}
    ${input("Payment date","payment_date","date",today(),true)}
    ${input("Amount (₹)","amount","number","",true,'min="0.01" step="0.01"')}
    ${select("Cash / bank / UPI account","account_id",accountOptions(),"",true)}
    ${select("Payment method","payment_method",["cash","upi","bank","other"],"upi",true)}
    ${select("Contact","contact_id",contactOptions())}
    ${select("Booking","booking_id",bookingOptions())}
    ${input("Transaction reference","transaction_reference")}
    ${textarea("Notes","notes")}
    <div class="full"><label>Allocate to posted transaction (optional)</label>
      <select name="allocation_transaction"><option value="">Leave unallocated</option>
      ${cache.transactions.filter(t=>t.status==="posted").map(t=>
        `<option value="${t.id}">${esc(t.description)} — ${t.transaction_type} — ${money(t.amount)}</option>`).join("")}
      </select></div>
    ${input("Allocation amount (₹)","allocation_amount","number","",'false','min="0" step="0.01"')}
    <div class="full muted">If no transaction is selected, the payment will remain unallocated and can be allocated later.</div>`,"payment-form");
}

async function accountsView() {
  const {data:lines,error}=await db.from("journal_lines")
    .select("account_id,debit,credit")
    .eq("workspace_id",WORKSPACE_ID);
  if(error) throw error;
  const rows=cache.accounts.map(a=>{
    const relevant=(lines||[]).filter(l=>l.account_id===a.id);
    const debit=relevant.reduce((s,l)=>s+Number(l.debit),0);
    const credit=relevant.reduce((s,l)=>s+Number(l.credit),0);
    const debitNormal=["asset","expense","cash","bank","upi","receivable"].includes(a.account_type);
    const balance=debitNormal?debit-credit:credit-debit;
    return `<tr><td><strong>${esc(a.name)}</strong></td><td>${esc(a.account_type)}</td>
      <td>${a.is_active?"Active":"Inactive"}</td><td>${money(balance)}</td></tr>`;
  }).join("");
  return pageHeader("Accounts","Account balances calculated from posted journal entries.")+
    table(["Account","Type","Status","Balance"],rows);
}

async function reportsView() {
  const posted=cache.transactions.filter(t=>t.status==="posted");
  const income=posted.filter(t=>t.transaction_type==="income");
  const expenses=posted.filter(t=>t.transaction_type==="expense");
  const group=(arr)=>arr.reduce((m,t)=>{
    const key=categoryName(t.category_id);
    m[key]=(m[key]||0)+Number(t.amount);return m;
  },{});
  const i=group(income),e=group(expenses);
  const rows=Object.keys({...i,...e}).sort().map(k=>
    `<tr><td>${esc(k)}</td><td>${money(i[k]||0)}</td><td>${money(e[k]||0)}</td>
    <td>${money((i[k]||0)-(e[k]||0))}</td></tr>`).join("");
  const totalI=income.reduce((s,t)=>s+Number(t.amount),0);
  const totalE=expenses.reduce((s,t)=>s+Number(t.amount),0);
  return pageHeader("Reports","Basic accrual-based income and expense summary.")+
    `<div class="module-note">This report groups posted transactions by category. Your current posting functions use General Income and General Expenses in the ledger; categories are reporting labels, not separate general-ledger accounts.</div>
    <section class="metric-grid">
      ${metric("TOTAL INCOME",money(totalI),"Posted income")}
      ${metric("TOTAL EXPENSES",money(totalE),"Posted expenses")}
      ${metric("NET RESULT",money(totalI-totalE),"Income minus expenses")}
      ${metric("TRANSACTIONS",posted.length,"Posted transactions")}
    </section>`+
    table(["Category","Income","Expenses","Net"],rows);
}

async function auditView() {
  const {data,error}=await db.from("audit_log").select("*")
    .eq("workspace_id",WORKSPACE_ID).order("created_at",{ascending:false}).limit(200);
  if(error) throw error;
  const rows=(data||[]).map(a=>`<tr><td>${date(a.created_at)}</td>
    <td>${esc(a.table_name)}</td><td>${esc(a.action)}</td>
    <td>${esc(a.changed_by||"System")}</td><td>${esc(a.record_id)}</td></tr>`).join("");
  return pageHeader("Audit log","Recent recorded changes to workspace records.")+
    table(["Date","Table","Action","Changed by","Record ID"],rows);
}

async function settingsView() {
  const rows=cache.categories.map(c=>`<tr><td>${esc(c.name)}</td>
    <td>${esc(c.category_type)}</td><td>${c.is_active?"Active":"Inactive"}</td>
    <td><button class="small-button" data-toggle-category="${c.id}">${c.is_active?"Deactivate":"Activate"}</button></td></tr>`).join("");
  return pageHeader("Settings","Manage income and expense categories.")+
    formCard("Add category",
      `${input("Category name","name","text","",true)}
      ${select("Category type","category_type",["income","expense"],"income",true)}`,"category-form")+
    table(["Category","Type","Status",""],rows);
}