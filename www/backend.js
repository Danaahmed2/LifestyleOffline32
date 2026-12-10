/* Offline backend: a JavaScript port of app.py + logic.py + db.py.
   SQLite runs inside the app (sql.js / WebAssembly) and is saved to IndexedDB.
   It answers every fetch("/api/...") call the front end makes, so app.js is unchanged. */
"use strict";
(function () {
  const realFetch = window.fetch.bind(window);
  let DB = null;
  const ready = init();

  // ---------------------------------------------------------------- storage
  const IDB = "lh_standalone", STORE = "kv";
  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(IDB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function idbGet(k) {
    const d = await idb();
    return new Promise((res) => { const q = d.transaction(STORE).objectStore(STORE).get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
  }
  async function idbPut(k, v) {
    const d = await idb();
    return new Promise((res) => { const t = d.transaction(STORE, "readwrite"); t.objectStore(STORE).put(v, k); t.oncomplete = () => res(); t.onerror = () => res(); });
  }
  let saveTimer = null;
  function persistNow() { clearTimeout(saveTimer); saveTimer = null; const data = DB.export(); DB.run("PRAGMA foreign_keys = ON"); return idbPut("db", data); }
  function persistSoon() { if (!saveTimer) saveTimer = setTimeout(persistNow, 250); }
  window.addEventListener("pagehide", () => { if (DB && saveTimer) persistNow(); });
  document.addEventListener("visibilitychange", () => { if (DB && saveTimer && document.hidden) persistNow(); });

  async function init() {
    const SQL = await initSqlJs({ locateFile: (f) => "lib/" + f });
    let bytes = await idbGet("db"), fromSeed = false;
    if (!bytes) {
      const r = await realFetch("seed.db");
      bytes = new Uint8Array(await r.arrayBuffer()); fromSeed = true;
    }
    DB = new SQL.Database(bytes);
    DB.run("PRAGMA foreign_keys = ON");
    const cols = q("PRAGMA table_info(lifestyle_profiles)").map((c) => c.name);
    ["username", "password_hash"].forEach((c) => { if (!cols.includes(c)) DB.run("ALTER TABLE lifestyle_profiles ADD COLUMN " + c + " TEXT"); });
    DB.run("CREATE UNIQUE INDEX IF NOT EXISTS ux_profiles_username ON lifestyle_profiles(username) WHERE username IS NOT NULL");
    if (fromSeed) await persistNow();
  }

  const fix = (a) => a.map((v) => (v === undefined ? null : typeof v === "boolean" ? +v : v));
  function q(sql, args = [], one = false) {
    const st = DB.prepare(sql); st.bind(fix(args));
    const rows = []; while (st.step()) rows.push(st.getAsObject()); st.free();
    return one ? rows[0] || null : rows;
  }
  function ex(sql, args = []) {
    DB.run(sql, fix(args));
    const id = DB.exec("SELECT last_insert_rowid()")[0].values[0][0];
    persistSoon();
    return id;
  }

  // ---------------------------------------------------------------- errors and helpers
  class ApiError extends Error { constructor(m, status = 400, code) { super(m); this.status = status; this.code = code; } }
  const MODEL_MSG = "AI predictions are not included in this offline app yet (the trained model files are needed).";
  const modelUnavailable = () => new ApiError(MODEL_MSG, 503, "model_unavailable");

  const rnd = (x, n = 0) => { const p = Math.pow(10, n); return Math.round((x + Number.EPSILON) * p) / p; };
  const sum = (a) => a.reduce((s, x) => s + x, 0);
  const pad = (n) => String(n).padStart(2, "0");
  const parseDate = (s) => { const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const isoOf = (d) => d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
  const diffDays = (a, b) => Math.round((a - b) / 86400000);
  const weekday = (d) => (d.getUTCDay() + 6) % 7; // Monday = 0
  const weekStart = (d) => addDays(d, -weekday(d));
  const today = () => { const n = new Date(); return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); };
  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  function isoDate(v, field = "date") {
    const s = String(v).slice(0, 10);
    const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? parseDate(s) : null;
    if (!d || isNaN(d) || isoOf(d) !== s) throw new ApiError(field + " must look like 2025-05-20.");
    return s;
  }
  function needFields(d, fields) {
    const miss = fields.filter((f) => d[f] === undefined || d[f] === null || d[f] === "");
    if (miss.length) throw new ApiError("Missing fields: " + miss.join(", "));
  }
  function num(d, f, lo, hi, integer) {
    const raw = d[f];
    const v = typeof raw === "number" ? raw : (typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN);
    if (!isFinite(v)) throw new ApiError(f + " must be a number.");
    if ((lo !== undefined && v < lo) || (hi !== undefined && v > hi)) throw new ApiError(f + " must be between " + lo + " and " + hi + ".");
    return integer ? Math.round(v) : v;
  }

  // ---------------------------------------------------------------- passwords (werkzeug pbkdf2 format)
  const enc = new TextEncoder();
  const hex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  async function pbkdf2(password, salt, iter) {
    const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
    return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: iter }, key, 256));
  }
  async function makeHash(password) {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    const salt = Array.from(bytes).map((b) => "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"[b % 62]).join("");
    return "pbkdf2:sha256:150000$" + salt + "$" + (await pbkdf2(password, salt, 150000));
  }
  async function checkHash(stored, password) {
    const m = /^pbkdf2:sha256:(\d+)\$([^$]+)\$([0-9a-f]+)$/.exec(stored || "");
    if (!m) return false;
    return (await pbkdf2(password, m[2], parseInt(m[1], 10))) === m[3];
  }

  // ---------------------------------------------------------------- session
  const getUid = () => { const v = localStorage.getItem("lh_uid"); return v ? parseInt(v, 10) : null; };
  const startSession = (uid) => localStorage.setItem("lh_uid", String(uid));
  const endSession = () => localStorage.removeItem("lh_uid");
  function currentUid() {
    const uid = getUid();
    if (uid === null || !q("SELECT id FROM lifestyle_profiles WHERE id = ?", [uid], true)) { endSession(); throw new ApiError("Please log in.", 401); }
    return uid;
  }
  function userIdArg(data, query) {
    const uid = currentUid();
    const raw = data ? data.user_id : query.get("user_id");
    if (raw !== undefined && raw !== null && raw !== "") {
      const given = Number(raw);
      if (!Number.isInteger(given)) throw new ApiError("user_id must be a number.");
      if (given !== uid) throw new ApiError("You can only open your own data.", 403);
    }
    return uid;
  }
  const publicProfile = (r) => { const o = Object.assign({}, r); delete o.password_hash; return o; };

  // ---------------------------------------------------------------- logic.py
  const AUTO_HABITS = [
    ["sleep", "Healthy sleep (7 h or more)", "sleep_hours", ">=", 7],
    ["early", "Early bedtime (before 12 AM)", "bedtime_num", "<=", 6],
    ["exercise", "Exercise (30 min or more)", "exercise_minutes", ">=", 30],
    ["steps", "Walking (7,500 steps or more)", "steps", ">=", 7500],
    ["caffeine", "Moderate caffeine (200 mg or less)", "caffeine_mg", "<=", 200],
  ];
  const GLOBAL_BY_DAY = [
    { day: "Monday", avg_productivity: 5.69, high_share: 0.295, avg_sleep: 7.16 },
    { day: "Tuesday", avg_productivity: 5.98, high_share: 0.392, avg_sleep: 6.87 },
    { day: "Wednesday", avg_productivity: 5.96, high_share: 0.396, avg_sleep: 6.77 },
    { day: "Thursday", avg_productivity: 5.84, high_share: 0.372, avg_sleep: 6.74 },
    { day: "Friday", avg_productivity: 5.70, high_share: 0.332, avg_sleep: 6.71 },
    { day: "Saturday", avg_productivity: 5.72, high_share: 0.299, avg_sleep: 7.28 },
    { day: "Sunday", avg_productivity: 5.81, high_share: 0.308, avg_sleep: 7.62 },
  ];
  const GLOBAL_BY_HABITS = [
    { habits_done: 0, avg_productivity: 4.25, days: 4656 }, { habits_done: 1, avg_productivity: 5.27, days: 5449 },
    { habits_done: 2, avg_productivity: 5.86, days: 5957 }, { habits_done: 3, avg_productivity: 6.10, days: 7539 },
    { habits_done: 4, avg_productivity: 6.83, days: 4183 }, { habits_done: 5, avg_productivity: 7.24, days: 2428 },
  ];

  function bedtimeToNum(t) {
    if (t === null || t === undefined || t === "") return null;
    const [h, m] = String(t).split(":").slice(0, 2).map((x) => parseInt(x, 10));
    return ((((h + m / 60) - 18) % 24) + 24) % 24;
  }
  const classify = (r) => (Number(r) <= 4 ? "Low" : Number(r) <= 6 ? "Moderate" : "High");

  function enrich(row) {
    const r = Object.assign({}, row);
    r.bedtime_num = bedtimeToNum(r.bedtime);
    const flags = {};
    AUTO_HABITS.forEach(([key, , metric, op, thr]) => {
      const v = r[metric];
      flags[key] = v === null || v === undefined ? 0 : +(op === ">=" ? v >= thr : v <= thr);
    });
    r.flags = flags;
    r.habits_done = sum(Object.values(flags));
    r.habit_rate = r.habits_done / AUTO_HABITS.length;
    r.productivity_class = classify(r.productivity_rating);
    return r;
  }
  function dailyRows(uid) {
    return q(`SELECT s.log_date, s.bedtime, s.sleep_hours, m.screen_time_hours, m.steps,
                     m.exercise_minutes, m.caffeine_mg, m.mood_score, m.productivity_rating
              FROM sleep_logs s JOIN daily_metrics m ON m.user_id = s.user_id AND m.log_date = s.log_date
              WHERE s.user_id = ? ORDER BY s.log_date`, [uid]).map(enrich);
  }
  function refDateFor(uid) {
    const r = q("SELECT MAX(log_date) AS d FROM sleep_logs WHERE user_id = ?", [uid], true);
    return r && r.d ? parseDate(r.d) : today();
  }
  function createAutoHabits(uid) {
    AUTO_HABITS.forEach(([key, name]) => ex("INSERT INTO habits (user_id, name, kind, auto_key) VALUES (?, ?, 'auto', ?)", [uid, name, key]));
  }
  function syncAutoHabitLogs(uid, row) {
    const r = enrich(row);
    q("SELECT id, auto_key FROM habits WHERE user_id = ? AND kind = 'auto'", [uid]).forEach((h) => {
      ex(`INSERT INTO habit_logs (habit_id, user_id, log_date, completed) VALUES (?, ?, ?, ?)
          ON CONFLICT(habit_id, log_date) DO UPDATE SET completed = excluded.completed`,
        [h.id, uid, r.log_date, r.flags[h.auto_key] || 0]);
    });
  }
  function streaks(dates, ref) {
    const days = Array.from(new Set(dates)).sort().map(parseDate);
    let best = 0, run = 0, prev = null;
    days.forEach((d) => { run = prev && diffDays(d, prev) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; });
    const set = new Set(days.map(isoOf));
    let cur = 0, d = ref;
    while (set.has(isoOf(d))) { cur++; d = addDays(d, -1); }
    return [cur, best];
  }
  function habitOverview(uid) {
    const ref = refDateFor(uid);
    const out = q("SELECT * FROM habits WHERE user_id = ? AND active = 1 ORDER BY id", [uid]).map((h) => {
      const logs = q("SELECT log_date, completed FROM habit_logs WHERE habit_id = ? ORDER BY log_date", [h.id]);
      const doneDates = logs.filter((l) => l.completed).map((l) => l.log_date);
      const [cur, best] = streaks(doneDates, ref);
      const byDate = {}; logs.forEach((l) => { byDate[l.log_date] = l.completed; });
      const logged = []; for (let i = 29; i >= 0; i--) { const k = isoOf(addDays(ref, -i)); if (k in byDate) logged.push(k); }
      const rate = logged.length ? sum(logged.map((k) => byDate[k])) / logged.length : null;
      const last7 = []; for (let i = 6; i >= 0; i--) { const k = isoOf(addDays(ref, -i)); last7.push(k in byDate ? byDate[k] : null); }
      return { id: h.id, name: h.name, kind: h.kind, auto_key: h.auto_key, current_streak: cur, best_streak: best,
        adherence_30d: rate === null ? null : rnd(rate, 3), total_completions: doneDates.length, last7 };
    });
    return { ref_date: isoOf(ref), habits: out };
  }
  function weeklyStats(rows) {
    const weeks = {};
    rows.forEach((r) => { const k = isoOf(weekStart(parseDate(r.log_date))); (weeks[k] = weeks[k] || []).push(r); });
    return Object.keys(weeks).sort().map((ws) => {
      const rs = weeks[ws], n = rs.length, avg = (k) => sum(rs.map((x) => x[k])) / n;
      return { week_start: ws, days: n, complete: n === 7, habit_rate: avg("habit_rate"), avg_sleep: avg("sleep_hours"),
        avg_steps: avg("steps"), avg_exercise: avg("exercise_minutes"), avg_caffeine: avg("caffeine_mg"),
        avg_mood: avg("mood_score"), avg_productivity: avg("productivity_rating") };
    });
  }
  // The two trained models (.pkl) cannot run inside the app, so predictions report "unavailable".
  function predictNextWeek() { throw modelUnavailable(); }
  function latestFeatures(uid) {
    const rows = dailyRows(uid); if (!rows.length) return null;
    const r = rows[rows.length - 1];
    return { sleep_hours: r.sleep_hours, screen_time_hours: r.screen_time_hours, steps: r.steps,
      exercise_minutes: r.exercise_minutes, caffeine_mg: r.caffeine_mg, bedtime_num: r.bedtime_num === null ? 6.0 : r.bedtime_num };
  }
  function predictProductivityFor(uid, features) {
    if (!features && !latestFeatures(uid)) return { available: false, reason: "No daily log yet. Add a check-in first." };
    throw modelUnavailable();
  }

  function analytics(uid) {
    const rows = dailyRows(uid), out = { days_logged: rows.length };
    if (rows.length < 14) {
      out.source = "dataset";
      out.note = "You have fewer than 14 logged days, so these are the findings from the full dataset (30,212 days, 500 people).";
      out.by_day = GLOBAL_BY_DAY; out.by_habits_done = GLOBAL_BY_HABITS;
    } else {
      out.source = "user"; out.note = "Based on your own logged days.";
      out.by_day = [];
      DAYS.forEach((name, i) => {
        const rs = rows.filter((r) => weekday(parseDate(r.log_date)) === i);
        if (rs.length) out.by_day.push({ day: name, avg_productivity: rnd(sum(rs.map((r) => r.productivity_rating)) / rs.length, 2),
          high_share: rnd(rs.filter((r) => r.productivity_class === "High").length / rs.length, 3), avg_sleep: rnd(sum(rs.map((r) => r.sleep_hours)) / rs.length, 2) });
      });
      out.by_habits_done = [];
      for (let k = 0; k < 6; k++) {
        const rs = rows.filter((r) => r.habits_done === k);
        if (rs.length) out.by_habits_done.push({ habits_done: k, avg_productivity: rnd(sum(rs.map((r) => r.productivity_rating)) / rs.length, 2), days: rs.length });
      }
    }
    if (out.by_day.length) {
      out.best_day = out.by_day.reduce((a, b) => (b.avg_productivity > a.avg_productivity ? b : a)).day;
      out.weakest_day = out.by_day.reduce((a, b) => (b.avg_productivity < a.avg_productivity ? b : a)).day;
    }
    out.class_counts = {}; ["Low", "Moderate", "High"].forEach((c) => { out.class_counts[c] = rows.filter((r) => r.productivity_class === c).length; });
    return out;
  }

  function goalProjection(g) {
    const prog = q("SELECT log_date, value FROM goal_progress WHERE goal_id = ? ORDER BY log_date", [g.id]);
    const startV = Number(g.start_value), target = Number(g.target_value);
    const startD = parseDate(g.start_date), deadline = parseDate(g.deadline);
    const dir = target >= startV ? 1 : -1;
    const last = prog[prog.length - 1];
    const current = last ? Number(last.value) : startV;
    const lastD = last ? parseDate(last.log_date) : startD;
    const span = target - startV;
    const pct = span === 0 ? 0 : Math.max(0, Math.min(1, (current - startV) / span));
    const elapsed = Math.max(1, diffDays(lastD, startD));
    const rate = last ? (current - startV) / elapsed : 0;
    const daysLeft = diffDays(deadline, lastD);
    const projected = current + rate * Math.max(0, daysLeft);
    const achieved = (current - target) * dir >= 0;
    const status = achieved ? "achieved" : daysLeft < 0 ? "missed" : (projected - target) * dir >= 0 ? "on_track" : "at_risk";
    const need = !achieved && daysLeft > 0 ? (target - current) / daysLeft : null;
    const msg = { achieved: "Goal reached. Well done!", missed: "The deadline has passed before the target was reached.",
      on_track: "At your current pace you will reach the target before the deadline.",
      at_risk: "At your current pace you will fall short. Raise your daily pace or extend the deadline." }[status];
    return { id: g.id, title: g.title, unit: g.unit, start_value: startV, target_value: target, current_value: current,
      progress_pct: rnd(pct, 3), start_date: g.start_date, deadline: g.deadline, days_left: daysLeft, pace_per_day: rnd(rate, 3),
      projected_at_deadline: rnd(projected, 2), needed_per_day: need === null ? null : rnd(need, 3), status, message: msg,
      history: prog.map((p) => ({ date: p.log_date, value: p.value })) };
  }
  const goalsOverview = (uid) => q("SELECT * FROM personal_goals WHERE user_id = ? ORDER BY id", [uid]).map(goalProjection);

  function tasksOverview(uid, status) {
    const ref = refDateFor(uid);
    let sql = "SELECT * FROM tasks WHERE user_id = ?"; const args = [uid];
    if (status) { sql += " AND status = ?"; args.push(status); }
    sql += " ORDER BY status DESC, due_date IS NULL, due_date, id";
    const tasks = q(sql, args);
    tasks.forEach((t) => {
      t.overdue = !!(t.status === "pending" && t.due_date && parseDate(t.due_date) < ref);
      t.postponed_times = q("SELECT COUNT(*) AS n FROM task_logs WHERE task_id = ? AND action = 'postponed'", [t.id], true).n;
    });
    return { ref_date: isoOf(ref), tasks };
  }

  function buildWeeklyReport(uid, wsStr) {
    const rows = dailyRows(uid);
    if (!rows.length) return { available: false, reason: "No daily logs yet." };
    const weeks = weeklyStats(rows);
    let ws;
    if (wsStr) ws = weekStart(parseDate(wsStr));
    else { const c = weeks.filter((w) => w.complete); ws = parseDate((c.length ? c : weeks)[(c.length ? c : weeks).length - 1].week_start); }
    const wk = weeks.find((w) => w.week_start === isoOf(ws));
    if (!wk) return { available: false, reason: "No logs in that week." };
    const rs = rows.filter((r) => isoOf(weekStart(parseDate(r.log_date))) === isoOf(ws));
    const prev = weeks.find((w) => w.week_start === isoOf(addDays(ws, -7)));
    const perHabit = AUTO_HABITS.map(([key, name]) => ({ habit: name, rate: rnd(sum(rs.map((r) => r.flags[key])) / rs.length, 3) }));
    const best = rs.reduce((a, b) => (b.productivity_rating > a.productivity_rating ? b : a));
    const worst = rs.reduce((a, b) => (b.productivity_rating < a.productivity_rating ? b : a));
    const a = isoOf(ws), b = isoOf(addDays(ws, 6));
    const doneN = q("SELECT COUNT(*) AS n FROM tasks WHERE user_id = ? AND status = 'done' AND substr(completed_at,1,10) BETWEEN ? AND ?", [uid, a, b], true).n;
    const lateN = q("SELECT COUNT(*) AS n FROM tasks WHERE user_id = ? AND status = 'pending' AND due_date BETWEEN ? AND ?", [uid, a, b], true).n;
    const postN = q("SELECT COUNT(*) AS n FROM task_logs WHERE user_id = ? AND action = 'postponed' AND substr(created_at,1,10) BETWEEN ? AND ?", [uid, a, b], true).n;
    const report = {
      available: true, week_start: a, week_end: b, days_logged: wk.days, complete_week: wk.complete,
      avg_sleep_hours: rnd(wk.avg_sleep, 2), avg_steps: Math.round(wk.avg_steps), avg_exercise_minutes: rnd(wk.avg_exercise, 1),
      avg_caffeine_mg: Math.round(wk.avg_caffeine), avg_mood: rnd(wk.avg_mood, 2), avg_productivity: rnd(wk.avg_productivity, 2),
      productivity_class: classify(wk.avg_productivity), habit_completion_rate: rnd(wk.habit_rate, 3),
      habit_completion_prev_week: prev ? rnd(prev.habit_rate, 3) : null, per_habit: perHabit,
      best_day: { date: best.log_date, rating: best.productivity_rating }, weakest_day: { date: worst.log_date, rating: worst.productivity_rating },
      tasks: { completed: doneN, still_pending_due_this_week: lateN, postponed: postN },
      goals: goalsOverview(uid).map((g) => ({ title: g.title, progress_pct: g.progress_pct, status: g.status })),
      next_week_prediction: null, suggestions: [],
    };
    const weakest = perHabit.reduce((x, y) => (y.rate < x.rate ? y : x));
    report.suggestions.push("Your weakest habit this week was '" + weakest.habit + "' (" + Math.round(weakest.rate * 100) + "% of days). Start by improving that one.");
    if (prev) {
      const d = wk.habit_rate - prev.habit_rate;
      if (d < -0.05) report.suggestions.push("Habit completion dropped compared with last week. Pick one habit to protect.");
      else if (d > 0.05) report.suggestions.push("Habit completion improved compared with last week. Keep the momentum.");
    }
    ex(`INSERT INTO productivity_reports (user_id, week_start, report_json) VALUES (?, ?, ?)
        ON CONFLICT(user_id, week_start) DO UPDATE SET report_json = excluded.report_json, created_at = CURRENT_TIMESTAMP`,
      [uid, a, JSON.stringify(report)]);
    return report;
  }

  function dashboard(uid) {
    const rows = dailyRows(uid), ref = refDateFor(uid);
    const pending = tasksOverview(uid).tasks.filter((t) => t.status === "pending");
    const last = rows[rows.length - 1];
    const preds = {};
    q("SELECT kind, output_json, created_at FROM lifestyle_predictions WHERE user_id = ? ORDER BY id DESC LIMIT 6", [uid]).forEach((p) => {
      if (!(p.kind in preds)) preds[p.kind] = { output: JSON.parse(p.output_json), created_at: p.created_at };
    });
    return {
      ref_date: isoOf(ref), days_logged: rows.length,
      today: !last ? null : { date: last.log_date, sleep_hours: last.sleep_hours, steps: last.steps, exercise_minutes: last.exercise_minutes,
        mood_score: last.mood_score, productivity_rating: last.productivity_rating, productivity_class: last.productivity_class,
        habits_done: last.habits_done, habits_total: AUTO_HABITS.length },
      series: rows.slice(-14).map((r) => ({ date: r.log_date, sleep_hours: r.sleep_hours, mood_score: r.mood_score,
        productivity_rating: r.productivity_rating, habit_rate: r.habit_rate })),
      habits: habitOverview(uid).habits,
      tasks: { pending: pending.length, overdue: pending.filter((t) => t.overdue).length, next: pending.slice(0, 4) },
      goals: goalsOverview(uid).slice(0, 4), weekly: weeklyStats(rows).slice(-6), latest_predictions: preds,
    };
  }

  // ---------------------------------------------------------------- routes (app.py)
  const failed = {};
  function cleanUsername(raw) {
    const u = String(raw || "").trim().toLowerCase();
    if (!/^[a-z0-9_.-]{3,30}$/.test(u)) throw new ApiError("Username: 3 to 30 characters, only letters, numbers, _ . -");
    return u;
  }
  const OPEN = new Set(["/api/health", "/api/auth/login", "/api/auth/register", "/api/auth/logout", "/api/auth/me"]);
  const done = (data, status = 200) => ({ data, status });
  const modelStatus = { ready: false, errors: [MODEL_MSG] };

  const routes = [
    ["GET", /^\/api\/health$/, () => done({ ok: true, models: { habit_adherence: modelStatus, productivity: modelStatus, models_dir: "offline" } })],
    ["POST", /^\/api\/auth\/register$/, async (c) => {
      const d = c.body; needFields(d, ["name", "username", "password"]);
      const username = cleanUsername(d.username), password = String(d.password);
      if (password.length < 6) throw new ApiError("Password must be at least 6 characters.");
      if (password.length > 200) throw new ApiError("Password is too long.");
      if (q("SELECT id FROM lifestyle_profiles WHERE username = ?", [username], true)) throw new ApiError("That username is already taken.", 409);
      const uid = ex("INSERT INTO lifestyle_profiles (name, age, gender, occupation, chronotype, username, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [String(d.name).trim().slice(0, 60), d.age, d.gender, d.occupation, d.chronotype, username, await makeHash(password)]);
      createAutoHabits(uid); startSession(uid);
      return done({ user: publicProfile(q("SELECT * FROM lifestyle_profiles WHERE id = ?", [uid], true)) }, 201);
    }],
    ["POST", /^\/api\/auth\/login$/, async (c) => {
      const d = c.body, username = String(d.username || "").trim().toLowerCase(), password = String(d.password || "");
      const now = Date.now(), recent = (failed[username] || []).filter((t) => now - t < 300000); failed[username] = recent;
      if (recent.length >= 5) throw new ApiError("Too many wrong attempts. Wait 5 minutes and try again.", 429);
      const row = q("SELECT * FROM lifestyle_profiles WHERE username = ?", [username], true);
      if (!(row && row.password_hash && (await checkHash(row.password_hash, password)))) { recent.push(now); throw new ApiError("Wrong username or password.", 401); }
      delete failed[username]; startSession(row.id);
      return done({ user: publicProfile(row) });
    }],
    ["POST", /^\/api\/auth\/logout$/, () => { endSession(); return done({ ok: true }); }],
    ["GET", /^\/api\/auth\/me$/, () => {
      const uid = getUid(), row = uid !== null ? q("SELECT * FROM lifestyle_profiles WHERE id = ?", [uid], true) : null;
      return done({ user: row ? publicProfile(row) : null });
    }],
    ["POST", /^\/api\/daily-log$/, (c) => {
      const d = c.body, uid = userIdArg(d);
      needFields(d, ["log_date", "bedtime", "sleep_hours", "screen_time_hours", "steps", "exercise_minutes", "caffeine_mg", "mood_score", "productivity_rating"]);
      const log_date = isoDate(d.log_date, "log_date");
      if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(String(d.bedtime))) throw new ApiError("bedtime must look like 23:30.");
      const row = { log_date, bedtime: String(d.bedtime), sleep_hours: num(d, "sleep_hours", 0, 24), screen_time_hours: num(d, "screen_time_hours", 0, 24),
        steps: num(d, "steps", 0, 100000, true), exercise_minutes: num(d, "exercise_minutes", 0, 600, true), caffeine_mg: num(d, "caffeine_mg", 0, 2000, true),
        mood_score: num(d, "mood_score", 1, 10), productivity_rating: num(d, "productivity_rating", 1, 10, true) };
      ex(`INSERT INTO sleep_logs (user_id, log_date, bedtime, sleep_hours) VALUES (?, ?, ?, ?)
          ON CONFLICT(user_id, log_date) DO UPDATE SET bedtime = excluded.bedtime, sleep_hours = excluded.sleep_hours`,
        [uid, log_date, row.bedtime, row.sleep_hours]);
      ex(`INSERT INTO daily_metrics (user_id, log_date, screen_time_hours, steps, exercise_minutes, caffeine_mg, mood_score, productivity_rating)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, log_date) DO UPDATE SET screen_time_hours = excluded.screen_time_hours,
          steps = excluded.steps, exercise_minutes = excluded.exercise_minutes, caffeine_mg = excluded.caffeine_mg,
          mood_score = excluded.mood_score, productivity_rating = excluded.productivity_rating`,
        [uid, log_date, row.screen_time_hours, row.steps, row.exercise_minutes, row.caffeine_mg, row.mood_score, row.productivity_rating]);
      syncAutoHabitLogs(uid, row);
      const s = enrich(row);
      return done({ saved: true, habits_done: s.habits_done, habit_flags: s.flags, productivity_class: s.productivity_class }, 201);
    }],
    ["GET", /^\/api\/daily-log$/, (c) => {
      const uid = userIdArg(null, c.query), limit = Math.min(parseInt(c.query.get("limit") || "30", 10), 365);
      const rows = dailyRows(uid).slice(-limit); rows.forEach((r) => delete r.flags);
      return done({ user_id: uid, logs: rows });
    }],
    ["GET", /^\/api\/habits$/, (c) => done(habitOverview(userIdArg(null, c.query)))],
    ["POST", /^\/api\/habits$/, (c) => {
      const d = c.body, uid = userIdArg(d); needFields(d, ["name"]);
      const id = ex("INSERT INTO habits (user_id, name, kind) VALUES (?, ?, 'manual')", [uid, d.name]);
      return done({ id, name: d.name, kind: "manual" }, 201);
    }],
    ["POST", /^\/api\/habits\/(\d+)\/log$/, (c, hid) => {
      const d = c.body, h = q("SELECT * FROM habits WHERE id = ?", [+hid], true);
      if (!h || h.user_id !== currentUid()) throw new ApiError("Habit not found.", 404);
      if (h.kind === "auto") throw new ApiError("This habit is computed automatically from your daily check-in.");
      const log_date = isoDate(d.log_date || isoOf(refDateFor(h.user_id)), "log_date");
      const completed = d.completed === undefined || d.completed ? 1 : 0;
      ex(`INSERT INTO habit_logs (habit_id, user_id, log_date, completed) VALUES (?, ?, ?, ?)
          ON CONFLICT(habit_id, log_date) DO UPDATE SET completed = excluded.completed`, [+hid, h.user_id, log_date, completed]);
      return done({ saved: true, log_date, completed }, 201);
    }],
    ["GET", /^\/api\/tasks$/, (c) => done(tasksOverview(userIdArg(null, c.query), c.query.get("status")))],
    ["POST", /^\/api\/tasks$/, (c) => {
      const d = c.body, uid = userIdArg(d); needFields(d, ["title"]);
      const due = d.due_date ? isoDate(d.due_date, "due_date") : null, priority = d.priority || "medium";
      if (!["low", "medium", "high"].includes(priority)) throw new ApiError("priority must be low, medium or high.");
      const id = ex("INSERT INTO tasks (user_id, title, due_date, priority) VALUES (?, ?, ?, ?)", [uid, d.title, due, priority]);
      ex("INSERT INTO task_logs (task_id, user_id, action) VALUES (?, ?, 'created')", [id, uid]);
      return done({ id }, 201);
    }],
    ["POST", /^\/api\/tasks\/(\d+)\/complete$/, (c, id) => {
      const t = getTask(+id), when = isoOf(refDateFor(t.user_id));
      ex("UPDATE tasks SET status = 'done', completed_at = ? WHERE id = ?", [when, t.id]);
      ex("INSERT INTO task_logs (task_id, user_id, action, created_at) VALUES (?, ?, 'completed', ?)", [t.id, t.user_id, when]);
      return done({ id: t.id, status: "done" });
    }],
    ["POST", /^\/api\/tasks\/(\d+)\/postpone$/, (c, id) => {
      const d = c.body, t = getTask(+id); needFields(d, ["new_due_date"]);
      const nd = isoDate(d.new_due_date, "new_due_date"), when = isoOf(refDateFor(t.user_id));
      ex("UPDATE tasks SET due_date = ? WHERE id = ?", [nd, t.id]);
      ex("INSERT INTO task_logs (task_id, user_id, action, note, created_at) VALUES (?, ?, 'postponed', ?, ?)", [t.id, t.user_id, t.due_date + " -> " + nd, when]);
      return done({ id: t.id, due_date: nd });
    }],
    ["DELETE", /^\/api\/tasks\/(\d+)$/, (c, id) => { const t = getTask(+id); ex("DELETE FROM tasks WHERE id = ?", [t.id]); return done({ deleted: t.id }); }],
    ["GET", /^\/api\/goals$/, (c) => done({ goals: goalsOverview(userIdArg(null, c.query)) })],
    ["POST", /^\/api\/goals$/, (c) => {
      const d = c.body, uid = userIdArg(d); needFields(d, ["title", "target_value", "deadline"]);
      const start = isoDate(d.start_date || isoOf(refDateFor(uid)), "start_date"), deadline = isoDate(d.deadline, "deadline");
      if (deadline <= start) throw new ApiError("deadline must be after the start date.");
      const id = ex("INSERT INTO personal_goals (user_id, title, target_value, unit, start_value, start_date, deadline) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [uid, d.title, num(d, "target_value"), d.unit, Number(d.start_value || 0), start, deadline]);
      return done({ id }, 201);
    }],
    ["POST", /^\/api\/goals\/(\d+)\/progress$/, (c, id) => {
      const d = c.body, g = q("SELECT * FROM personal_goals WHERE id = ?", [+id], true);
      if (!g || g.user_id !== currentUid()) throw new ApiError("Goal not found.", 404);
      needFields(d, ["value"]);
      const log_date = isoDate(d.log_date || isoOf(refDateFor(g.user_id)), "log_date");
      ex(`INSERT INTO goal_progress (goal_id, log_date, value) VALUES (?, ?, ?)
          ON CONFLICT(goal_id, log_date) DO UPDATE SET value = excluded.value`, [+id, log_date, num(d, "value")]);
      return done(goalProjection(q("SELECT * FROM personal_goals WHERE id = ?", [+id], true)), 201);
    }],
    ["GET", /^\/api\/analytics\/productivity$/, (c) => done(analytics(userIdArg(null, c.query)))],
    ["GET", /^\/api\/predict\/habit-adherence$/, (c) => { userIdArg(null, c.query); return done(predictNextWeek()); }],
    ["POST", /^\/api\/predict\/productivity$/, (c) => { const uid = userIdArg(c.body); return done(predictProductivityFor(uid, c.body.features)); }],
    ["GET", /^\/api\/reports\/weekly$/, (c) => done(buildWeeklyReport(userIdArg(null, c.query), c.query.get("week_start")))],
    ["POST", /^\/api\/reports\/weekly$/, (c) => done(buildWeeklyReport(userIdArg(c.body), c.query.get("week_start")))],
    ["GET", /^\/api\/reports$/, (c) => done({ reports: q("SELECT week_start, created_at FROM productivity_reports WHERE user_id = ? ORDER BY week_start DESC", [userIdArg(null, c.query)]) })],
    ["GET", /^\/api\/dashboard$/, (c) => done(dashboard(userIdArg(null, c.query)))],
  ];
  function getTask(id) {
    const t = q("SELECT * FROM tasks WHERE id = ?", [id], true);
    if (!t || t.user_id !== currentUid()) throw new ApiError("Task not found.", 404);
    return t;
  }

  async function handle(url, init) {
    await ready;
    const u = new URL(url, location.href), path = u.pathname, method = ((init && init.method) || "GET").toUpperCase();
    let body = {};
    try { body = init && init.body ? JSON.parse(init.body) : {}; } catch (e) { body = {}; }
    try {
      if (!OPEN.has(path)) currentUid();
      for (const [m, re, fn] of routes) {
        const mm = re.exec(path);
        if (m === method && mm) {
          const r = await fn({ body, query: u.searchParams }, ...mm.slice(1));
          return respond(r.data, r.status);
        }
      }
      throw new ApiError("Not found", 404);
    } catch (e) {
      if (e instanceof ApiError) return respond({ error: e.message, code: e.code }, e.status);
      console.error(e);
      return respond({ error: "App error: " + e.message }, 500);
    }
  }
  const respond = (data, status) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

  window.fetch = function (input, init) {
    const url = typeof input === "string" ? input : input.url;
    return /^\/api\//.test(new URL(url, location.href).pathname.replace(/^.*?\/api\//, "/api/")) && /\/api\//.test(url) ? handle(url.replace(/^.*?\/api\//, "/api/"), init) : realFetch(input, init);
  };
})();
