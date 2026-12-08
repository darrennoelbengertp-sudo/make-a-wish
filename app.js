@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@500;600;700;800&display=swap');

/* Version 2 - Christmas Version */
:root {
  color-scheme: light;
  --ink:#172235; --muted:#6d7480; --line:#eae5d9;
  --paper:#fff; --canvas:#f7f4ec;
  --evergreen:#176b48; --evergreen-dark:#115238;
  --xmas-red:#b8323a; --xmas-red-dark:#962730;
  --gold:#d6ad55;
  --accent:#176b48; --accent-light:#e6f0ea;
  --green:#176b48; --green-bg:#e6f0ea;
  --red:#b8323a; --red-bg:#f5e4e5;
  --amber:#8a6a24; --amber-bg:#f5eedc;
  --shadow:0 12px 34px rgba(60,45,20,.06);
}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:var(--canvas);color:var(--ink);font-family:'DM Sans',sans-serif}
button,input,select,textarea{font:inherit}
button{cursor:pointer}
button:disabled{opacity:.55;cursor:not-allowed}
.hidden{display:none!important}
.muted{color:var(--muted)}
.eyebrow,.nav-label,.topbar-kicker{font-size:10px;font-weight:700;letter-spacing:1.5px;color:var(--muted)}
.app-shell{min-height:100vh}
.login-screen{min-height:100vh;display:grid;place-items:center;padding:24px;background:radial-gradient(circle at 18% 10%,#e6f0ea 0,transparent 38%),radial-gradient(circle at 85% 90%,#f5e4e5 0,transparent 35%),var(--canvas)}
.login-card{position:relative;width:min(430px,100%);padding:40px;background:#fff;border:1px solid var(--line);border-top:4px solid var(--gold);border-radius:20px;box-shadow:var(--shadow)}
.login-card::after{content:'\2744\FE0E';position:absolute;top:28px;right:32px;font-size:28px;color:var(--gold);pointer-events:none}
.brand-mark{width:50px;height:50px;display:grid;place-items:center;border-radius:15px;background:var(--evergreen);color:#fff;font-family:Manrope,sans-serif;font-weight:800}
.brand-mark-small{width:38px;height:38px;border-radius:11px;font-size:13px}
.login-card h1{font:800 30px Manrope;margin:8px 0}
.login-intro{margin-bottom:26px}
label{display:block;font-size:12px;font-weight:700;margin:14px 0 7px}
input,select,textarea{width:100%;padding:11px 12px;border:1px solid var(--line);border-radius:9px;background:#fff;color:var(--ink);outline:none}
input:focus,select:focus,textarea:focus{border-color:var(--accent);box-shadow:0 0 0 3px #176b4820}
textarea{min-height:85px;resize:vertical}
.primary-button,.secondary-button,.danger-button{border:0;border-radius:9px;padding:11px 16px;font-weight:700}
.primary-button{background:var(--xmas-red);color:#fff}
.primary-button:hover{background:var(--xmas-red-dark)}
.secondary-button{background:var(--accent-light);color:var(--accent)}
.danger-button{background:var(--red-bg);color:var(--red)}
.login-card .primary-button{width:100%;margin-top:20px}
.form-message{min-height:18px;color:var(--red);font-size:12px}
.login-footnote{font-size:11px;color:var(--muted);text-align:center;margin-top:25px}
.application{min-height:100vh;display:flex}
.sidebar{width:250px;background:var(--evergreen);color:#fff;padding:24px 16px;display:flex;flex-direction:column;flex-shrink:0;overflow-y:auto}
.sidebar-brand{display:flex;align-items:center;gap:11px;padding:0 8px 22px;border-bottom:1px solid #d6ad5566}
.sidebar .brand-mark{background:var(--gold);color:var(--evergreen-dark)}
.brand-copy strong,.brand-copy span{display:block}
.brand-copy strong{font:700 14px Manrope}
.brand-copy span{font-size:10px;color:#cfe3d8;margin-top:3px}
.nav-label{color:#cfe3d8;margin:22px 10px 9px}
.main-nav{flex:1}
.nav-item{width:100%;display:flex;align-items:center;gap:12px;text-align:left;border:0;background:transparent;color:#fff;padding:7px 10px;border-radius:10px;font-size:13px;margin:3px 0}
.nav-item>*{pointer-events:none}
.nav-item:hover{background:var(--evergreen-dark)}
.nav-item.active{background:var(--evergreen-dark);box-shadow:inset 3px 0 0 var(--gold);font-weight:700}
.nav-icon{width:32px;height:32px;display:grid;place-items:center;border-radius:9px;flex-shrink:0}
.nav-icon svg,.metric-icon svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.tone-green{background:var(--green-bg);color:var(--evergreen)}
.tone-red{background:var(--red-bg);color:var(--xmas-red)}
.tone-gold{background:var(--amber-bg);color:#9a7428}
.sidebar-bottom{font-size:10px;color:#cfe3d8}
.connection-indicator{display:flex;align-items:center;gap:8px;margin:10px}
.status-dot{width:7px;height:7px;border-radius:50%;background:var(--gold)}
.version-label{display:block;margin:18px 10px 0}
.version-label::before{content:'\2744\FE0E ';color:var(--gold)}
.main-area{flex:1;min-width:0}
.topbar{height:82px;background:#fff;border-bottom:3px solid var(--gold);display:flex;align-items:center;justify-content:space-between;padding:0 34px}
.topbar-left{display:flex;align-items:center;gap:14px}
.topbar h1{font:700 20px Manrope;margin:2px 0}
.topbar-kicker{margin:0;color:var(--xmas-red)}
.account-menu{display:flex;align-items:center;gap:11px}
.user-avatar{width:35px;height:35px;border-radius:50%;background:var(--accent-light);color:var(--accent);display:grid;place-items:center;font-weight:700;font-size:12px}
.user-copy strong,.user-copy span{display:block}
.user-copy strong{font-size:12px}
.user-copy span{font-size:10px;color:var(--muted);margin-top:3px}
.text-button{border:0;background:transparent;color:var(--muted);font-size:11px;font-weight:700;margin-left:10px}
.menu-button{display:none;border:0;background:transparent;font-size:20px;color:var(--evergreen)}
.page-content{padding:30px 34px;max-width:1600px;margin:auto;outline:none}
.back-button{border:0;background:transparent;color:var(--accent);font-weight:700;font-size:13px;padding:0 0 16px}
.back-button:hover{text-decoration:underline}
.welcome-row,.module-header{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;margin-bottom:24px}
.welcome-row h2,.module-header h2{font:800 25px Manrope;margin:5px 0}
.welcome-row p,.module-header p{margin:5px 0;color:var(--muted);font-size:13px}
.date-chip,.neutral-pill,.status-pill{display:inline-flex;align-items:center;border-radius:20px;padding:7px 11px;background:#fff;border:1px solid var(--line);font-size:11px;color:var(--muted)}
.metric-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px;margin-bottom:22px}
.metric-card,.panel,.content-card{background:#fff;border:1px solid var(--line);border-radius:13px;padding:19px;box-shadow:var(--shadow)}
.metric-top{display:flex;justify-content:space-between;align-items:center}
.metric-icon{width:29px;height:29px;border-radius:9px;display:grid;place-items:center;background:var(--amber-bg);color:var(--amber)}
.metric-icon.tone-green{background:var(--green-bg);color:var(--evergreen)}
.metric-icon.tone-red{background:var(--red-bg);color:var(--xmas-red)}
.metric-caption{font-size:9px;font-weight:700;letter-spacing:1px;color:var(--muted)}
.metric-value{display:block;font:800 24px Manrope;margin:14px 0 5px}
.metric-note{font-size:10px;color:var(--muted)}
.dashboard-columns{display:grid;grid-template-columns:1.2fr 1fr;gap:17px}
.panel-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:15px}
.panel-heading h3{font:700 16px Manrope;margin:4px 0}
.shortcut-list{display:grid;gap:8px}
.shortcut-item{display:flex;align-items:center;gap:12px;padding:12px;border:1px solid var(--line);border-radius:9px;background:#fff;text-align:left}
.shortcut-item:hover{background:var(--accent-light)}
.shortcut-item span:nth-child(2){flex:1}
.shortcut-item strong,.shortcut-item small{display:block}
.shortcut-item strong{font-size:12px}
.shortcut-item small{font-size:10px;color:var(--muted);margin-top:3px}
.shortcut-icon{color:var(--accent)}
.module-header{align-items:center}
.module-actions{display:flex;gap:9px;flex-wrap:wrap;align-items:center}
.content-card{margin-bottom:18px}
.card-title{font:700 15px Manrope;margin:0 0 15px}
.form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 16px}
.form-grid .full{grid-column:1/-1}
.form-actions{display:flex;gap:9px;justify-content:flex-end;margin-top:18px}
.table-wrap{overflow-x:auto}
table{width:100%;border-collapse:collapse;min-width:680px}
th,td{text-align:left;padding:12px 11px;border-bottom:1px solid var(--line);font-size:11px;vertical-align:middle}
th{font-size:9px;text-transform:uppercase;letter-spacing:.7px;color:var(--muted);background:#fbf9f4}
td strong{font-size:11px}
td small{display:block;color:var(--muted);margin-top:3px}
.table-empty{text-align:center;color:var(--muted);padding:30px!important}
.table-actions{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.small-button{border:1px solid var(--line);background:#fff;border-radius:6px;padding:6px 9px;font-size:10px;font-weight:700}
.small-button:hover{background:var(--accent-light)}
a.small-button{display:inline-block;text-decoration:none;color:var(--ink)}
.status-pill{font-size:9px;padding:5px 8px}
.status-pill.posted,.status-pill.recorded,.status-pill.confirmed,.status-pill.completed{background:var(--green-bg);color:var(--green);border-color:transparent}
.status-pill.draft,.status-pill.enquiry{background:var(--amber-bg);color:var(--amber);border-color:transparent}
.status-pill.reversed,.status-pill.cancelled{background:var(--red-bg);color:var(--red);border-color:transparent}
.filter-row{display:flex;gap:10px;align-items:end;flex-wrap:wrap;margin-bottom:15px}
.filter-row>div{min-width:160px;flex:1}
.filter-row label{margin-top:0}
.two-column{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.summary-line{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line);font-size:12px}
.summary-line:last-child{border:0}
.summary-line strong{font-variant-numeric:tabular-nums}
.empty-state{text-align:center;padding:32px;color:var(--muted);font-size:12px}
.toast{position:fixed;right:24px;bottom:24px;background:var(--evergreen-dark);color:#fff;padding:13px 18px;border-radius:10px;box-shadow:var(--shadow);font-size:12px;opacity:0;pointer-events:none;transform:translateY(10px);transition:.2s;z-index:50;max-width:min(420px,calc(100vw - 40px))}
.toast.show{opacity:1;transform:translateY(0)}
.module-note{padding:12px 14px;background:var(--amber-bg);border-radius:9px;color:#79571d;font-size:11px;margin-bottom:15px}
.sidebar-backdrop{display:none}
.page-footer{padding:20px 0;color:var(--muted);font-size:10px}
@media(max-width:1050px){.metric-grid{grid-template-columns:repeat(2,1fr)}.dashboard-columns{grid-template-columns:1fr}}
@media(max-width:760px){
  .sidebar{position:fixed;z-index:30;top:0;bottom:0;left:0;transform:translateX(-100%);transition:.2s}
  .sidebar.open{transform:translateX(0)}
  .sidebar-backdrop.show{display:block;position:fixed;inset:0;background:#0b2b1e88;z-index:20}
  .menu-button{display:block}
  .topbar{height:72px;padding:0 16px}
  .page-content{padding:22px 15px}
  .user-copy{display:none}
  .account-menu{gap:6px}
  .metric-grid{gap:9px}
  .metric-card{padding:14px}
  .metric-value{font-size:19px}
  .form-grid,.two-column{grid-template-columns:1fr}
  .form-grid .full{grid-column:auto}
  .welcome-row{flex-wrap:wrap}
  .welcome-row h2,.module-header h2{font-size:21px}
  .module-header{align-items:flex-start;flex-direction:column}

  /* Vertical cards instead of wide tables on phones */
  .table-wrap{overflow:visible;padding:0;background:transparent;border:0;box-shadow:none}
  table{min-width:0;display:block}
  thead{display:none}
  tbody{display:block}
  tr{display:block;background:#fff;border:1px solid var(--line);border-radius:13px;padding:6px 14px;margin-bottom:12px;box-shadow:var(--shadow)}
  td{display:flex;justify-content:space-between;align-items:center;gap:14px;border:0;border-bottom:1px solid var(--line);padding:10px 0;text-align:right;font-size:13px}
  td:last-child{border-bottom:0}
  td strong{font-size:13px}
  td::before{content:attr(data-label);flex-shrink:0;text-align:left;font-size:10px;font-weight:700;letter-spacing:.7px;text-transform:uppercase;color:var(--muted)}
  td:not([data-label])::before{content:none}
  td:not([data-label]){justify-content:flex-end}
  td[colspan]{display:block;text-align:left}
  td > small{text-align:right}
  .table-actions{justify-content:flex-end}
  .table-empty{text-align:center!important;display:block}
}
