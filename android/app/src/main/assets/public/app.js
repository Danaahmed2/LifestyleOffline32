:root, [data-theme="dark"] {
  --bg: #0b0f1c;
  --surface: rgba(22, 28, 48, 0.68);
  --surface-2: rgba(34, 43, 72, 0.62);
  --surface-solid: #161c30;
  --line: rgba(255, 255, 255, 0.11);
  --text: #eef1fc;
  --muted: #9aa3c4;
  --accent: #8b7eff;
  --accent-2: #38bdf8;
  --accent-ink: #ffffff;
  --good: #34d399;
  --warn: #fbbf24;
  --bad: #fb7185;
  --shadow: 0 12px 36px rgba(3, 6, 18, 0.45);
  --orb-1: rgba(139, 126, 255, 0.24);
  --orb-2: rgba(56, 189, 248, 0.18);
  --orb-3: rgba(52, 211, 153, 0.14);
  --radius: 20px;
  --font: "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif;
}

[data-theme="light"] {
  --bg: #f2f5fb;
  --surface: rgba(255, 255, 255, 0.78);
  --surface-2: rgba(241, 245, 253, 0.85);
  --surface-solid: #ffffff;
  --line: rgba(15, 23, 42, 0.09);
  --text: #0f172a;
  --muted: #5b6682;
  --accent: #635bff;
  --accent-2: #0284c7;
  --accent-ink: #ffffff;
  --good: #059669;
  --warn: #d97706;
  --bad: #e11d48;
  --shadow: 0 10px 30px rgba(15, 23, 42, 0.07);
  --orb-1: rgba(99, 91, 255, 0.14);
  --orb-2: rgba(14, 165, 233, 0.12);
  --orb-3: rgba(16, 185, 129, 0.10);
}

* { box-sizing: border-box; }
html, body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: var(--font);
  font-size: 15px;
  line-height: 1.5;
  transition: background 0.3s ease, color 0.3s ease;
  overflow-x: hidden;
}

/* Ambient Glassmorphism Orbs */
.bg-orbs {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;
}
.bg-orbs span {
  position: absolute;
  border-radius: 50%;
  filter: blur(75px);
}
.bg-orbs span:nth-child(1) { width: 340px; height: 340px; background: var(--orb-1); top: -80px; left: -60px; }
.bg-orbs span:nth-child(2) { width: 300px; height: 300px; background: var(--orb-2); top: 38%; right: -70px; }
.bg-orbs span:nth-child(3) { width: 320px; height: 320px; background: var(--orb-3); bottom: -90px; left: 25%; }

h1, h2, h3 { margin: 0; line-height: 1.25; letter-spacing: -0.01em; }
h1 { font-size: 1.65rem; font-weight: 800; }
h2 { font-size: 1.12rem; font-weight: 700; }
h3 { font-size: 0.98rem; font-weight: 700; }
a { color: inherit; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 8px; }
[hidden] { display: none !important; }

.shell {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: 268px 1fr;
  min-height: 100vh;
}

.side {
  background: var(--surface);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border-right: 1px solid var(--line);
  padding: 20px 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  position: sticky;
  top: 0;
  height: 100vh;
  overflow-y: auto;
}

.side-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.brand { font-weight: 800; font-size: 1.02rem; display: flex; align-items: center; gap: 10px; }
.brand-title { line-height: 1.2; }
.brand-sub { font-size: 0.72rem; font-weight: 600; color: var(--accent); }
.logo-wrap {
  width: 38px; height: 38px; border-radius: 12px;
  background: linear-gradient(135deg, rgba(139,126,255,0.25), rgba(56,189,248,0.2));
  border: 1px solid var(--line);
  display: grid; place-items: center; flex-shrink: 0;
}
.logo-wrap.lg { width: 56px; height: 56px; border-radius: 16px; margin: 0 auto 8px; }
.logo { width: 26px; height: 26px; border-radius: 6px; object-fit: contain; }
.logo-wrap.lg .logo { width: 38px; height: 38px; }

.theme-pill {
  background: var(--surface-2);
  border: 1px solid var(--line);
  color: var(--text);
  width: 36px; height: 36px;
  border-radius: 12px;
  display: grid; place-items: center;
  cursor: pointer; font-size: 1rem;
  transition: transform 0.2s ease, background 0.2s ease;
}
.theme-pill:hover { transform: scale(1.06); }

.glass-sub {
  background: var(--surface-2);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 10px 12px;
}

.userbox { display: flex; align-items: center; gap: 10px; }
.avatar {
  width: 36px; height: 36px; border-radius: 11px;
  background: linear-gradient(135deg, var(--accent), var(--accent-2));
  color: #fff; font-weight: 800; font-size: 0.95rem;
  display: grid; place-items: center; flex-shrink: 0;
}
.user-meta { flex: 1; min-width: 0; display: grid; }
.user-meta strong { overflow-wrap: anywhere; font-size: 0.9rem; }

nav { display: grid; gap: 4px; }
nav a {
  text-decoration: none;
  padding: 9px 12px;
  border-radius: 12px;
  color: var(--muted);
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 10px;
  transition: all 0.18s ease;
}
.nav-ico { font-size: 1rem; width: 20px; text-align: center; }
nav a:hover { background: var(--surface-2); color: var(--text); transform: translateX(2px); }
nav a.on {
  background: linear-gradient(135deg, rgba(139,126,255,0.22), rgba(56,189,248,0.14));
  color: var(--text);
  font-weight: 700;
  border: 1px solid rgba(139,126,255,0.35);
}

.modelstate { margin-top: auto; font-size: 0.76rem; color: var(--muted); display: grid; gap: 5px; }
.dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; background: var(--muted); }
.dot.ok { background: var(--good); box-shadow: 0 0 8px var(--good); }
.dot.no { background: var(--bad); }

.main { padding: 26px clamp(16px, 3vw, 38px) 64px; min-width: 0; }
.page-head { display: flex; justify-content: space-between; align-items: end; gap: 12px; flex-wrap: wrap; margin-bottom: 20px; }
.page-head p { margin: 4px 0 0; color: var(--muted); font-size: 0.92rem; }

/* Bento Grid & Glass Cards */
.grid { display: grid; gap: 16px; }
.g4 { grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); }
.g2 { grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); }
.bento-hero {
  display: grid;
  grid-template-columns: 1.15fr 1.85fr;
  gap: 16px;
  margin-bottom: 16px;
}

.card {
  background: var(--surface);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 18px;
  min-width: 0;
  box-shadow: var(--shadow);
  transition: transform 0.2s ease, border-color 0.2s ease;
}
.card > h2, .card > h3 { margin-bottom: 12px; }

.stat { position: relative; overflow: hidden; }
.stat .label { color: var(--muted); font-size: 0.78rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
.stat .value { font-size: 1.65rem; font-weight: 800; margin-top: 4px; }
.stat .sub { color: var(--muted); font-size: 0.8rem; margin-top: 3px; }

/* Wellness Ring Widget */
.wellness-card {
  display: flex;
  align-items: center;
  gap: 18px;
  background: linear-gradient(135deg, rgba(139,126,255,0.16), rgba(56,189,248,0.10)), var(--surface);
}
.ring-wrap { position: relative; width: 108px; height: 108px; flex-shrink: 0; display: grid; place-items: center; }
.ring-wrap svg { transform: rotate(-90deg); width: 108px; height: 108px; }
.ring-bg { fill: none; stroke: var(--line); stroke-width: 9; }
.ring-fg { fill: none; stroke: url(#wellnessGrad); stroke-width: 9; stroke-linecap: round; transition: stroke-dashoffset 0.7s ease; }
.ring-center { position: absolute; text-align: center; }
.ring-score { font-size: 1.65rem; font-weight: 800; line-height: 1; }
.ring-lbl { font-size: 0.68rem; color: var(--muted); font-weight: 700; text-transform: uppercase; margin-top: 2px; }

/* Smart Coach Card */
.coach-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: linear-gradient(135deg, rgba(52,211,153,0.12), rgba(139,126,255,0.10)), var(--surface);
}
.coach-badge {
  display: inline-flex; align-items: center; gap: 6px;
  font-size: 0.74rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em;
  color: var(--good); margin-bottom: 6px;
}
.coach-msg { font-size: 0.96rem; font-weight: 500; margin: 0 0 10px; line-height: 1.45; }
.coach-chips { display: flex; gap: 8px; flex-wrap: wrap; }

/* Pomodoro Focus Widget */
.pomo-card {
  background: linear-gradient(135deg, rgba(139,126,255,0.18), rgba(56,189,248,0.12)), var(--surface);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.pomo-time { font-size: 2.3rem; font-weight: 800; font-variant-numeric: tabular-nums; letter-spacing: 0.03em; }
.pomo-modes { display: flex; gap: 6px; margin-bottom: 6px; }
.pomo-controls { display: flex; gap: 8px; flex-wrap: wrap; }

/* Buttons & Forms */
.btn {
  background: var(--accent);
  color: var(--accent-ink);
  border: 0;
  border-radius: 12px;
  padding: 9px 16px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.15s ease, filter 0.15s ease, box-shadow 0.15s ease;
}
.btn.primary-grad {
  background: linear-gradient(135deg, var(--accent), var(--accent-2));
  box-shadow: 0 6px 20px rgba(139, 126, 255, 0.32);
}
.btn:hover { filter: brightness(1.07); transform: translateY(-1px); }
.btn:active { transform: translateY(0); }
.btn.ghost { background: var(--surface-2); color: var(--text); border: 1px solid var(--line); }
.btn.ghost:hover { border-color: var(--accent); }
.btn.small { padding: 6px 11px; font-size: 0.83rem; border-radius: 10px; }
.btn.danger { color: var(--bad); }
.btn[disabled] { opacity: 0.5; cursor: not-allowed; transform: none; }

label { display: grid; gap: 5px; font-size: 0.83rem; font-weight: 600; color: var(--muted); }
input, select, textarea {
  background: var(--surface-2);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 9px 12px;
  font: inherit;
  width: 100%;
  transition: border-color 0.2s ease;
}
input:focus, select:focus, textarea:focus { border-color: var(--accent); outline: none; }
.stack { display: grid; gap: 12px; }
.row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.formgrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); gap: 12px; }
.actions { display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap; }
.inline { display: flex; gap: 10px; flex-wrap: wrap; align-items: end; }
.inline > label { flex: 1 1 140px; }

.list { display: grid; gap: 10px; }
.item {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  background: var(--surface-2);
  border: 1px solid var(--line);
  border-radius: 14px;
  flex-wrap: wrap;
}
.item .meta { color: var(--muted); font-size: 0.81rem; margin-top: 2px; }
.item.done .title { text-decoration: line-through; color: var(--muted); }

.pill {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 99px;
  font-size: 0.74rem;
  font-weight: 700;
  background: var(--surface-2);
  color: var(--muted);
  border: 1px solid var(--line);
}
.pill.good { color: var(--good); border-color: rgba(52,211,153,0.4); background: rgba(52,211,153,0.1); }
.pill.warn { color: var(--warn); border-color: rgba(251,191,36,0.4); background: rgba(251,191,36,0.1); }
.pill.bad { color: var(--bad); border-color: rgba(251,113,133,0.4); background: rgba(251,113,133,0.1); }
.pill.acc { color: var(--accent); border-color: rgba(139,126,255,0.4); background: rgba(139,126,255,0.1); }

.bar { height: 10px; background: var(--surface-2); border-radius: 99px; overflow: hidden; border: 1px solid var(--line); }
.bar > i { display: block; height: 100%; background: linear-gradient(90deg, var(--accent), var(--accent-2)); border-radius: 99px; transition: width 0.5s ease; }
.bar.good > i { background: var(--good); }
.bar.warn > i { background: var(--warn); }
.bar.bad > i { background: var(--bad); }
.pbar { display: grid; grid-template-columns: 110px 1fr 48px; gap: 10px; align-items: center; font-size: 0.88rem; }
.pbar .num { text-align: right; color: var(--muted); font-weight: 600; }

.dots { display: inline-flex; gap: 5px; }
.dots i { width: 14px; height: 14px; border-radius: 50%; border: 1.5px solid var(--line); display: inline-block; }
.dots i.y { background: var(--good); border-color: var(--good); }
.dots i.n { background: transparent; border-color: var(--bad); }

table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
th, td { text-align: left; padding: 9px 10px; border-bottom: 1px solid var(--line); white-space: nowrap; }
th { color: var(--muted); font-weight: 700; font-size: 0.76rem; text-transform: uppercase; letter-spacing: 0.04em; }
.scroll { overflow-x: auto; }

.chart { width: 100%; max-width: 720px; height: auto; display: block; }
.chart text { fill: var(--muted); font-size: 11px; font-family: var(--font); }
.chart .grid-line { stroke: var(--line); stroke-width: 1; }
.chart .ref-line { stroke: var(--warn); stroke-dasharray: 4 4; stroke-width: 1.3; }
.legend { display: flex; gap: 16px; flex-wrap: wrap; font-size: 0.8rem; color: var(--muted); margin-top: 8px; }
.legend i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; }

.empty { color: var(--muted); padding: 18px; text-align: center; border: 1px dashed var(--line); border-radius: 14px; }
.note { color: var(--muted); font-size: 0.83rem; }
.callout { border-left: 3px solid var(--accent); background: var(--surface-2); padding: 11px 14px; border-radius: 0 12px 12px 0; color: var(--text); }
.callout.warn { border-color: var(--warn); }
.callout.bad { border-color: var(--bad); }
.big { font-size: 2.3rem; font-weight: 800; }
.verdict { font-size: 1.75rem; font-weight: 800; }
.verdict.High { color: var(--good); }
.verdict.Moderate { color: var(--warn); }
.verdict.Low { color: var(--bad); }

.toast {
  position: fixed; right: 18px; bottom: 18px;
  background: var(--surface-solid);
  color: var(--text);
  border: 1px solid var(--line);
  border-left: 4px solid var(--good);
  padding: 12px 16px;
  border-radius: 14px;
  max-width: min(380px, 88vw);
  z-index: 60;
  box-shadow: var(--shadow);
}
.toast.err { border-left-color: var(--bad); }
.loading { color: var(--muted); padding: 40px; text-align: center; }

@media (max-width: 860px) {
  .shell { grid-template-columns: 1fr; }
  .bento-hero { grid-template-columns: 1fr; }
  .side {
    position: sticky; top: 0; z-index: 20; height: auto;
    border-right: 0; border-bottom: 1px solid var(--line);
    padding: 12px 14px; gap: 10px;
  }
  .userbox { padding: 7px 10px; }
  nav { display: flex; overflow-x: auto; width: 100%; padding-bottom: 2px; gap: 6px; scrollbar-width: none; }
  nav::-webkit-scrollbar { display: none; }
  nav a { white-space: nowrap; padding: 7px 11px; font-size: 0.86rem; }
  .navgroup { display: none; }
  .modelstate { flex-direction: row; flex-wrap: wrap; gap: 12px; padding: 6px 10px; font-size: 0.72rem; }
  .row2 { grid-template-columns: 1fr; }
  .pbar { grid-template-columns: 90px 1fr 44px; }
  .chart text { font-size: 17px; }
}

@media print {
  .side, .toast, .no-print, .bg-orbs { display: none !important; }
  .shell { display: block; }
  body, .card { background: #fff; color: #000; border-color: #ccc; box-shadow: none; }
  .card { break-inside: avoid; }
}

/* Auth Screen */
.auth { position: relative; z-index: 1; min-height: 100vh; display: grid; place-items: center; padding: 24px 16px; }
.auth-card {
  background: var(--surface);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid var(--line);
  border-radius: 24px;
  padding: 28px 24px;
  width: min(420px, 100%);
  display: grid;
  gap: 18px;
  box-shadow: var(--shadow);
}
.auth-head { text-align: center; }
.auth-head p { margin: 4px 0 0; }
.center { text-align: center; }
.tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; background: var(--surface-2); padding: 4px; border-radius: 14px; border: 1px solid var(--line); }
.tab { background: transparent; color: var(--muted); border: 0; border-radius: 10px; padding: 8px; font: inherit; font-weight: 700; cursor: pointer; }
.tab.on { background: var(--surface-solid); color: var(--text); box-shadow: 0 2px 8px rgba(0,0,0,0.12); }

.muted { color: var(--muted); }
.small { font-size: 0.8rem; }
.navgroup { font-size: 0.68rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); padding: 10px 12px 2px; }
