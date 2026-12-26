/* =====================================================================
   הגדרות — להחליף בפרטי פרויקט ה-Supabase (Settings → API)
   ===================================================================== */
const CONFIG = {
  SUPABASE_URL: 'https://btbqngxgxsvbcocxxdhk.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ0YnFuZ3hneHN2YmNvY3h4ZGhrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAwNzAwOTUsImV4cCI6MjEwNTY0NjA5NX0.Lf2BYf77Xtkp6zWyuDx8TF9BM9ceEIAG6IFVw3Viso8',
  EMAIL_DOMAIN: 'matalot-bait.app',  // שם המשתמש הופך לכתובת פנימית: username@EMAIL_DOMAIN
  VAPID_PUBLIC_KEY: 'BERU0o5NsXTgNvQjICsR_hSD6AswV2lE6llzKoZi2hzR8U81Nw2lJZfDhK35a1-XcJOuHBCGFnencwBklIFrX28'
};

/* ---------------- כלים ---------------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toEmail = u => `${u.trim().toLowerCase()}@${CONFIG.EMAIL_DOMAIN}`;
const USER_RE = /^[a-z0-9._-]{3,20}$/;
const HE_MONTHS = ['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
const CHORE_EMOJIS = ['🧹','🍽️','🗑️','🛏️','👕','🧺','🪴','🐶','🐱','🚗','🧽','🕯️','🛒','🍳','🪟','🚿','📚','🧸','🌳','🧼'];
const REWARD_EMOJIS = ['🎁','📱','🎮','🎬','🍕','🍦','🍫','🌙','💰','🎨','⚽','🎟️','🛍️','🏊','🎂','🧁','📖','🎧','🚲','⭐'];
const AVATARS = ['🦊','🐼','🦁','🐸','🐯','🐨','🦄','🐙','🐵','🐰','🐧','🦖','🐳','🦋','🌟','🚀'];
const COLORS = ['#5b4bdb','#e0454b','#17a26b','#f5a50b','#0ea5e9','#ec4899','#8b5cf6','#14b8a6'];

function ilDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Jerusalem', year:'numeric', month:'2-digit', day:'2-digit'}).format(d);
}
function addDays(iso, n) { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0,10); }
function weekStart(d = new Date()) { const s = ilDate(d); const dt = new Date(s + 'T00:00:00Z'); return addDays(s, -dt.getUTCDay()); }
function monthKey(d = new Date()) { return ilDate(d).slice(0,7); }
function monthName(mk) { const [y,m] = mk.split('-').map(Number); return `${HE_MONTHS[m-1]} ${y}`; }
function fmtWeek(ws) { const f = iso => { const [,m,d] = iso.split('-').map(Number); return `${d}.${m}`; }; return `${f(ws)}–${f(addDays(ws,6))}`; }
function fmtDate(iso) { return new Intl.DateTimeFormat('he-IL', {timeZone:'Asia/Jerusalem', day:'numeric', month:'numeric', hour:'2-digit', minute:'2-digit'}).format(new Date(iso)); }
function prevMonths(n) { const out = []; let [y,m] = monthKey().split('-').map(Number); for (let i=0;i<n;i++){ out.push(`${y}-${String(m).padStart(2,'0')}`); m--; if(!m){m=12;y--;} } return out; }

function toast(msg, type = '') { const t = $('#toast'); t.textContent = msg; t.className = 'show ' + type; clearTimeout(t._t); t._t = setTimeout(() => t.className = '', 2800); }
function errMsg(e) {
  const m = e?.message || String(e);
  if (/Invalid login/i.test(m)) return 'שם משתמש או סיסמה שגויים';
  if (/already registered|already exists|duplicate key.*username/i.test(m)) return 'שם המשתמש כבר תפוס';
  if (/Password should be/i.test(m)) return 'הסיסמה צריכה להכיל לפחות 6 תווים';
  if (/Email not confirmed/i.test(m)) return 'החשבון ממתין לאימות מייל — יש לכבות Confirm email ב-Supabase';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'אין חיבור לשרת';
  if (/email.*invalid/i.test(m)) return 'Supabase דחה את הכתובת הפנימית — נסו לשנות את EMAIL_DOMAIN';
  return m;
}
function must(res) { if (res.error) throw res.error; return res.data; }

/* ---------------- מצב ---------------- */
let sb, liveChan, liveTimer;
const S = { me:null, settings:{store_mode:'auto', store_days:3, family_name:'מטלות הבית'}, profiles:[], chores:[], selections:[], reports:[], rewards:[], redemptions:[], reminders:[], tasks:[], joins:[], contribs:[], priceSugs:[], photoUrls:{}, balances:{}, tab:null, sub:{}, push:'unknown' };
const PRAISES = ['כל הכבוד! 👏','עבודה מעולה 💪','תודה שעזרת לבית ❤️','ראיתי שהשקעת! ⭐','אלופ/ה! 🏆','איזה כיף לבית מסודר 😍'];
const DAY_LETTERS = ['א','ב','ג','ד','ה','ו','ש'];
/* תזכורות: כמה שורות של "ימים + שעה" (למשל א,ג,ה ב-16:00 · ו ב-10:00).
   נשמר כ-slots = [{d:יום, t:'HH:MM'}]; תזכורות ישנות (days+time) עדיין נקראות. */
function remRows(r) {
  if (r && Array.isArray(r.slots) && r.slots.length) {
    const byT = {};
    r.slots.forEach(x => { (byT[x.t] = byT[x.t] || []).push(x.d); });
    return Object.keys(byT).sort().map(t => ({ time: t, days: [...new Set(byT[t])].sort() }));
  }
  return [{ time: (r && r.time) || '17:00', days: (r && r.days) || [0,1,2,3,4,5] }];
}
function remSummary(r) {
  return remRows(r).map(x => `${x.days.map(d => DAY_LETTERS[d]).join(',')} ב-${x.time}`).join(' · ');
}
const CHEERS = ['כל ביצוע מקרב אותך לפרס 💪','את/ה חלק חשוב מהבית שלנו ❤️','צעד קטן, קרדיטים גדולים ⭐','מי שמתחיל מוקדם — מסיים בכיף 😎','אלופים לא מחכים לרגע האחרון 🏆','הבית אומר תודה! 🏠'];

const kids = (all = false) => S.profiles.filter(p => p.role === 'kid' && (all || p.active));
const prof = id => S.profiles.find(p => p.id === id);
const chore = id => S.chores.find(c => c.id === id);
const balanceOf = id => S.balances[id] || 0;
const curSel = (kid, ws = weekStart()) => S.selections.find(s => s.kid_id === kid && s.week_start === ws);
const selReps = sel => S.reports.filter(r => r.selection_id === sel.id && r.status !== 'rejected').sort((a,b) => a.created_at.localeCompare(b.created_at));
const monthEarned = (kid, mk = monthKey()) => S.reports.filter(r => r.kid_id === kid && r.status === 'approved' && monthKey(new Date(r.created_at)) === mk).reduce((a,r) => a + r.credits, 0);
const monthSpent = (kid, mk = monthKey()) => S.redemptions.filter(r => r.kid_id === kid && r.status !== 'rejected' && monthKey(new Date(r.created_at)) === mk).reduce((a,r) => a + r.cost, 0)
  + S.contribs.filter(c => c.kid_id === kid && monthKey(new Date(c.created_at)) === mk).reduce((a,c) => a + c.amount, 0);
const poolOf = r => S.contribs.filter(c => c.reward_id === r.id && c.round === r.shared_round).reduce((a,c) => a + c.amount, 0);
const familyRewards = () => S.rewards.filter(r => r.active && r.shared);
const taskJoins = id => S.joins.filter(j => j.task_id === id).sort((a,b) => a.created_at.localeCompare(b.created_at));
const taskClaim = id => S.reports.find(r => r.task_id === id && r.status === 'pending');
const taskExpired = t => !!t.deadline && t.deadline < ilDate();
const openTasks = () => S.tasks.filter(t => t.status === 'open' && !taskExpired(t));
const fmtDay = iso => { const [,m,d] = iso.split('-').map(Number); return `${d}.${m}`; };
const repEmoji = r => r.kind === 'task' ? '⚡' : r.kind === 'bonus' ? (r.auto === 'streak' ? '🔥' : r.credits < 0 ? '⚠️' : '🎉') : esc(chore(r.chore_id)?.emoji || '✅');
const pendingReports = () => S.reports.filter(r => r.status === 'pending');
const pendingRedemptions = () => S.redemptions.filter(r => r.status === 'pending');
const choresFor = kid => S.chores.filter(c => c.active && (!c.assigned_to || !c.assigned_to.length || c.assigned_to.includes(kid)));

function storeInfo() {
  const s = S.settings;
  if (s.store_mode === 'open') return {open:true, text:'החנות פתוחה'};
  if (s.store_mode === 'closed') return {open:false, text:'החנות סגורה כרגע'};
  const [y,m,d] = ilDate().split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const openFrom = last - s.store_days + 1;
  if (d >= openFrom) return {open:true, text:`החנות פתוחה עד סוף ${HE_MONTHS[m-1]}`};
  const days = openFrom - d;
  return {open:false, days, text: days === 1 ? 'החנות נפתחת מחר!' : `החנות נפתחת בעוד ${days} ימים (${openFrom}.${m})`};
}

/* ---------------- טעינה ---------------- */
async function refresh(silent) {
  try {
    const since = addDays(weekStart(), -7*26);
    const remP = sb.from('ch_reminders').select('*');
    const opt = q => Promise.resolve(q).then(r => r.error ? [] : (r.data || []), () => []);   // טבלאות של עדכון 3 — אם עוד לא הורץ, פשוט ריק
    const extra = Promise.all([
      opt(sb.from('ch_tasks').select('*').order('created_at', {ascending:false}).limit(100)),
      opt(sb.from('ch_task_joins').select('*')),
      opt(sb.from('ch_contributions').select('*').order('created_at', {ascending:false}).limit(1000)),
      S.me && S.me.role === 'admin' ? opt(sb.rpc('ch_price_suggestions')) : Promise.resolve([]),
    ]);
    const [st, pr, ch, se, re, rw, rd, bl, rm] = await Promise.all([
      sb.from('ch_settings').select('*').eq('id',1).maybeSingle(),
      sb.from('ch_profiles').select('*').order('created_at'),
      sb.from('ch_chores').select('*').order('sort').order('created_at'),
      sb.from('ch_selections').select('*').gte('week_start', since),
      sb.from('ch_reports').select('*').order('created_at', {ascending:false}).limit(1000),
      sb.from('ch_rewards').select('*').order('cost'),
      sb.from('ch_redemptions').select('*').order('created_at', {ascending:false}).limit(500),
      sb.rpc('ch_balances'),
      remP,
    ]);
    S.reminders = rm.error ? [] : rm.data;   // אם עדכון 2 עוד לא הורץ — פשוט בלי תזכורות
    [S.tasks, S.joins, S.contribs, S.priceSugs] = await extra;
    if (st.data) S.settings = st.data;
    S.profiles = must(pr); S.chores = must(ch); S.selections = must(se);
    S.reports = must(re); S.rewards = must(rw); S.redemptions = must(rd);
    S.balances = Object.fromEntries((must(bl) || []).map(b => [b.kid_id, b.balance]));
    const me = S.profiles.find(p => p.id === S.me.id); if (me) S.me = me;
    render();
  } catch (e) { console.error(e); if (!silent) toast(errMsg(e), 'bad'); }
}
async function run(fn, okMsg) {
  try { await fn(); if (okMsg) toast(okMsg, 'ok'); await refresh(); return true; }
  catch (e) { console.error(e); toast(errMsg(e), 'bad'); return false; }
}
function subscribeLive() {
  if (liveChan) sb.removeChannel(liveChan);
  const kick = () => { clearTimeout(liveTimer); liveTimer = setTimeout(() => refresh(true), 600); };
  liveChan = sb.channel('ch-live');
  ['ch_reports','ch_redemptions','ch_selections','ch_tasks','ch_task_joins','ch_contributions'].forEach(t => liveChan.on('postgres_changes', {event:'*', schema:'public', table:t}, kick));
  liveChan.subscribe();
}
let hiddenAt = 0;
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (!S.me) return;
  await refresh(true);
  if (S.me.role === 'kid' && hiddenAt && Date.now() - hiddenAt > 20 * 60 * 1000) showWelcome();
});

/* ניווט מקישור / מהתראה (#approvals, #store ...) */
function goHash(h) {
  h = (h || '').replace(/^.*#/, '');
  if (!S.me || !h || h.includes('=')) return;
  const views = S.me.role === 'admin' ? ADMIN_VIEWS : KID_VIEWS;
  if (h === 'certificate' && S.me.role === 'kid') { closeModal(); ACT.cert({ id: S.me.id, month: monthKey() }); }
  else if (views[h]) { S.tab = h; closeModal(); render(); }
  try { history.replaceState(null, '', location.pathname + location.search); } catch (_) {}
}
window.addEventListener('hashchange', () => goHash(location.hash));
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'nav') goHash(e.data.url); });

/* ---------------- התראות (Push) ---------------- */
function b64uToU8(s) { const p = '='.repeat((4 - s.length % 4) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); }
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
async function currentSub() { try { const reg = await navigator.serviceWorker.ready; return await reg.pushManager.getSubscription(); } catch (_) { return null; } }
async function checkPush() {
  if (!pushSupported()) S.push = 'unsupported';
  else if (Notification.permission === 'denied') S.push = 'denied';
  else S.push = (Notification.permission === 'granted' && await currentSub()) ? 'on' : 'off';
  return S.push;
}
async function enablePush() {
  if (!pushSupported()) throw new Error('הדפדפן הזה לא תומך בהתראות. באייפון צריך קודם "הוספה למסך הבית" ולפתוח משם.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('לא ניתנה הרשאה להתראות. אפשר לאשר בהגדרות האתר בדפדפן.');
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToU8(CONFIG.VAPID_PUBLIC_KEY) });
  const j = sub.toJSON();
  must(await sb.rpc('ch_save_push', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }));
  S.push = 'on';
}
async function disablePush() {
  const sub = await currentSub();
  if (sub) { await sb.from('ch_push_subs').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe().catch(() => {}); }
  S.push = 'off';
}
function pushBlock(full = true) {
  const st = S.push;
  if (st === 'unsupported') return `<div class="status-line off">⚠️ הדפדפן הזה לא תומך בהתראות. באייפון: "הוספה למסך הבית" ואז לפתוח משם.</div>`;
  if (st === 'denied') return `<div class="status-line off">🔕 ההתראות חסומות בדפדפן. צריך לאשר אותן בהגדרות האתר (סמל המנעול ליד הכתובת).</div>`;
  if (st === 'on') return `<div class="status-line on">🔔 ההתראות פעילות במכשיר הזה</div>${full ? `<div class="row" style="margin-bottom:12px"><button type="button" class="btn sm ghost" data-act="testPush">שליחת התראת בדיקה</button><button type="button" class="btn sm soft-bad" data-act="pushOff">כיבוי במכשיר הזה</button></div>` : ''}`;
  return `<div class="status-line off">🔕 ההתראות כבויות במכשיר הזה</div><button type="button" class="btn block" data-act="pushOn" style="margin-bottom:12px">🔔 הפעלת התראות במכשיר הזה</button>`;
}

/* ---------------- עידוד ---------------- */
const adminName = () => S.profiles.find(p => p.role === 'admin')?.display_name || 'ההורה';
const daysLeftInWeek = () => 6 - new Date(ilDate() + 'T00:00:00Z').getUTCDay();
const daysLeftText = () => { const d = daysLeftInWeek(); return d === 0 ? 'היום היום האחרון בשבוע!' : d === 1 ? 'נשאר רק עוד יום אחד בשבוע' : `נשארו ${d} ימים עד סוף השבוע`; };
function weekDoneAuto(s) {
  const c = s && chore(s.chore_id);
  return !!c && S.reports.filter(r => r.selection_id === s.id && r.status === 'approved').length >= c.times_per_week;
}
function weekDone(kid, ws) {
  const s = curSel(kid, ws); if (!s) return false;
  return s.done_override === true || s.done_override === false ? s.done_override : weekDoneAuto(s);
}
function streak(kid) {
  let n = 0, w = weekStart();
  if (weekDone(kid, w)) n++;
  w = addDays(w, -7);
  while (weekDone(kid, w) && n < 60) { n++; w = addDays(w, -7); }
  return n;
}
function goalOf(kid) { const p = prof(kid); const r = p && p.goal_reward_id && S.rewards.find(x => x.id === p.goal_reward_id && x.active); return r || null; }
function goalCard(kid, compact) {
  const g = goalOf(kid), bal = balanceOf(kid);
  if (!g) return compact ? '' : `<div class="card goal"><div class="em">🎯</div><div style="flex:1"><b>עוד אין לך יעד</b><div class="muted small">בוחרים פרס בחנות ורואים כמה נשאר אליו</div></div><button class="btn sm ghost" data-act="tab" data-tab="store">לבחירה</button></div>`;
  const pct = Math.min(100, Math.round(bal / g.cost * 100)), left = g.cost - bal;
  return `<div class="${compact ? 'box' : 'card'} goal"><div class="em">${esc(g.emoji)}</div><div style="flex:1"><div class="row-between"><b>🎯 ${esc(g.title)}</b><span class="credit">${Math.min(bal, g.cost)}/${g.cost}</span></div>
    <div class="bar"><span style="width:${pct}%"></span></div><div class="muted small" style="margin-top:6px">${left > 0 ? `עוד ${left} קרדיטים ליעד` : 'יש לך מספיק קרדיטים! 🎉'}</div></div></div>`;
}
function confetti() {
  const em = ['🎉','⭐','✨','🎊','💜'];
  for (let i = 0; i < 28; i++) {
    const s = document.createElement('span'); s.className = 'confetti'; s.textContent = em[i % em.length];
    s.style.left = Math.random() * 100 + 'vw'; s.style.animationDuration = (1.6 + Math.random() * 1.6) + 's'; s.style.animationDelay = Math.random() * .5 + 's';
    document.body.appendChild(s); setTimeout(() => s.remove(), 4000);
  }
}
/* מטלה עם כמה ביצועים: הקרדיט על השלמת כולם */
const isMulti = c => c && c.times_per_week > 1;
const creditLabel = c => isMulti(c) ? `⭐ ${c.credits} על השלמת כל ${c.times_per_week} הביצועים` : `⭐ ${c.credits}`;
function multiFinal(r) {   // האם אישור הדיווח הזה משלים את השבוע
  const c = chore(r.chore_id); if (!isMulti(c) || !r.selection_id) return true;
  return S.reports.filter(x => x.selection_id === r.selection_id && x.status === 'approved' && x.id !== r.id).length + 1 >= c.times_per_week;
}
function execNo(r) {   // מספר הביצוע (לפי סדר הדיווחים)
  const list = S.reports.filter(x => x.selection_id === r.selection_id && x.status !== 'rejected').sort((a,b) => a.created_at.localeCompare(b.created_at));
  return list.findIndex(x => x.id === r.id) + 1;
}

function streakInfo(kid) {
  const N = Math.max(2, S.settings.streak_weeks || 4), B = S.settings.streak_bonus || 0;
  const ws = weekStart(), thisDone = weekDone(kid, ws);
  let prev = 0, w = addDays(ws, -7);
  while (weekDone(kid, w) && prev < 60) { prev++; w = addDays(w, -7); }
  const n = prev + (thisDone ? 1 : 0);
  let msg = '';
  if (B > 0) {
    const wk = k => k === 1 ? 'שבוע אחד' : `${k} שבועות`;
    if (thisDone) {
      const left = N - (n % N);
      msg = n % N === 0 ? `השלמת ${n} שבועות ברצף — הרווחת בונוס של ${B} קרדיטים! 🎉` : `השלמת ${wk(n)} ברצף. עוד ${wk(left)} יזכו אותך בבונוס של ${B} קרדיטים`;
    } else if (prev > 0) {
      const need = N - (prev % N);
      msg = need === 1 ? `השלמת ${wk(prev)} ברצף. השלמת השבוע הזה תזכה אותך בבונוס של ${B} קרדיטים!` : `השלמת ${wk(prev)} ברצף. עוד ${need} שבועות (כולל השבוע) לבונוס של ${B} קרדיטים`;
    } else msg = `${N} שבועות ברצף של מטלה שהושלמה = בונוס של ${B} קרדיטים. מתחילים השבוע!`;
  }
  return { n, prev, thisDone, N, B, msg };
}
function streakCard(kid) { const si = streakInfo(kid); return si.msg ? `<div class="card streak-card"><span class="ic">🔥</span><div>${esc(si.msg)}</div></div>` : ''; }

/* תעודה חודשית — זמינה מהערב (19:00) שלפני פתיחת החנות, ותמיד לחודשים קודמים */
function certAvailable(mk = monthKey()) {
  if (mk < monthKey()) return true;
  const [y, m] = mk.split('-').map(Number), last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const openFrom = last - (S.settings.store_days || 3) + 1, d = +ilDate().slice(8);
  const h = +new Intl.DateTimeFormat('en-GB', { timeZone:'Asia/Jerusalem', hour:'2-digit', hourCycle:'h23' }).format(new Date());
  return d > openFrom - 1 || (d === openFrom - 1 && h >= 19);
}
function certStats(kid, mk) {
  const inM = r => monthKey(new Date(r.reviewed_at || r.created_at)) === mk;
  const appr = S.reports.filter(r => r.kid_id === kid && r.status === 'approved' && inM(r));
  const weeks = [...new Set(S.selections.filter(s => s.kid_id === kid && addDays(s.week_start, 3).slice(0, 7) === mk).map(s => s.week_start))];
  const st = {
    chores: appr.filter(r => r.kind === 'chore').length,
    tasks: appr.filter(r => r.kind === 'task').length,
    earned: appr.reduce((a, r) => a + r.credits, 0),
    weeks: weeks.length, done: weeks.filter(w => weekDone(kid, w)).length,
    gave: S.contribs.filter(c => c.kid_id === kid && monthKey(new Date(c.created_at)) === mk).reduce((a, c) => a + c.amount, 0),
    praises: [...new Set(appr.map(r => r.admin_note).filter(Boolean))].slice(0, 3),
    streak: streakInfo(kid).n,
  };
  st.title = st.weeks >= 3 && st.done === st.weeks ? '🏆 אלופ/ת המטלות' : st.tasks >= 2 ? '⚡ כוכב/ת הבונוסים' : st.gave > 0 ? '🤝 שחקן/ית קבוצה' : st.done >= 2 ? '💪 מתמיד/ה' : st.chores > 0 ? '⭐ עוזר/ת הבית' : '🌱 החודש הבא שלך!';
  return st;
}
function certHtml(kid, mk) {
  const k = prof(kid), st = certStats(kid, mk), cur = mk === monthKey();
  return `<div class="cert"><div class="ttl">📜 תעודת סיכום חודשית</div><div class="mon">${monthName(mk)}</div>
    <span class="avatar lg" style="--c:${k.color}">${esc(k.avatar)}</span><div class="name">${esc(k.display_name)}</div><div class="badge-t">${st.title}</div>
    <div class="g"><div><b>${st.chores}</b>ביצועים שאושרו</div><div><b>${st.done}/${st.weeks}</b>שבועות מושלמים</div><div><b>⭐ ${st.earned}</b>קרדיטים</div>
      <div><b>⚡ ${st.tasks}</b>משימות בונוס</div><div><b>🤝 ${st.gave}</b>לקופה המשפחתית</div><div><b>🔥 ${st.streak}</b>שבועות ברצף</div></div>
    ${st.praises.length ? st.praises.map(p => `<div class="q">״${esc(p)}״</div>`).join('') : ''}
    <div class="sig">באהבה, ${esc(adminName())} ❤️</div>
    ${cur && kid === S.me.id ? `<p class="muted small" style="margin-top:10px">🛍️ ${esc(storeInfo().text)} · יש לך ⭐ ${balanceOf(kid)}</p>` : ''}</div>`;
}
function certButtons(kid) {
  const months = prevMonths(6).filter(mk => certAvailable(mk) && (mk === monthKey() || S.reports.some(r => r.kid_id === kid && r.status === 'approved' && monthKey(new Date(r.created_at)) === mk)));
  return months.length ? `<div class="row" style="flex-wrap:wrap">${months.map(mk => `<button class="btn sm ghost" data-act="cert" data-id="${kid}" data-month="${mk}">📜 ${monthName(mk)}</button>`).join('')}</div>` : '<p class="muted small">התעודה הראשונה תגיע בערב שלפני פתיחת החנות 😉</p>';
}

/* תמונות */
async function compressImage(file) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('לא הצלחתי לקרוא את התמונה')); i.src = URL.createObjectURL(file); });
  const sc = Math.min(1, 1280 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
  return await new Promise(res => c.toBlob(res, 'image/jpeg', 0.72));
}
async function uploadPhoto(file) {
  const blob = await compressImage(file);
  const path = `${S.me.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  must(await sb.storage.from('ch-photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false }));
  return path;
}
function photoField(required) {
  return `<div class="field"><label>📷 תמונה ${required ? '<span style="color:var(--bad)">(חובה במטלה הזו)</span>' : '(לא חובה)'}</label>
    <div class="photo-btns"><label class="photo-box"><input type="file" data-photo-in accept="image/*" capture="environment" hidden>📷 צילום עכשיו</label><label class="photo-box"><input type="file" data-photo-in accept="image/*" hidden>🖼️ מהגלריה</label></div>
    <img class="photo-prev" hidden alt="">
    <span class="hint">התמונה נמחקת אוטומטית אחרי שהדיווח מאושר</span></div>`;
}
function wirePhoto(m) {
  m.querySelectorAll('[data-photo-in]').forEach(inp => inp.onchange = () => {
    const f = inp.files[0], img = m.querySelector('.photo-prev'); if (!f) return;
    m._photo = f; img.src = URL.createObjectURL(f); img.hidden = false;
  });
}
async function submitReport(m, base, required, okMsg) {
  const f = m.querySelector('form'), btn = f.querySelector('[type=submit]'), file = m._photo || null;
  if (required && !file) return toast('צריך לצרף תמונה 📷', 'bad');
  btn.disabled = true; btn.textContent = file ? 'מעלה תמונה…' : 'שולח…';
  const ok = await run(async () => {
    const photo_path = file ? await uploadPhoto(file) : null;
    must(await sb.from('ch_reports').insert({ ...base, kid_id: S.me.id, note: f.note.value.trim() || null, photo_path }));
  }, okMsg);
  if (ok) closeModal(); else { btn.disabled = false; btn.textContent = '📨 שליחה לאישור'; }
}
function loadPhotos() {
  document.querySelectorAll('img[data-photo]').forEach(async img => {
    const p = img.dataset.photo, c = S.photoUrls[p];
    if (c && c.exp > Date.now()) { if (img.src !== c.url) img.src = c.url; return; }
    const { data } = await sb.storage.from('ch-photos').createSignedUrl(p, 900);
    if (data) { S.photoUrls[p] = { url: data.signedUrl, exp: Date.now() + 840000 }; img.src = data.signedUrl; }
    else img.replaceWith(Object.assign(document.createElement('div'), { className: 'muted small', textContent: '📷 התמונה כבר לא זמינה' }));
  });
}

/* קופה משפחתית */
function familyCard(r, compact) {
  const pool = poolOf(r), pct = Math.min(100, Math.round(pool / r.cost * 100)), full = pool >= r.cost;
  const givers = {}; S.contribs.filter(c => c.reward_id === r.id && c.round === r.shared_round).forEach(c => givers[c.kid_id] = (givers[c.kid_id] || 0) + c.amount);
  const isKid = S.me.role === 'kid';
  return `<div class="card family"><div class="head"><div class="em">${esc(r.emoji)}</div><div style="flex:1"><div class="muted small">🏡 פרס משפחתי · חוסכים ביחד</div><b>${esc(r.title)}</b></div><span class="credit">${pool}/${r.cost}</span></div>
    <div class="bar"><span style="width:${pct}%"></span></div>
    ${Object.keys(givers).length && !compact ? `<div class="givers">${Object.entries(givers).sort((a,b) => b[1]-a[1]).map(([id, v]) => { const k = prof(id); return k ? `<span class="giver"><span class="avatar" style="--c:${k.color}">${esc(k.avatar)}</span>${esc(k.display_name)} · ${v}</span>` : ''; }).join('')}</div>` : ''}
    ${full ? `<div class="done-msg" style="margin-top:12px">🎉 הקופה מלאה! ${isKid ? esc(adminName()) + ' יממש את הפרס בקרוב' : 'אפשר לממש את הפרס'}</div>`
      : isKid ? `<div class="row-between" style="margin-top:12px"><span class="muted small">חסרים עוד ${r.cost - pool} קרדיטים</span><button class="btn sm" data-act="contribute" data-id="${r.id}">🤝 תרומה לקופה</button></div>` : ''}
  </div>`;
}

function lsGet(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (_) {} }

function showWelcome() {
  const me = S.me; if (!me || me.role !== 'kid' || $('#modal-root').innerHTML) return;
  const seenKey = 'matalot-seen-' + me.id, seen = lsGet(seenKey), nowIso = new Date().toISOString();
  const fresh = seen ? S.reports.filter(r => r.kid_id === me.id && r.status !== 'pending' && (r.reviewed_at || r.created_at) > seen) : [];
  lsSet(seenKey, nowIso);
  const ok = fresh.filter(r => r.status === 'approved'), bad = fresh.filter(r => r.status === 'rejected');

  const sel = curSel(me.id), c = sel && chore(sel.chore_id);
  let big, head, sub = '', btns;
  if (!c) {
    big = '🤔'; head = 'עוד לא בחרת מטלה לשבוע הזה'; sub = `${daysLeftText()} — בוחרים מטלה ומתחילים לצבור ⭐`;
    btns = `<button class="btn big" data-act="tab" data-tab="chores">לבחירת מטלה</button>`;
  } else {
    const reps = selReps(sel), left = c.times_per_week - reps.length, waiting = reps.some(r => r.status === 'pending');
    if (left > 0) {
      big = c.emoji; head = `${c.title}: ${left > 1 ? `נשארו עוד ${left} ביצועים` : 'נשאר עוד ביצוע אחד'}`;
      sub = isMulti(c) ? `סימנת ${reps.length} מתוך ${c.times_per_week} · ⭐ ${c.credits} קרדיטים בהשלמת כולם · ${daysLeftText()}` : `⭐ ${c.credits} קרדיטים מחכים לך · ${daysLeftText()}`;
      btns = `<button class="btn big" data-act="report">${isMulti(c) ? `✋ סימון ביצוע ${reps.length + 1}` : '✋ ביצעתי! לדיווח'}</button><button class="btn ghost block" style="margin-top:8px" data-act="closeModal">אעשה את זה אחר כך</button>`;
    } else if (waiting) {
      big = '⏳'; head = 'הכל דווח!'; sub = `מחכה לאישור של ${esc(adminName())}`; btns = `<button class="btn big" data-act="closeModal">מעולה</button>`;
    } else {
      big = '🏆'; head = 'סיימת את המטלה של השבוע!'; sub = 'כל הכבוד, ממש אלופ/ה'; btns = `<button class="btn big" data-act="closeModal">יש!</button>`;
    }
  }
  const body = `<div class="welcome">
    ${ok.length || bad.length ? `<div class="box">${ok.map(r => `<div class="cele"><span>${repEmoji(r)} ${esc(r.title)}${r.admin_note ? `<div class="praise-note">💬 ${esc(r.admin_note)}</div>` : ''}</span><b class="credit">${r.credits > 0 ? '+' : ''}${r.credits}</b></div>`).join('')}${bad.map(r => `<div class="cele"><span>✕ ${esc(r.title)} לא אושר${r.admin_note ? ' · ' + esc(r.admin_note) : ''}</span></div>`).join('')}</div>` : ''}
    <div class="big">${esc(big)}</div><h3>${esc(head)}</h3><p class="muted">${sub}</p>
    ${goalCard(me.id, true)}
    ${(() => { const si = streakInfo(me.id); return si.msg && (si.prev || si.thisDone) ? `<div class="box" style="text-align:center">🔥 ${esc(si.msg)}</div>` : ''; })()}
    ${(() => { const mine = openTasks().filter(t => taskJoins(t.id).some(j => j.kid_id === me.id) && !taskClaim(t.id)); const free = openTasks().filter(t => !taskJoins(t.id).some(j => j.kid_id === me.id) && taskJoins(t.id).length < t.max_people); return mine.length ? `<div class="box">⚡ המשימה שלך: <b>${esc(mine[0].title)}</b> — אל תשכח/י לדווח כשמסיימים</div>` : free.length ? `<div class="box">⚡ יש ${free.length === 1 ? 'משימת בונוס פתוחה' : free.length + ' משימות בונוס פתוחות'} — <a href="#chores">להצצה</a></div>` : ''; })()}
    ${certAvailable() ? `<button class="btn ghost block" style="margin-top:12px" data-act="cert" data-id="${me.id}" data-month="${monthKey()}">📜 תעודת הסיכום של ${HE_MONTHS[+monthKey().slice(5) - 1]} מוכנה!</button>` : ''}
    <div class="quote">${CHEERS[Math.floor(Math.random() * CHEERS.length)]}</div>
    <div style="margin-top:16px">${btns}</div></div>`;
  openModal(`היי ${me.display_name} ${me.avatar}`, body);
  if (ok.some(r => r.credits > 0)) confetti();
}

/* ---------------- כניסה ---------------- */
async function boot() {
  if (CONFIG.SUPABASE_URL.includes('YOUR-')) {
    $('#app').innerHTML = `<div class="auth"><div class="card"><div class="logo">🏠</div><h1>כמעט מוכן</h1><p class="sub">צריך להזין בקובץ index.html את כתובת ה-Supabase ואת ה-anon key (בראש הסקריפט, באובייקט CONFIG).</p></div></div>`;
    return;
  }
  // שגיאה שחזרה מגוגל (למשל כשהחיבור נכשל)
  const qs = new URLSearchParams(location.search + '&' + location.hash.replace(/^#/, ''));
  const oauthErr = qs.get('error_description') || qs.get('error');
  sb = supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {auth:{storageKey:'matalot-auth', flowType:'implicit', detectSessionInUrl:true}});
  const { data:{ session } } = await sb.auth.getSession();
  if (oauthErr || /access_token|error/.test(location.hash) || qs.has('code')) { try { history.replaceState(null, '', location.pathname); } catch (_) {} }
  if (oauthErr) return showAuth(googleErr(oauthErr));
  if (session) return enter();
  showAuth();
}

/* ---------------- Google ---------------- */
const APP_URL = () => location.origin + location.pathname;
function googleErr(m) {
  m = decodeURIComponent(String(m || '')).replace(/\+/g, ' ');
  if (/manual linking/i.test(m)) return 'החיבור לגוגל עוד לא הופעל ב-Supabase (צריך להדליק "Allow manual linking").';
  if (/provider is not enabled|Unsupported provider/i.test(m)) return 'הכניסה עם Google עוד לא הופעלה ב-Supabase.';
  if (/redirect/i.test(m)) return 'כתובת האפליקציה לא מאושרת ב-Supabase (URL Configuration → Redirect URLs).';
  return 'הכניסה עם Google נכשלה: ' + m;
}
async function googleSignIn() {
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: APP_URL(), queryParams: { prompt: 'select_account' } } });
  if (error) toast(googleErr(error.message), 'bad');
}
const googleAdmins = () => S.profiles.filter(p => p.role === 'admin' && String(p.username).startsWith('google:'));

/* כניסה ראשונה עם Google: אימות חד-פעמי עם שם המשתמש והסיסמה של ההורה */
function renderClaim(user, error) {
  const email = user.email || (user.identities || []).find(i => i.provider === 'google')?.identity_data?.email || '';
  $('#app').innerHTML = `<div class="auth"><form class="card" id="claimF">
    <div class="logo">🔐</div><h1>חיבור חשבון Google</h1>
    <p class="sub">נכנסת עם <b dir="ltr">${esc(email)}</b>.<br>כדי לחבר אותו כחשבון הורה — פעם אחת בלבד — הזן/י את שם המשתמש והסיסמה של ההורה.</p>
    ${error ? `<div class="err">${esc(error)}</div>` : ''}
    <div class="field"><label>שם משתמש של ההורה</label><input class="input" name="u" autocomplete="username" autocapitalize="none" dir="ltr" required></div>
    <div class="field"><label>סיסמה</label><input class="input" name="p" type="password" autocomplete="current-password" dir="ltr" required></div>
    <button class="btn big" type="submit">חיבור והמשך</button>
    <button type="button" class="btn ghost block" id="claimNo" style="margin-top:8px">ביטול</button></form></div>`;
  $('#claimNo').onclick = async () => { await sb.auth.signOut({ scope: 'local' }); showAuth(); };
  $('#claimF').onsubmit = async ev => {
    ev.preventDefault(); const f = ev.target; f.querySelector('[type=submit]').disabled = true;
    const { error } = await sb.rpc('ch_claim_google', { p_username: f.u.value.trim(), p_password: f.p.value });
    if (error) return renderClaim(user, /function|schema cache/i.test(error.message) ? 'צריך קודם להריץ את update-7-google.sql ב-Supabase' : errMsg(error));
    toast('חשבון Google חובר ✓ מעכשיו נכנסים בלחיצה', 'ok');
    enter();
  };
}

async function showAuth(error) {
  const { data:hasAdmin, error:e } = await sb.rpc('ch_has_admin');
  if (e) {
    $('#app').innerHTML = `<div class="auth"><div class="card"><div class="logo">⚠️</div><h1>אין חיבור למסד הנתונים</h1><p class="sub">${esc(errMsg(e))}<br>ודאו שהרצתם את schema.sql בפרויקט.</p><button class="btn block" data-act="reloadPage">נסו שוב</button></div></div>`;
    return;
  }
  hasAdmin ? renderLogin(error) : renderSetup(error);
}

function renderLogin(error) {
  $('#app').innerHTML = `<div class="auth"><form class="card" id="loginF">
    <div class="logo">🏠</div><h1>מטלות הבית</h1><p class="sub">כניסה עם שם משתמש וסיסמה</p>
    ${error ? `<div class="err">${esc(error)}</div>` : ''}
    <div class="field"><label>שם משתמש</label><input class="input" name="u" autocomplete="username" autocapitalize="none" dir="ltr" required></div>
    <div class="field"><label>סיסמה</label><input class="input" name="p" type="password" autocomplete="current-password" dir="ltr" required></div>
    <button class="btn big" type="submit">כניסה</button>
    <div class="or-line"><span>או</span></div>
    <button type="button" class="btn big google-btn" id="gBtn"><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg> כניסה עם Google</button>
    <p class="muted small" style="text-align:center;margin-top:8px">לחשבון שחובר לגוגל בהגדרות</p></form></div>`;
  $('#gBtn').onclick = googleSignIn;
  $('#loginF').onsubmit = async ev => {
    ev.preventDefault(); const f = ev.target; const b = f.querySelector('button'); b.disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: toEmail(f.u.value), password: f.p.value });
    if (error) { b.disabled = false; return renderLogin(errMsg(error)); }
    enter();
  };
}

function renderSetup(error) {
  $('#app').innerHTML = `<div class="auth"><form class="card" id="setupF">
    <div class="logo">👑</div><h1>הגדרה ראשונה</h1><p class="sub">יצירת חשבון המנהל (ההורה)</p>
    ${error ? `<div class="err">${esc(error)}</div>` : ''}
    <div class="field"><label>השם שלך</label><input class="input" name="n" required placeholder="אבא"></div>
    <div class="field"><label>שם משתמש</label><input class="input" name="u" dir="ltr" autocapitalize="none" required><span class="hint">אותיות באנגלית, ספרות, נקודה או מקף (3–20)</span></div>
    <div class="field"><label>סיסמה</label><input class="input" name="p" type="password" dir="ltr" minlength="6" required></div>
    <button class="btn big" type="submit">יצירת מנהל</button></form></div>`;
  $('#setupF').onsubmit = async ev => {
    ev.preventDefault(); const f = ev.target; const u = f.u.value.trim().toLowerCase();
    if (!USER_RE.test(u)) return renderSetup('שם המשתמש צריך להיות באנגלית, 3–20 תווים');
    f.querySelector('button').disabled = true;
    let { data, error } = await sb.auth.signUp({ email: toEmail(u), password: f.p.value });
    if (error && /already registered/i.test(error.message)) ({ data, error } = await sb.auth.signInWithPassword({ email: toEmail(u), password: f.p.value }));
    if (error) return renderSetup(errMsg(error));
    if (!data.session) return renderSetup('החשבון נוצר אבל ממתין לאימות מייל. כבו את "Confirm email" ב-Supabase (Authentication → Sign In / Providers → Email) ונסו שוב.');
    const r = await sb.rpc('ch_bootstrap_admin', { p_username: u, p_display: f.n.value.trim() });
    if (r.error) return renderSetup(errMsg(r.error));
    enter();
  };
}

async function enter() {
  const { data:{ user } } = await sb.auth.getUser();
  if (!user) return showAuth();
  S.identities = user.identities || [];
  const { data:p } = await sb.from('ch_profiles').select('*').eq('id', user.id).maybeSingle();
  if (!p && S.identities.some(i => i.provider === 'google')) return renderClaim(user);
  if (!p || !p.active) {
    $('#app').innerHTML = `<div class="auth"><div class="card"><div class="logo">🔒</div><h1>אין גישה</h1><p class="sub">${p ? 'החשבון הושבת ע״י המנהל.' : 'החשבון הזה לא רשום באפליקציה.'}</p><button class="btn block" data-act="logoutNow">יציאה</button></div></div>`;
    return;
  }
  S.me = p; S.tab = p.role === 'admin' ? 'overview' : 'home';
  await refresh(); subscribeLive();
  await checkPush();
  if (S.push === 'on') { const sub = await currentSub(); if (sub) { const j = sub.toJSON(); sb.rpc('ch_save_push', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }).then(() => {}); } }
  if (p.role === 'kid' && !S.reminders.length) {   // תזכורת ברירת מחדל לילד חדש
    const r = await sb.from('ch_reminders').insert({ kid_id: p.id }).select();
    if (!r.error) S.reminders = r.data;
  }
  render();
  if (location.hash.length > 1) goHash(location.hash);
  else if (p.role === 'kid') showWelcome();
}
async function logout() {
  if (liveChan) sb.removeChannel(liveChan);
  try { await disablePush(); } catch (_) {}   // מכשיר משותף — שלא יקבל התראות של המשתמש הקודם
  await sb.auth.signOut({ scope: 'local' }); S.me = null; closeModal(); showAuth();
}

/* ---------------- מודאל ---------------- */
function openModal(title, body) {
  const root = $('#modal-root');
  root.innerHTML = `<div class="overlay" data-act="bg"><div class="modal" role="dialog"><div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" data-act="closeModal" aria-label="סגירה">✕</button></div><div class="modal-body">${body}</div></div></div>`;
  return root.querySelector('.modal');
}
function closeModal() { $('#modal-root').innerHTML = ''; S.reopen = null; }
function rerenderOpen() { const re = S.reopen; render(); if (re && $('#modal-root').innerHTML) re(); }
function confirmBox(title, text, okLabel = 'אישור', cls = '') {
  return new Promise(res => {
    const m = openModal(title, `<p class="muted">${text}</p><div class="row-end"><button class="btn ghost" id="cNo">ביטול</button><button class="btn ${cls}" id="cYes">${okLabel}</button></div>`);
    m.querySelector('#cNo').onclick = () => { closeModal(); res(false); };
    m.querySelector('#cYes').onclick = () => { closeModal(); res(true); };
  });
}
function emojiPicker(name, value, list) {
  return `<input class="input" name="${name}" value="${esc(value)}" maxlength="8" style="width:90px;text-align:center;font-size:1.4rem">
    <div class="emoji-row" data-for="${name}">${list.map(e => `<button type="button" class="emo ${e===value?'on':''}" data-emo="${e}">${e}</button>`).join('')}</div>`;
}
function wirePickers(m) {
  m.querySelectorAll('.emoji-row').forEach(row => row.addEventListener('click', e => {
    const b = e.target.closest('.emo'); if (!b) return;
    m.querySelector(`[name="${row.dataset.for}"]`).value = b.dataset.emo;
    row.querySelectorAll('.emo').forEach(x => x.classList.toggle('on', x === b));
  }));
  m.querySelectorAll('.colors').forEach(row => row.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    m.querySelector(`[name="${row.dataset.for}"]`).value = b.dataset.c;
    row.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  }));
}

/* ---------------- מסגרת ---------------- */
const KID_TABS = [['home','🏠','הבית שלי'],['chores','📋','מטלות'],['store','🛍️','חנות'],['history','📈','היסטוריה']];
const ADMIN_TABS = [['overview','📊','סקירה'],['approvals','✅','אישורים'],['chores','📋','מטלות'],['store','🛍️','חנות'],['kids','👧','ילדים'],['settings','⚙️','הגדרות']];

function render() {
  if (!S.me) return;
  const admin = S.me.role === 'admin';
  const views = admin ? ADMIN_VIEWS : KID_VIEWS;
  const tabs = admin ? ADMIN_TABS : KID_TABS;
  const pend = pendingReports().length + pendingRedemptions().length;
  const keep = {}; document.querySelectorAll('#app input[id^="pr-"], #app input[id^="cr-"]').forEach(i => keep[i.id] = i.value);
  $('#app').innerHTML = `
    <header class="topbar"><div class="in">
      <div class="brand"><div class="logo">🏠</div><div><div class="brand-t">${esc(S.settings.family_name || 'מטלות הבית')}</div><div class="brand-s">${admin ? 'לוח מנהל' : 'הדף של ' + esc(S.me.display_name)}</div></div></div>
      <div class="row"><button class="icon-btn" data-act="refresh" title="רענון">↻</button><button class="avatar" style="--c:${S.me.color}" data-act="account">${esc(S.me.avatar)}</button></div>
    </div></header>
    <main class="shell">${views[S.tab]()}</main>
    <nav class="nav"><div class="in">${tabs.map(([k,ic,l]) => `<button class="${S.tab===k?'on':''}" data-act="tab" data-tab="${k}"><span class="ic">${ic}</span>${l}${admin && k==='approvals' && pend ? `<span class="badge">${pend}</span>` : ''}</button>`).join('')}</div></nav>`;
  Object.entries(keep).forEach(([id, v]) => { const el = document.getElementById(id); if (el) el.value = v; });
  loadPhotos();
}

const statusChip = s => s === 'approved' ? '<span class="chip ok">אושר ✓</span>' : s === 'rejected' ? '<span class="chip bad">נדחה</span>' : '<span class="chip warn">ממתין ⏳</span>';
const empty = (e, t) => `<div class="empty-state"><div class="e">${e}</div>${t}</div>`;

/* =====================================================================
   מסכי ילד
   ===================================================================== */
function weeklyCard(kidId, interactive) {
  const ws = weekStart(), sel = curSel(kidId), c = sel && chore(sel.chore_id);
  if (!sel || !c) {
    return `<div class="card week empty"><div class="big-emoji">🤔</div><h3>עוד לא נבחרה מטלה לשבוע</h3><p class="muted">שבוע ${fmtWeek(ws)} · בחרו מטלה מהרשימה והתחילו לצבור קרדיטים</p>${interactive ? `<div style="margin-top:14px"><button class="btn" data-act="tab" data-tab="chores">לבחירת מטלה</button></div>` : ''}</div>`;
  }
  const reps = selReps(sel), left = c.times_per_week - reps.length, multi = isMulti(c);
  const okN = reps.filter(r => r.status === 'approved').length;
  const dots = Array.from({length:c.times_per_week}, (_, i) => { const r = reps[i]; return `<span class="dot ${!r ? '' : r.status === 'approved' ? 'ok' : 'wait'}">${!r ? (multi ? i + 1 : '') : r.status === 'approved' ? '✓' : '⏳'}</span>`; }).join('');
  return `<div class="card week">
    <div class="week-top"><span class="chip">המטלה השבועית · ${fmtWeek(ws)}${c.photo_required ? ' · 📷' : ''}</span><span class="credit">⭐ ${c.credits}${multi ? ' לשבוע' : ''}</span></div>
    <div class="week-main"><div class="big-emoji">${esc(c.emoji)}</div><div><h3>${esc(c.title)}</h3>${c.description ? `<p class="muted small">${esc(c.description)}</p>` : ''}</div></div>
    ${multi ? `<div class="row-between" style="margin-top:14px"><b>${reps.length} מתוך ${c.times_per_week} ביצועים סומנו</b><span class="muted small">${okN} אושרו</span></div><div class="bar"><span style="width:${Math.round(reps.length / c.times_per_week * 100)}%"></span></div>
      <p class="muted small" style="margin-top:6px">⭐ ${c.credits} קרדיטים נכנסים כשכל ${c.times_per_week} הביצועים מאושרים</p>` : ''}
    <div class="dots">${dots}</div>
    ${interactive ? `<div class="week-foot">${left > 0
      ? `<button class="btn big" data-act="report">${multi ? `✋ סימון ביצוע ${reps.length + 1} מתוך ${c.times_per_week}` : '✋ ביצעתי! שליחה לאישור'}</button><span class="muted small">${multi ? (left === 1 ? 'נשאר רק עוד ביצוע אחד!' : `נשארו עוד ${left} ביצועים`) : 'נשאר עוד דיווח אחד השבוע'} · ${daysLeftText()}</span>`
      : `<div class="done-msg" style="width:100%">🎉 השלמת את כל הביצועים לשבוע הזה!</div>`}</div>` : ''}
  </div>`;
}

function leaderboard(meId) {
  const ks = kids(); if (ks.length < 2) return '';
  const rows = ks.map(k => ({k, v:monthEarned(k.id)})).sort((a,b) => b.v - a.v);
  const max = Math.max(1, ...rows.map(r => r.v));
  return `<div class="section-t">🏆 הלוח המשפחתי · ${HE_MONTHS[+monthKey().slice(5)-1]}</div>
    <div class="card">${rows.map((r,i) => `<div class="lb-row ${r.k.id===meId?'lb-me':''}"><span class="lb-pos">${i+1}</span><span class="avatar" style="--c:${r.k.color};width:32px;height:32px;font-size:17px">${esc(r.k.avatar)}</span><span style="min-width:64px">${esc(r.k.display_name)}</span><div class="lb-bar"><span style="width:${Math.round(r.v/max*100)}%"></span></div><span class="credit">⭐ ${r.v}</span></div>`).join('')}</div>`;
}

function kidHome() {
  const me = S.me, st = storeInfo();
  const pend = S.reports.filter(r => r.kid_id === me.id && r.status === 'pending').reduce((a,r) => a + r.credits, 0);
  const recent = S.reports.filter(r => r.kid_id === me.id).slice(0, 5);
  const stk = streak(me.id), rem = S.reminders.find(r => r.kid_id === me.id);
  const remText = !rem || !rem.enabled ? 'התזכורות כבויות' : `תזכורות: ${remSummary(rem)}`;
  return `<div class="stack">
    <div class="card hero">
      <div class="muted small">שלום ${esc(me.display_name)} ${esc(me.avatar)} · היתרה שלך</div>
      <div class="row" style="margin-top:6px"><span class="hero-num">${balanceOf(me.id)}</span><span style="font-size:1.6rem">⭐</span></div>
      <div class="hero-row">
        <div class="hero-pill">החודש צברת <b>${monthEarned(me.id)}</b></div>
        ${pend ? `<div class="hero-pill">ממתין לאישור <b>${pend}</b></div>` : ''}
        ${stk ? `<div class="hero-pill">🔥 <b>${stk}</b> ${stk === 1 ? 'שבוע' : 'שבועות'} ברצף</div>` : ''}
        <div class="hero-pill">🛍️ ${esc(st.text)}</div>
      </div>
    </div>
    ${weeklyCard(me.id, true)}
    ${streakCard(me.id)}
    ${(() => {
      const mine = openTasks().filter(t => taskJoins(t.id).some(j => j.kid_id === me.id));
      const free = openTasks().filter(t => !taskJoins(t.id).some(j => j.kid_id === me.id) && taskJoins(t.id).length < t.max_people && !taskClaim(t.id));
      if (mine.length) return mine.map(t => taskItem(t, me.id)).join('');
      return free.length ? `<div class="card row-between task"><div><b>⚡ ${free.length === 1 ? 'משימת בונוס פתוחה' : free.length + ' משימות בונוס פתוחות'}</b><div class="muted small">${esc(free[0].emoji || '')} ${esc(free[0].title)} · ⭐ ${free[0].credits}</div></div><button class="btn sm" data-act="tab" data-tab="chores">להצצה</button></div>` : '';
    })()}
    ${certAvailable() ? `<div class="card row-between" style="border:2px solid var(--gold)"><div><b>📜 תעודת הסיכום של ${HE_MONTHS[+monthKey().slice(5) - 1]} מוכנה!</b><div class="muted small">בואו לראות כמה הספקת החודש</div></div><button class="btn sm" data-act="cert" data-id="${me.id}" data-month="${monthKey()}">לתעודה</button></div>` : ''}
    ${goalCard(me.id)}
    ${familyRewards().map(r => familyCard(r, true)).join('')}
    <div class="card row-between"><div class="row"><span style="font-size:26px">${S.push === 'on' && rem && rem.enabled ? '🔔' : '🔕'}</span><div><b>תזכורות</b><div class="muted small">${S.push === 'on' ? esc(remText) : 'ההתראות לא מופעלות במכשיר הזה'}</div></div></div><button class="btn sm ghost" data-act="reminders" data-id="${me.id}">הגדרה</button></div>
  </div>
  ${leaderboard(me.id)}
  <div class="section-t">פעילות אחרונה</div>
  ${recent.length ? `<div class="list">${recent.map(r => `<div class="item"><div class="em">${repEmoji(r)}</div><div class="body"><div class="title">${esc(r.title)}</div><div class="sub">${fmtDate(r.created_at)}${r.admin_note ? ' · ' + esc(r.admin_note) : ''}</div></div><div class="side"><span class="credit">${r.credits>0?'+':''}${r.credits}</span>${statusChip(r.status)}</div></div>`).join('')}</div>` : empty('🌱', 'עוד אין פעילות — בחרו מטלה והתחילו!')}`;
}

function taskItem(t, kidId) {
  const js = taskJoins(t.id), joined = js.some(j => j.kid_id === kidId), claim = taskClaim(t.id), full = js.length >= t.max_people;
  const share = Math.floor(t.credits / Math.max(js.length + (joined || full ? 0 : 1), 1));
  let btn;
  if (claim) btn = `<span class="chip warn">⏳ ממתין לאישור</span>`;
  else if (joined) btn = `<button class="btn sm" data-act="reportTask" data-id="${t.id}">✋ סיימנו!</button><button class="btn sm ghost" data-act="leaveTask" data-id="${t.id}">עזיבה</button>`;
  else if (full) btn = `<button class="btn sm ghost" disabled>מלא</button>`;
  else btn = `<button class="btn sm" data-act="joinTask" data-id="${t.id}">${js.length ? '🤝 הצטרפות' : '🙋 אני לוקח/ת'}</button>`;
  return `<div class="item task ${joined ? 'mine' : ''}"><div class="em">${esc(t.emoji || '⚡')}</div><div class="body">
    <div class="title">${esc(t.title)}</div>${t.description ? `<div class="sub">${esc(t.description)}</div>` : ''}
    <div class="chips"><span class="chip gold">⭐ ${t.credits}${t.max_people > 1 ? ' לחלוקה' : ''}</span>${t.max_people > 1 ? `<span class="chip gray">👥 עד ${t.max_people} · ~${share} לכל אחד</span>` : ''}${t.deadline ? `<span class="chip gray">⏰ עד ${fmtDay(t.deadline)}</span>` : ''}${t.photo_required ? '<span class="chip gray">📷 עם תמונה</span>' : ''}</div>
    ${t.max_people > 1 || js.length ? `<div class="ppl">${js.map(j => { const k = prof(j.kid_id); return k ? `<span class="avatar" style="--c:${k.color}" title="${esc(k.display_name)}">${esc(k.avatar)}</span>` : ''; }).join('')}${Array.from({ length: Math.max(0, t.max_people - js.length) }, () => '<span class="slot"></span>').join('')}</div>` : ''}
  </div><div class="side">${btn}</div></div>`;
}

function kidChores() {
  const me = S.me, ws = weekStart(), sel = curSel(me.id);
  const locked = sel && selReps(sel).length > 0;
  const list = choresFor(me.id);
  const tasks = openTasks();
  return `${tasks.length ? `<h2>⚡ משימות בונוס</h2><p class="muted" style="margin-bottom:12px">משימות חד-פעמיות מעבר למטלה השבועית. במשימה משותפת — הקרדיטים מתחלקים בין כל המשתתפים.</p><div class="list" style="margin-bottom:22px">${tasks.map(t => taskItem(t, me.id)).join('')}</div>` : ''}
  <h2>בחירת מטלה שבועית</h2>
    <p class="muted" style="margin-bottom:14px">שבוע ${fmtWeek(ws)} · בוחרים מטלה אחת לשבוע. ${locked ? 'כבר דיווחת על המטלה שלך, אז השבוע אי אפשר להחליף.' : 'אפשר להחליף עד הדיווח הראשון.'}</p>
    ${list.length ? `<div class="list">${list.map(c => {
      const mine = sel && sel.chore_id === c.id;
      const others = S.selections.filter(s => s.chore_id === c.id && s.week_start === ws && s.kid_id !== me.id).map(s => prof(s.kid_id)).filter(Boolean);
      const taken = c.exclusive && others.length;
      let btn;
      if (mine) btn = `<span class="chip ok">✓ שלי השבוע</span>`;
      else if (taken) btn = `<button class="btn sm ghost" disabled>תפוסה</button>`;
      else if (locked) btn = `<button class="btn sm ghost" disabled>נעול</button>`;
      else btn = `<button class="btn sm" data-act="pick" data-id="${c.id}">${sel ? 'החלפה' : 'בחירה'}</button>`;
      return `<div class="item ${mine?'mine':''} ${taken&&!mine?'disabled':''}"><div class="em">${esc(c.emoji)}</div><div class="body">
        <div class="title">${esc(c.title)}</div>${c.description ? `<div class="sub">${esc(c.description)}</div>` : ''}
        <div class="chips"><span class="chip gold">${creditLabel(c)}</span>${c.exclusive?'<span class="chip gray">🔒 לילד אחד</span>':''}${c.photo_required?'<span class="chip gray">📷 עם תמונה</span>':''}${others.length?`<span class="chip">${taken?'נבחרה ע״י':'גם'} ${others.map(o=>esc(o.display_name)).join(', ')}</span>`:''}</div>
      </div><div class="side">${btn}</div></div>`; }).join('')}</div>` : empty('📭', 'עדיין אין מטלות זמינות')}`;
}

function kidStore() {
  const me = S.me, st = storeInfo(), bal = balanceOf(me.id);
  const mine = S.redemptions.filter(r => r.kid_id === me.id).slice(0, 10);
  const rewards = S.rewards.filter(r => r.active && !r.shared);
  return `<div class="row-between" style="margin-bottom:12px"><h2>חנות הקרדיטים</h2><span class="chip gold" style="font-size:.95rem">יש לך ⭐ ${bal}</span></div>
    ${familyRewards().length ? `<div class="stack" style="margin-bottom:14px">${familyRewards().map(r => familyCard(r)).join('')}</div>` : ''}
    <div class="banner ${st.open?'open':'closed'}"><span class="ic">${st.open?'🛍️':'⏰'}</span><div>${esc(st.text)}${st.open?'':'<div class="small" style="font-weight:400">בינתיים אפשר להסתכל ולתכנן 😉 (לקופה המשפחתית אפשר לתרום תמיד)</div>'}</div></div>
    <div class="rewards" style="margin-top:14px">${rewards.map(r => {
      const out = r.stock !== null && r.stock <= 0;
      const can = st.open && !out && bal >= r.cost;
      const missing = r.cost - bal;
      const isGoal = me.goal_reward_id === r.id;
      return `<div class="reward ${isGoal?'goal-on':''}"><div class="em">${esc(r.emoji)}</div><div class="title">${esc(r.title)}</div>${r.description?`<div class="muted small">${esc(r.description)}</div>`:''}<div class="cost">⭐ ${r.cost}</div>
        <button class="goal-btn ${isGoal?'on':''}" data-act="setGoal" data-id="${isGoal?'':r.id}">${isGoal?'🎯 היעד שלי':'🎯 לקבוע כיעד'}</button>
        ${out ? '<span class="chip gray">אזל</span>' : r.stock !== null ? `<span class="muted small">נשארו ${r.stock}</span>` : ''}
        <button class="btn sm ${can?'':'ghost'}" ${can?'':'disabled'} data-act="buy" data-id="${r.id}">${!st.open?'סגור':missing>0?`חסרים ${missing}`:'קנייה'}</button></div>`; }).join('') || empty('🎁', 'החנות עוד ריקה')}</div>
    <div class="section-t">הבקשות שלי</div>
    ${mine.length ? `<div class="list">${mine.map(r => `<div class="item"><div class="em">${esc(r.emoji||'🎁')}</div><div class="body"><div class="title">${esc(r.title)}</div><div class="sub">${fmtDate(r.created_at)}${r.admin_note?' · '+esc(r.admin_note):''}</div></div><div class="side"><span class="credit">-${r.cost}</span>${r.status==='approved'?'<span class="chip ok">התקבל 🎉</span>':statusChip(r.status)}${r.status==='pending'?`<button class="btn sm soft-bad" data-act="cancelBuy" data-id="${r.id}">ביטול</button>`:''}</div></div>`).join('')}</div>` : empty('🛒', 'עוד לא ביקשת פרסים')}`;
}

function activityList(kidId, limit = 40) {
  const items = [
    ...S.contribs.filter(c => c.kid_id === kidId).map(c => { const r = S.rewards.find(x => x.id === c.reward_id); return {t:c.created_at, html:`<div class="item"><div class="em">🤝</div><div class="body"><div class="title">תרומה לקופה: ${esc(r?.title || 'פרס משפחתי')}</div><div class="sub">${fmtDate(c.created_at)}</div></div><div class="side"><span class="credit">-${c.amount}</span></div></div>`}; }),
    ...S.reports.filter(r => r.kid_id === kidId).map(r => ({t:r.created_at, html:`<div class="item"><div class="em">${repEmoji(r)}</div><div class="body"><div class="title">${esc(r.title)}</div><div class="sub">${fmtDate(r.created_at)}${r.note?' · "'+esc(r.note)+'"':''}${r.admin_note?' · '+esc(r.admin_note):''}</div></div><div class="side"><span class="credit">${r.credits>0?'+':''}${r.credits}</span>${statusChip(r.status)}</div></div>`})),
    ...S.redemptions.filter(r => r.kid_id === kidId).map(r => ({t:r.created_at, html:`<div class="item"><div class="em">${esc(r.emoji||'🎁')}</div><div class="body"><div class="title">🛍️ ${esc(r.title)}</div><div class="sub">${fmtDate(r.created_at)}${r.admin_note?' · '+esc(r.admin_note):''}</div></div><div class="side"><span class="credit">-${r.cost}</span>${statusChip(r.status)}</div></div>`})),
  ].sort((a,b) => b.t.localeCompare(a.t)).slice(0, limit);
  return items.length ? `<div class="list">${items.map(i => i.html).join('')}</div>` : empty('📭', 'אין עדיין פעילות');
}
function monthsTable(kidId) {
  return `<div class="card">${prevMonths(6).map(mk => `<div class="month-row"><span>${monthName(mk)}</span><span><span class="credit">+${monthEarned(kidId, mk)}</span> <span class="muted">· נוצלו ${monthSpent(kidId, mk)}</span></span></div>`).join('')}</div>`;
}
function kidHistory() {
  return `<h2>ההיסטוריה שלי</h2><div class="section-t">📜 התעודות שלי</div><div class="card">${certButtons(S.me.id)}</div><div class="section-t">סיכום חודשי</div>${monthsTable(S.me.id)}<div class="section-t">כל הפעילות</div>${activityList(S.me.id)}`;
}

const KID_VIEWS = { home:kidHome, chores:kidChores, store:kidStore, history:kidHistory };

/* =====================================================================
   מסכי מנהל
   ===================================================================== */
function adminOverview() {
  const ks = kids(), ws = weekStart(), st = storeInfo();
  const pend = pendingReports().length + pendingRedemptions().length;
  const noPick = ks.filter(k => !curSel(k.id)).length;
  return `<div class="grid stats">
      <div class="stat ${pend?'alert':''}" data-act="tab" data-tab="approvals" style="cursor:pointer"><b>${pend}</b><span>ממתינים לאישור</span></div>
      <div class="stat ${noPick?'alert':''}"><b>${ks.length - noPick}/${ks.length}</b><span>בחרו מטלה השבוע</span></div>
      <div class="stat"><b>${ks.reduce((a,k) => a + monthEarned(k.id), 0)}</b><span>קרדיטים החודש</span></div>
    </div>
    <div class="banner ${st.open?'open':'closed'}" style="margin-top:12px"><span class="ic">${st.open?'🛍️':'⏰'}</span><div>${esc(st.text)}</div></div>
    <div class="section-t"><span>הילדים · שבוע ${fmtWeek(ws)}</span></div>
    ${ks.length ? `<div class="grid two">${ks.map(k => {
      const sel = curSel(k.id), c = sel && chore(sel.chore_id), reps = sel ? selReps(sel) : [];
      const ok = reps.filter(r => r.status==='approved').length, wait = reps.filter(r => r.status==='pending').length;
      const kp = S.reports.filter(r => r.kid_id===k.id && r.status==='pending').length + S.redemptions.filter(r => r.kid_id===k.id && r.status==='pending').length;
      return `<div class="card kidcard"><div class="head"><span class="avatar lg" style="--c:${k.color}">${esc(k.avatar)}</span><div style="flex:1"><h3>${esc(k.display_name)}</h3>${kp?`<span class="chip warn">${kp} ממתינים</span>`:'<span class="muted small">הכל מאושר</span>'}</div></div>
        <div class="nums"><div><b>⭐ ${balanceOf(k.id)}</b>יתרה</div><div><b>${monthEarned(k.id)}</b>נצבר החודש</div><div><b>${monthSpent(k.id)}</b>נוצל החודש</div></div>
        ${c ? `<div class="kidweek">${esc(c.emoji)} <b>${esc(c.title)}</b> · בוצע ${ok}/${c.times_per_week}${wait?` · <span style="color:var(--warn)">${wait} ממתינים</span>`:''}</div>` : `<div class="kidweek none">⚠️ עוד לא נבחרה מטלה השבוע</div>`}
        <div class="row" style="margin-top:12px;flex-wrap:wrap"><button class="btn sm ghost" data-act="editSel" data-id="${k.id}" data-week="${ws}">${c ? '✏️ שינוי / ביטול מטלה' : '➕ שיבוץ מטלה'}</button><button class="btn sm ghost" data-act="bonus" data-id="${k.id}">± בונוס/קנס</button><button class="btn sm ghost" data-act="kidHist" data-id="${k.id}">היסטוריה</button>${(() => { const r = S.reminders.find(x => x.kid_id === k.id); return `<button class="btn sm ghost" data-act="reminders" data-id="${k.id}">${r && r.enabled ? '🔔 ' + esc(remRows(r).map(x => x.time).join(', ')) : '🔕'}</button>`; })()}${streak(k.id) >= 2 ? `<span class="chip gold">🔥 ${streak(k.id)} ברצף</span>` : ''}</div></div>`; }).join('')}</div>` : `<div class="card">${empty('👧', 'עוד אין ילדים — מוסיפים בלשונית "ילדים"')}</div>`}
    ${pastWeeks()}`;
}

function pastWeeks() {
  const ks = kids(); if (!ks.length) return '';
  const weeks = [1,2,3,4].map(i => addDays(weekStart(), -7*i));
  return `<div class="section-t">שבועות קודמים</div><div class="card" style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.88rem">
    <tr><th style="text-align:right;padding:6px">שבוע</th>${ks.map(k => `<th style="padding:6px">${esc(k.avatar)} ${esc(k.display_name)}</th>`).join('')}</tr>
    ${weeks.map(w => `<tr style="border-top:1px solid var(--line)"><td style="padding:8px 6px;white-space:nowrap">${fmtWeek(w)}</td>${ks.map(k => { const s = curSel(k.id, w), c = s && chore(s.chore_id); const inner = !s ? '<span class="muted">—</span>' : `${esc(c?.emoji||'❔')} ${S.reports.filter(r => r.selection_id === s.id && r.status === 'approved').length}/${c?.times_per_week ?? '?'} ${weekDone(k.id, w) ? '✅' : '▫️'}${s.done_override != null ? '✋' : ''}`; return `<td style="text-align:center"><button class="cell-btn" data-act="editSel" data-id="${k.id}" data-week="${w}">${inner}</button></td>`; }).join('')}</tr>`).join('')}
  </table><p class="muted small" style="margin:8px 4px 0">לחיצה על משבצת — שינוי או ביטול הבחירה, או סימון ידני שהשבוע הושלם (✋ = סומן ידנית)</p></div>`;
}

function adminApprovals() {
  const reps = pendingReports(), reds = pendingRedemptions();
  const reviewed = [...S.reports.filter(r => r.status !== 'pending' && (r.kind === 'chore' || (r.kind === 'task' && r.reviewed_at))).map(r => ({...r, _t:'r'})), ...S.redemptions.filter(r => r.status !== 'pending').map(r => ({...r, _t:'d'}))]
    .sort((a,b) => (b.reviewed_at||b.created_at).localeCompare(a.reviewed_at||a.created_at)).slice(0, 15);
  const kidTag = id => { const k = prof(id); return k ? `<span class="avatar" style="--c:${k.color};width:34px;height:34px;font-size:18px">${esc(k.avatar)}</span>` : ''; };
  return `<div class="section-t" style="margin-top:4px"><span>דיווחי ביצוע (${reps.length})</span>${reps.length > 1 ? `<button class="btn sm ok" data-act="approveAll">אישור הכל</button>` : ''}</div>
    ${reps.length ? `<div class="list">${reps.map(r => {
      const isTask = r.kind === 'task', js = isTask ? taskJoins(r.task_id) : [], n = Math.max(js.length, 1);
      return `<div class="appr ${isTask ? 'task' : ''}"><div class="top">${kidTag(r.kid_id)}<div style="flex:1"><div style="font-weight:700">${esc(prof(r.kid_id)?.display_name)} · ${isTask ? '⚡ משימת בונוס: ' : esc(chore(r.chore_id)?.emoji||'') + ' '}${esc(r.title)}</div><div class="muted small">${fmtDate(r.created_at)}${r.week_start && !isTask ?' · שבוע '+fmtWeek(r.week_start):''}</div></div></div>
      ${isTask ? `<div class="note row-between"><span>👥 ${js.map(j => esc(prof(j.kid_id)?.display_name || '')).join(', ') || 'אין משתתפים'} · ${n > 1 ? `מתחלקים: ~${Math.floor(r.credits / n)} לכל אחד` : 'לבד'}</span><button class="btn sm ghost" data-act="editTask" data-id="${r.task_id}">✏️ תיקון משתתפים</button></div>` : ''}
      ${r.note ? `<div class="note">💬 ${esc(r.note)}</div>` : ''}
      ${r.photo_path ? `<img class="appr-photo" data-photo="${esc(r.photo_path)}" data-act="viewPhoto" alt="תמונה מהדיווח">` : ''}
      <div class="praise"><input class="input" id="pr-${r.id}" maxlength="140" placeholder="💬 חיזוק מילולי (לא חובה) — מגיע לילד עם האישור"><div class="praise-chips">${PRAISES.map(p => `<button type="button" class="chip-btn" data-act="praise" data-id="${r.id}" data-p="${esc(p)}">${p}</button>`).join('')}</div></div>
      ${(() => { const c = !isTask && chore(r.chore_id); if (!isMulti(c)) return ''; const fin = multiFinal(r); return `<div class="note">🔢 ביצוע ${execNo(r)} מתוך ${c.times_per_week}${fin ? ` · <b>אישור זה משלים את השבוע — ⭐ ${c.credits}</b>` : ` · הקרדיטים (⭐ ${c.credits}) יינתנו עם אישור הביצוע האחרון`}</div>`; })()}
      <div class="acts">${!isTask && !multiFinal(r) ? '' : `<span class="small muted">${isTask ? 'סה״כ קרדיטים:' : isMulti(chore(r.chore_id)) ? 'קרדיטים על השבוע:' : 'קרדיטים:'}</span><input class="mini" type="number" id="cr-${r.id}" value="${isTask ? r.credits : (chore(r.chore_id)?.credits ?? r.credits)}">`}<span style="flex:1"></span><button class="btn sm soft-bad" data-act="rejectRep" data-id="${r.id}">✕ דחייה</button><button class="btn sm ok" data-act="approveRep" data-id="${r.id}">✓ אישור</button></div></div>`; }).join('')}</div>` : `<div class="card">${empty('✅', 'אין דיווחים שמחכים לאישור')}</div>`}
    <div class="section-t">בקשות מהחנות (${reds.length})</div>
    ${reds.length ? `<div class="list">${reds.map(r => `<div class="appr"><div class="top">${kidTag(r.kid_id)}<div style="flex:1"><div style="font-weight:700">${esc(prof(r.kid_id)?.display_name)} · ${esc(r.emoji||'🎁')} ${esc(r.title)}</div><div class="muted small">${fmtDate(r.created_at)} · <span class="credit">⭐ ${r.cost}</span></div></div></div>
      <div class="acts"><span style="flex:1"></span><button class="btn sm soft-bad" data-act="rejectRed" data-id="${r.id}">✕ דחייה והחזרת קרדיטים</button><button class="btn sm ok" data-act="approveRed" data-id="${r.id}">🎁 נמסר</button></div></div>`).join('')}</div>` : `<div class="card">${empty('🛍️', 'אין בקשות פתוחות')}</div>`}
    <div class="section-t">טופלו לאחרונה</div>
    ${reviewed.length ? `<div class="list">${reviewed.map(r => `<div class="item">${kidTag(r.kid_id)}<div class="body"><div class="title">${r._t==='d'?'🛍️ ':''}${esc(r.title)}</div><div class="sub">${esc(prof(r.kid_id)?.display_name)} · ${fmtDate(r.reviewed_at||r.created_at)}${r.admin_note?' · '+esc(r.admin_note):''}</div></div><div class="side"><span class="credit">${r._t==='d'?'-'+r.cost:'+'+r.credits}</span>${statusChip(r.status)}${r.kind === 'task' ? '' : `<button class="btn sm ghost" data-act="${r._t==='d'?'reopenRed':'reopenRep'}" data-id="${r.id}">↺ ביטול החלטה</button>`}</div></div>`).join('')}</div>` : empty('🗂️', 'עוד לא טופלו בקשות')}`;
}

function adminChores() {
  const sugs = S.priceSugs || [];
  const tasks = S.tasks.filter(t => t.status === 'open' || (t.done_at && Date.now() - new Date(t.done_at) < 14 * 864e5)).slice(0, 20);
  return `${sugs.length ? `<div class="card" style="border:2px solid var(--gold);margin-bottom:18px"><b>💡 הצעות לייקר מטלות</b><div class="muted small" style="margin-bottom:6px">מטלות שאף אחד לא בחר 3 שבועות ומעלה. שום דבר לא משתנה בלי האישור שלך.</div>
      ${sugs.map(g => `<div class="sug"><span style="font-size:24px">${esc(g.emoji || '🧹')}</span><div style="flex:1"><b>${esc(g.title)}</b><div class="muted small">${g.last_picked ? `נבחרה לאחרונה בשבוע ${fmtWeek(g.last_picked)}` : 'עוד לא נבחרה אף פעם'} · <span class="credit">${g.credits} → ${g.suggested}</span></div></div>
        <button class="btn sm ok" data-act="sugOk" data-id="${g.chore_id}" data-v="${g.suggested}">ייקור</button><button class="btn sm ghost" data-act="sugLater" data-id="${g.chore_id}">לא עכשיו</button></div>`).join('')}</div>` : ''}
    <div class="row-between" style="margin-bottom:12px"><h2>⚡ משימות בונוס</h2><button class="btn sm" data-act="editTask">＋ משימה חדשה</button></div>
    ${tasks.length ? `<div class="list" style="margin-bottom:22px">${tasks.map(t => { const js = taskJoins(t.id), claim = taskClaim(t.id);
      const stt = t.status === 'done' ? '<span class="chip ok">הושלמה ✓</span>' : taskExpired(t) ? '<span class="chip bad">פג תוקף</span>' : claim ? '<span class="chip warn">⏳ דווחה</span>' : `<span class="chip">${js.length}/${t.max_people} משתתפים</span>`;
      return `<div class="item task ${t.status === 'done' ? 'disabled' : ''}"><div class="em">${esc(t.emoji || '⚡')}</div><div class="body"><div class="title">${esc(t.title)}</div>
        <div class="chips"><span class="chip gold">⭐ ${t.credits}</span>${stt}${t.deadline ? `<span class="chip gray">⏰ ${fmtDay(t.deadline)}</span>` : ''}${t.photo_required ? '<span class="chip gray">📷</span>' : ''}</div>
        ${js.length ? `<div class="ppl">${js.map(j => { const k = prof(j.kid_id); return k ? `<span class="avatar" style="--c:${k.color}">${esc(k.avatar)}</span>` : ''; }).join('')}</div>` : ''}</div>
        <div class="side">${t.status === 'open' ? `<button class="btn sm ghost" data-act="editTask" data-id="${t.id}">עריכה</button>` : ''}</div></div>`; }).join('')}</div>` : `<div class="card" style="margin-bottom:22px">${empty('⚡', 'משימה חד-פעמית מעבר למטלה השבועית — למשל שטיפת רכב. אפשר לאפשר לכמה ילדים לעשות ביחד ולהתחלק בקרדיטים.')}</div>`}
    <div class="row-between" style="margin-bottom:12px"><h2>רשימת מטלות</h2><button class="btn sm" data-act="editChore">＋ מטלה חדשה</button></div>
    ${S.chores.length ? `<div class="list">${S.chores.map(c => {
      const who = c.assigned_to && c.assigned_to.length ? c.assigned_to.map(id => prof(id)?.display_name).filter(Boolean).join(', ') : 'כל הילדים';
      const takers = S.selections.filter(s => s.chore_id === c.id && s.week_start === weekStart()).map(s => prof(s.kid_id)?.avatar).join(' ');
      return `<div class="item ${c.active?'':'disabled'}"><div class="em">${esc(c.emoji)}</div><div class="body"><div class="title">${esc(c.title)}</div>
        <div class="chips"><span class="chip gold">⭐ ${c.credits}${isMulti(c) ? ' לשבוע' : ''}</span><span class="chip gray">${c.times_per_week}× בשבוע</span>${c.exclusive?'<span class="chip gray">🔒 לילד אחד</span>':''}<span class="chip gray">👥 ${esc(who)}</span>${c.photo_required?'<span class="chip gray">📷 תמונה</span>':''}${!c.active?'<span class="chip bad">מושבתת</span>':''}${takers?`<span class="chip">השבוע: ${takers}</span>`:''}</div></div>
        <div class="side"><button class="btn sm ghost" data-act="editChore" data-id="${c.id}">עריכה</button></div></div>`; }).join('')}</div>` : `<div class="card">${empty('📋', 'עוד אין מטלות')}</div>`}`;
}

function adminStore() {
  const st = storeInfo();
  return `<div class="row-between" style="margin-bottom:12px"><h2>חנות הקרדיטים</h2><button class="btn sm" data-act="editReward">＋ פרס חדש</button></div>
    <div class="banner ${st.open?'open':'closed'}" style="margin-bottom:14px"><span class="ic">${st.open?'🛍️':'⏰'}</span><div>${esc(st.text)} <span class="small" style="font-weight:400">· משנים בלשונית ההגדרות</span></div></div>
    ${familyRewards().length ? `<div class="stack" style="margin-bottom:14px">${familyRewards().map(r => { const pool = poolOf(r); return familyCard(r) + (pool ? `<div class="row" style="margin-top:-6px;justify-content:flex-end">${pool >= r.cost ? `<button class="btn sm ok" data-act="familyDone" data-id="${r.id}">🎉 הפרס מומש — קופה חדשה</button>` : ''}<button class="btn sm soft-bad" data-act="familyRefund" data-id="${r.id}">↺ החזרת הקרדיטים לילדים</button></div>` : ''); }).join('')}</div>` : ''}
    ${S.rewards.length ? `<div class="list">${S.rewards.map(r => `<div class="item ${r.active?'':'disabled'}"><div class="em">${esc(r.emoji)}</div><div class="body"><div class="title">${esc(r.title)}</div>
      <div class="chips"><span class="chip gold">⭐ ${r.cost}</span>${r.shared ? `<span class="chip">🏡 משפחתי · ${poolOf(r)}/${r.cost}</span>` : ''}<span class="chip gray">${r.stock===null?'ללא הגבלה':'במלאי: '+r.stock}</span>${!r.active?'<span class="chip bad">מוסתר</span>':''}</div></div>
      <div class="side"><button class="btn sm ghost" data-act="editReward" data-id="${r.id}">עריכה</button></div></div>`).join('')}</div>` : `<div class="card">${empty('🎁', 'עוד אין פרסים')}</div>`}`;
}

function adminKids() {
  const all = kids(true);
  return `<div class="row-between" style="margin-bottom:12px"><h2>הילדים</h2><button class="btn sm" data-act="editKid">＋ הוספת ילד</button></div>
    ${all.length ? `<div class="list">${all.map(k => `<div class="item ${k.active?'':'disabled'}"><span class="avatar lg" style="--c:${k.color}">${esc(k.avatar)}</span><div class="body"><div class="title">${esc(k.display_name)}</div><div class="sub" dir="ltr" style="text-align:right">@${esc(k.username)}</div>${!k.active?'<span class="chip bad">מושבת</span>':''}</div>
      <div class="side"><button class="btn sm ghost" data-act="editKid" data-id="${k.id}">עריכה</button><button class="btn sm ghost" data-act="setPass" data-id="${k.id}">🔑 סיסמה</button></div></div>`).join('')}</div>` : `<div class="card">${empty('👧', 'מוסיפים כאן חשבון לכל ילד — עם שם משתמש וסיסמה משלו')}</div>`}`;
}

function adminSettings() {
  const s = S.settings;
  return `<h2 style="margin-bottom:14px">הגדרות</h2>
    <form class="card" id="setF">
      <div class="field"><label>שם המשפחה / האפליקציה</label><input class="input" name="family_name" value="${esc(s.family_name||'')}"></div>
      <div class="field"><label>מתי החנות פתוחה?</label>
        <div class="seg" id="modeSeg">${[['auto','אוטומטי'],['open','פתוחה'],['closed','סגורה']].map(([v,l]) => `<button type="button" data-v="${v}" class="${s.store_mode===v?'on':''}">${l}</button>`).join('')}</div>
        <input type="hidden" name="store_mode" value="${s.store_mode}">
        <span class="hint">אוטומטי = נפתחת בימים האחרונים של כל חודש. "פתוחה" / "סגורה" עוקפים את זה.</span></div>
      <div class="field"><label>כמה ימים בסוף החודש החנות פתוחה (במצב אוטומטי)</label><input class="input" type="number" min="1" max="15" name="store_days" value="${s.store_days}" style="width:110px"><span class="hint">התעודה החודשית נשלחת לילדים בערב שלפני פתיחת החנות</span></div>
      <div class="field"><label>🔥 בונוס רצף</label><div class="row" style="flex-wrap:wrap">כל <input class="input" type="number" min="2" max="12" name="streak_weeks" value="${s.streak_weeks ?? 4}" style="width:80px"> שבועות רצופים של מטלה שהושלמה = <input class="input" type="number" min="0" max="500" name="streak_bonus" value="${s.streak_bonus ?? 10}" style="width:90px"> קרדיטים</div><span class="hint">0 קרדיטים = בלי בונוס רצף. הבונוס נוסף אוטומטית ברגע שמאשרים את הביצוע שסוגר את הרצף.</span></div>
      <button class="btn" type="submit">שמירה</button>
    </form>
    <div class="section-t">🔐 כניסה עם Google</div>
    <div class="card">${googleAdmins().length
      ? googleAdmins().map(g => `<div class="row-between" style="padding:6px 0"><span class="status-line on" style="margin:0;flex:1">✓ <span dir="ltr">${esc(g.username.slice(7))}</span></span>${g.id === S.me.id ? '<span class="muted small" style="margin-inline-start:8px">(מחובר עכשיו)</span>' : `<button class="btn sm soft-bad" style="margin-inline-start:8px" data-act="removeGoogle" data-id="${g.id}">הסרה</button>`}</div>`).join('') + '<p class="muted small" style="margin-top:8px">חשבונות Google שיכולים להיכנס כהורה. שם המשתמש והסיסמה ממשיכים לעבוד.</p>'
      : '<p class="muted small">במסך הכניסה לוחצים <b>כניסה עם Google</b>. בפעם הראשונה בלבד מתבקשים להזין את שם המשתמש והסיסמה של ההורה — ומאז נכנסים בלחיצה.</p>'}</div>
    <div class="section-t">🔔 התראות אליי</div>
    <div class="card">${pushBlock()}<p class="muted small">תקבל/י התראה על כל דיווח חדש ועל כל בקשה מהחנות. הילדים מקבלים התראה כשדיווח מאושר, על בונוס, כשהחנות נפתחת, ותזכורת לפי השעה שנקבעה (רק אם המטלה עוד לא בוצעה).</p></div>
    <p class="muted small" style="text-align:center;margin-top:18px">גרסה 7.2 · 13.12 (תזכורות בימים ושעות לבחירה)</p>
    <div class="section-t">איך זה עובד</div>
    <div class="card small muted" style="line-height:1.7">• כל ילד בוחר מטלה אחת לשבוע (ראשון–שבת) מתוך המטלות שמשויכות אליו.<br>• כל דיווח ביצוע מגיע אליך לאישור; רק אחרי אישור הקרדיטים נכנסים ליתרה.<br>• קרדיטים נצברים לאורך החודש, ובסוף החודש החנות נפתחת להמרה. יתרה שלא נוצלה ממשיכה לחודש הבא.<br>• קנייה בחנות מורידה קרדיטים מיד; אם דוחים — הקרדיטים חוזרים.<br>• פרס משפחתי: כל הילדים תורמים לקופה משותפת (בכל זמן). כשהקופה מלאה — מקבלים התראה.<br>• משימות בונוס: חד-פעמיות; במשימה משותפת הקרדיטים מתחלקים שווה בשווה.<br>• תמונות מדיווחים נמחקות אוטומטית אחרי אישור או דחייה.<br>• במוצאי שבת (20:00) מגיע אליך סיכום שבועי בהתראה.</div>`;
}

const ADMIN_VIEWS = { overview:adminOverview, approvals:adminApprovals, chores:adminChores, store:adminStore, kids:adminKids, settings:adminSettings };

/* =====================================================================
   פעולות
   ===================================================================== */
const ACT = {
  reloadPage() { location.reload(); },
  logoutNow() { logout(); },
  async removeGoogle(d) {
    const g = prof(d.id); if (!g) return;
    if (!(await confirmBox('הסרת חשבון Google', `להסיר את <span dir="ltr">${esc(g.username.slice(7))}</span>? הוא לא יוכל עוד להיכנס כהורה.`, 'הסרה', 'danger'))) return;
    await run(async () => must(await sb.from('ch_profiles').delete().eq('id', g.id)), 'החשבון הוסר');
  },
  bg: (d, el, e) => { if (e.target === el) closeModal(); },
  closeModal,
  refresh: () => refresh().then(() => toast('עודכן')),
  tab: d => { closeModal(); S.tab = d.tab; render(); window.scrollTo(0,0); },

  /* ----- התראות ותזכורות ----- */
  async pushOn(d, el) {
    el.disabled = true;
    try { await enablePush(); toast('ההתראות הופעלו 🔔', 'ok'); }
    catch (e) { toast(errMsg(e), 'bad'); await checkPush(); }
    rerenderOpen();
  },
  async pushOff() { await disablePush(); toast('ההתראות כובו במכשיר הזה'); rerenderOpen(); },
  async testPush() {
    const r = await sb.rpc('ch_test_push');
    if (r.error) return toast(errMsg(r.error), 'bad');
    toast('נשלחה התראת בדיקה — אמורה להגיע תוך כמה שניות', 'ok');
  },
  reminders(d) {
    const k = prof(d.id), mine = k.id === S.me.id;
    const r = S.reminders.find(x => x.kid_id === k.id) || { enabled:true, time:'17:00', days:[0,1,2,3,4,5] };
    const draft = (S.remDraft && S.remDraft.kid === k.id) ? S.remDraft : null;
    S.remDraft = null;                       // a draft only survives the add/delete-row redraw
    const rows = draft ? draft.rows : remRows(r);
    const enabled = draft ? draft.enabled : r.enabled;
    const rowHtml = (x, i) => `
      <div class="rem-row" data-i="${i}">
        <div class="days-pick">${DAY_LETTERS.map((l, di) => `<label><input type="checkbox" name="day" value="${di}" ${x.days.includes(di) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
        <div class="row" style="margin-top:8px;gap:8px"><span class="muted small">בשעה</span><input class="input" type="time" name="time" value="${esc(x.time)}" style="width:130px" required>
          ${rows.length > 1 ? `<button type="button" class="btn sm soft-bad rem-del" aria-label="מחיקת השורה">🗑</button>` : ''}</div>
      </div>`;
    const m = openModal(mine ? '🔔 תזכורות' : `🔔 תזכורות של ${k.display_name}`, `
      ${mine ? pushBlock() : `<p class="muted small" style="margin-bottom:12px">כדי שהתזכורת תגיע, ${esc(k.display_name)} צריך/ה להפעיל התראות בטלפון שלו/ה (בדף הבית → תזכורות).</p>`}
      <form id="remF">
        <label class="check"><input type="checkbox" name="enabled" ${enabled ? 'checked' : ''}> לשלוח תזכורות</label>
        <p class="muted small" style="margin:8px 0">בוחרים ימים ושעה. אפשר להוסיף עוד שורה לשעה אחרת בימים אחרים (או כמה תזכורות באותו יום).</p>
        <div id="remRows">${rows.map(rowHtml).join('')}</div>
        <button type="button" class="btn sm ghost" id="remAdd" style="margin:4px 0 12px">➕ עוד שעה</button>
        <p class="muted small">התזכורת נשלחת רק אם המטלה של השבוע עוד לא בוצעה (או שעוד לא נבחרה מטלה). היא יכולה להגיע עד רבע שעה אחרי השעה שנקבעה.</p>
        <div class="row-end"><button class="btn" type="submit">שמירה</button></div>
      </form>`);
    S.reopen = () => ACT.reminders(d);
    const f = m.querySelector('#remF');
    const read = () => [...f.querySelectorAll('.rem-row')].map(rw => ({
      time: rw.querySelector('[name=time]').value.slice(0,5) || '17:00',
      days: [...rw.querySelectorAll('[name=day]:checked')].map(x => +x.value),
    }));
    const redraw = nr => { S.remDraft = { kid: k.id, rows: nr, enabled: f.enabled.checked }; closeModal(); ACT.reminders(d); };
    m.querySelector('#remAdd').onclick = () => { const cur = read(); redraw(cur.concat([{ time: '18:00', days: [] }])); };
    m.querySelectorAll('.rem-del').forEach(btn => btn.onclick = () => { const i = +btn.closest('.rem-row').dataset.i; redraw(read().filter((_, j) => j !== i)); });
    f.onsubmit = async ev => {
      ev.preventDefault();
      const rws = read();
      if (f.enabled.checked && rws.some(x => !x.days.length)) return toast('בכל שורה צריך לבחור לפחות יום אחד', 'bad');
      const slots = []; const seen = new Set();
      rws.forEach(x => x.days.forEach(dd => { const key = dd + '|' + x.time; if (!seen.has(key)) { seen.add(key); slots.push({ d: dd, t: x.time }); } }));
      const first = rws[0] || { time: '17:00', days: [] };
      const allDays = [...new Set(slots.map(x => x.d))].sort();
      const ok = await run(async () => must(await sb.from('ch_reminders').upsert({ kid_id: k.id, enabled: f.enabled.checked, time: first.time, days: allDays.length ? allDays : first.days, slots, last_sent_on: null, last_slot: null, updated_at: new Date().toISOString() })), 'התזכורות נשמרו');
      if (ok) closeModal();
    };
  },
  async setGoal(d) {
    await run(async () => must(await sb.rpc('ch_set_goal', { p_reward: d.id || null })), d.id ? '🎯 היעד נקבע!' : 'היעד הוסר');
  },

  /* ----- מנהל: שינוי / ביטול בחירה שבועית ----- */
  editSel(d) {
    const k = prof(d.id), ws = d.week || weekStart(), sel = curSel(k.id, ws), cur = sel && chore(sel.chore_id);
    const reps = sel ? S.reports.filter(r => r.selection_id === sel.id) : [];
    const appr = reps.filter(r => r.status === 'approved').length, pend = reps.filter(r => r.status === 'pending').length;
    const list = choresFor(k.id);
    const taken = c => c.exclusive && S.selections.some(s => s.chore_id === c.id && s.week_start === ws && s.kid_id !== k.id);
    const m = openModal(`${k.avatar} ${k.display_name} · שבוע ${fmtWeek(ws)}`, `
      ${cur ? `<div class="card" style="margin-bottom:12px"><div class="row"><span style="font-size:28px">${esc(cur.emoji)}</span><div><b>${esc(cur.title)}</b><div class="muted small">${appr} מתוך ${cur.times_per_week} אושרו${pend ? ` · ${pend} ממתינים` : ''}</div></div></div></div>
      ${'done_override' in sel ? `<div class="section-t" style="margin-top:0">סטטוס השבוע (לרצף ולתעודה)</div>
      <div class="seg" id="ovSeg" style="margin-bottom:6px">${[['auto', `אוטומטי (${weekDoneAuto(sel) ? 'הושלם' : 'לא הושלם'})`], ['true', '✓ הושלם'], ['false', '✕ לא הושלם']].map(([v, l]) => `<button type="button" data-v="${v}" class="${String(sel.done_override ?? 'auto') === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      <p class="muted small" style="margin-bottom:14px">לתיקון מקרים כמו דיווח כפול שנדחה. משנה רק את הרצף והתעודה — לא את הקרדיטים.</p>` : ''}` : `<p class="muted" style="margin-bottom:12px">עוד לא נבחרה מטלה לשבוע הזה.</p>`}
      <div class="section-t" style="margin-top:0">${cur ? 'החלפה למטלה אחרת' : 'בחירת מטלה'}</div>
      ${cur && appr ? `<p class="muted small" style="margin-bottom:8px">דיווחים שכבר אושרו נשארים עם הקרדיטים שלהם.</p>` : ''}
      <div class="list">${list.map(c => `<button class="item ${c.id === cur?.id ? 'mine' : ''} ${taken(c) ? 'disabled' : ''}" style="cursor:pointer;text-align:right;width:100%" data-cid="${c.id}" ${c.id === cur?.id || taken(c) ? 'disabled' : ''}><div class="em">${esc(c.emoji)}</div><div class="body"><div class="title">${esc(c.title)}</div>${taken(c) ? '<div class="sub">תפוסה השבוע ע״י ילד אחר</div>' : ''}</div><span class="credit">⭐ ${c.credits}${c.times_per_week > 1 ? '×' + c.times_per_week : ''}</span></button>`).join('')}</div>
      ${sel ? `<div class="row-end"><button class="btn soft-bad block" id="cancelSel">🗑️ ביטול הבחירה לשבוע הזה</button></div>` : ''}`);
    m.querySelectorAll('#ovSeg [data-v]').forEach(b => b.onclick = async () => {
      const v = b.dataset.v === 'auto' ? null : b.dataset.v === 'true';
      const ok = await run(async () => must(await sb.from('ch_selections').update({ done_override: v }).eq('id', sel.id)), v === null ? 'חזר לחישוב אוטומטי' : v ? 'השבוע סומן כהושלם ✓' : 'השבוע סומן כלא הושלם');
      if (ok) ACT.editSel(d);
    });
    m.querySelectorAll('[data-cid]').forEach(b => b.onclick = async () => {
      const ok = await run(async () => must(sel
        ? await sb.from('ch_selections').update({ chore_id: b.dataset.cid }).eq('id', sel.id)
        : await sb.from('ch_selections').insert({ kid_id: k.id, chore_id: b.dataset.cid, week_start: ws })), sel ? 'המטלה הוחלפה' : 'המטלה שובצה');
      if (ok) closeModal();
    });
    const cb = m.querySelector('#cancelSel');
    if (cb) cb.onclick = async () => {
      const msg = `לבטל את הבחירה של ${esc(k.display_name)} לשבוע ${fmtWeek(ws)}?${pend ? `<br>${pend} דיווחים שממתינים לאישור יימחקו.` : ''}${appr ? `<br>${appr} דיווחים שאושרו נשארים, עם הקרדיטים.` : ''}${ws === weekStart() ? '<br>הילד/ה יוכל/תוכל לבחור מטלה חדשה.' : ''}`;
      if (!(await confirmBox('ביטול בחירה', msg, 'ביטול הבחירה', 'danger'))) return;
      await run(async () => {
        must(await sb.from('ch_reports').delete().eq('selection_id', sel.id).eq('status', 'pending'));
        must(await sb.from('ch_selections').delete().eq('id', sel.id));
      }, 'הבחירה בוטלה');
    };
  },

  account() {
    const me = S.me;
    const m = openModal('החשבון שלי', `<div class="row" style="margin-bottom:16px"><span class="avatar lg" style="--c:${me.color}">${esc(me.avatar)}</span><div><h3>${esc(me.display_name)}</h3><div class="muted small" dir="ltr" style="text-align:right">@${esc(me.username)}</div></div></div>
      <form id="pwF"><div class="field"><label>שינוי סיסמה</label><input class="input" name="p" type="password" minlength="6" dir="ltr" placeholder="סיסמה חדשה" required></div><button class="btn ghost block" type="submit">עדכון סיסמה</button></form>
      <div class="row-end"><button class="btn danger block" id="lo">יציאה מהחשבון</button></div><p class="muted small" style="text-align:center;margin-top:10px">גרסה 7.2 · 13.12</p>`);
    m.querySelector('#lo').onclick = logout;
    m.querySelector('#pwF').onsubmit = async ev => { ev.preventDefault(); const { error } = await sb.auth.updateUser({ password: ev.target.p.value }); if (error) return toast(errMsg(error), 'bad'); closeModal(); toast('הסיסמה עודכנה', 'ok'); };
  },

  /* ----- ילד ----- */
  async pick(d) {
    const sel = curSel(S.me.id), c = chore(d.id);
    if (sel && !(await confirmBox('החלפת מטלה', `להחליף את המטלה השבועית ל"${esc(c.title)}"?`, 'החלפה'))) return;
    await run(async () => {
      if (sel) must(await sb.from('ch_selections').update({ chore_id: d.id }).eq('id', sel.id));
      else must(await sb.from('ch_selections').insert({ chore_id: d.id, kid_id: S.me.id, week_start: weekStart() }));
    }, `${c.emoji} המטלה נבחרה! בהצלחה 💪`);
    S.tab = 'home'; render();
  },
  report() {
    const sel = curSel(S.me.id), c = sel && chore(sel.chore_id); if (!c) return;
    const k = selReps(sel).length + 1, multi = isMulti(c);
    const m = openModal(multi ? `סימון ביצוע ${k} מתוך ${c.times_per_week}` : 'דיווח ביצוע', `<div class="row" style="margin-bottom:14px"><div class="big-emoji">${esc(c.emoji)}</div><div><h3>${esc(c.title)}</h3>${multi
        ? `<span class="muted small">${k === c.times_per_week ? `זה הביצוע האחרון! אחרי אישור כל הביצועים נכנסים <b class="credit">⭐ ${c.credits}</b>` : `עוד ${c.times_per_week - k} ${c.times_per_week - k === 1 ? 'ביצוע' : 'ביצועים'} אחרי זה · ⭐ ${c.credits} בהשלמת כולם`}</span>`
        : `<span class="credit">⭐ ${c.credits}</span> <span class="muted small">אחרי אישור</span>`}</div></div>
      <form id="repF"><div class="field"><label>רוצה לספר מה עשית? (לא חובה)</label><textarea class="input" name="note" maxlength="300" lang="he" dir="auto" autocapitalize="sentences" spellcheck="true" placeholder="למשל: פיניתי את המדיח וסידרתי גם את הסירים"></textarea></div>${photoField(c.photo_required)}<button class="btn big" type="submit">📨 שליחה לאישור</button></form>`);
    wirePhoto(m);
    m.querySelector('#repF').onsubmit = ev => { ev.preventDefault(); submitReport(m, {}, c.photo_required, multi ? (k === c.times_per_week ? `סימנת את כל ${c.times_per_week} הביצועים! 🎉` : `ביצוע ${k} מתוך ${c.times_per_week} סומן 💪`) : 'נשלח לאישור! 🙌'); };
  },
  reportTask(d) {
    const t = S.tasks.find(x => x.id === d.id); if (!t) return;
    const js = taskJoins(t.id);
    const m = openModal('דיווח על משימת בונוס', `<div class="row" style="margin-bottom:14px"><div class="big-emoji">${esc(t.emoji || '⚡')}</div><div><h3>${esc(t.title)}</h3><span class="credit">⭐ ${t.credits}</span> <span class="muted small">${js.length > 1 ? `מתחלקים ${js.length}: ${js.map(j => esc(prof(j.kid_id)?.display_name || '')).join(', ')}` : 'אחרי אישור'}</span></div></div>
      <form id="repF"><div class="field"><label>מה עשיתם? (לא חובה)</label><textarea class="input" name="note" maxlength="300" lang="he" dir="auto" autocapitalize="sentences" spellcheck="true"></textarea></div>${photoField(t.photo_required)}<button class="btn big" type="submit">📨 שליחה לאישור</button></form>`);
    wirePhoto(m);
    m.querySelector('#repF').onsubmit = ev => { ev.preventDefault(); submitReport(m, { kind: 'task', task_id: t.id }, t.photo_required, js.length > 1 ? 'נשלח לאישור בשם כולם! 🙌' : 'נשלח לאישור! 🙌'); };
  },
  async joinTask(d) {
    const t = S.tasks.find(x => x.id === d.id);
    await run(async () => must(await sb.from('ch_task_joins').insert({ task_id: d.id, kid_id: S.me.id })), t && t.max_people > 1 ? 'הצטרפת! 🤝' : 'המשימה שלך! 💪');
  },
  async leaveTask(d) {
    if (!(await confirmBox('עזיבת משימה', 'לצאת מהמשימה? המקום יתפנה לאחרים.', 'יציאה', 'danger'))) return;
    await run(async () => must(await sb.from('ch_task_joins').delete().eq('task_id', d.id).eq('kid_id', S.me.id)), 'יצאת מהמשימה');
  },
  contribute(d) {
    const r = S.rewards.find(x => x.id === d.id), left = r.cost - poolOf(r), bal = balanceOf(S.me.id), max = Math.min(left, bal);
    if (max <= 0) return toast(bal <= 0 ? 'אין לך כרגע קרדיטים לתרום' : 'הקופה כבר מלאה! 🎉', 'bad');
    const quick = [5, 10, 20, 50].filter(v => v < max);
    const m = openModal('🤝 תרומה לקופה המשפחתית', `${familyCard(r, true)}
      <form id="ctF" style="margin-top:14px"><div class="field"><label>כמה קרדיטים לתרום? <span class="muted small">(יש לך ${bal}, חסרים לקופה ${left})</span></label>
      <input class="input" type="number" name="v" min="1" max="${max}" value="${Math.min(10, max)}" required style="width:120px">
      <div class="praise-chips">${quick.map(v => `<button type="button" class="chip-btn" data-v="${v}">${v}</button>`).join('')}<button type="button" class="chip-btn" data-v="${max}">${max === left ? `כל מה שחסר (${max})` : `הכל (${max})`}</button></div></div>
      <p class="muted small">הקרדיטים יורדים מהיתרה שלך ונכנסים לקופה המשותפת.</p><button class="btn big" type="submit">🤝 תרומה</button></form>`);
    m.querySelectorAll('[data-v]').forEach(b => b.onclick = () => m.querySelector('[name=v]').value = b.dataset.v);
    m.querySelector('#ctF').onsubmit = async ev => {
      ev.preventDefault(); const v = Math.min(max, Math.max(1, parseInt(ev.target.v.value, 10) || 0));
      const ok = await run(async () => must(await sb.from('ch_contributions').insert({ reward_id: r.id, kid_id: S.me.id, amount: v })), `תרמת ${v} קרדיטים לקופה! 💜`);
      if (ok) { closeModal(); if (v >= left) confetti(); }
    };
  },
  cert(d) {
    const k = prof(d.id); if (!k) return;
    openModal('📜 תעודה חודשית', certHtml(k.id, d.month || monthKey()) + `<div class="row-end"><button class="btn block" data-act="closeModal">${k.id === S.me.id ? 'יאללה! 🎉' : 'סגירה'}</button></div>`);
    if (k.id === S.me.id) confetti();
  },
  viewPhoto(d, el) { if (el.src) openModal('📷 תמונה מהדיווח', `<img src="${el.src}" style="width:100%;border-radius:14px" alt="">`); },
  praise(d) { const i = document.getElementById('pr-' + d.id); if (i) i.value = d.p; },
  async sugOk(d) {
    const c = chore(d.id);
    if (!(await confirmBox('ייקור מטלה', `${esc(c.emoji)} ${esc(c.title)}: ${c.credits} → <b>${d.v}</b> קרדיטים${isMulti(c) ? ' לשבוע' : ''}?`, 'ייקור', 'ok'))) return;
    await run(async () => must(await sb.from('ch_chores').update({ credits: +d.v, price_review_after: addDays(ilDate(), 21) }).eq('id', d.id)), 'המחיר עודכן ⭐');
  },
  async sugLater(d) { await run(async () => must(await sb.from('ch_chores').update({ price_review_after: addDays(ilDate(), 21) }).eq('id', d.id)), 'נזכיר שוב בעוד 3 שבועות'); },
  editTask(d) {
    const t = d.id ? S.tasks.find(x => x.id === d.id) : { title:'', description:'', emoji:'⚡', credits:20, max_people:1, deadline:null, photo_required:false, status:'open' };
    const js = d.id ? taskJoins(t.id) : [];
    const m = openModal(d.id ? 'עריכת משימת בונוס' : 'משימת בונוס חדשה', `<form id="tF">
      <div class="field"><label>מה צריך לעשות?</label><input class="input" name="title" value="${esc(t.title)}" required maxlength="60" placeholder="למשל: שטיפת הרכב"></div>
      <div class="field"><label>אייקון</label>${emojiPicker('emoji', t.emoji || '⚡', ['⚡','🚗','🧺','🪟','🌳','🛒','🧹','🍳','📦','🐶','🎄','🧽'])}</div>
      <div class="field"><label>פירוט (לא חובה)</label><input class="input" name="description" value="${esc(t.description || '')}" maxlength="140"></div>
      <div class="grid two"><div class="field"><label>קרדיטים (סה״כ)</label><input class="input" type="number" min="1" name="credits" value="${t.credits}" required></div>
      <div class="field"><label>כמה ילדים יכולים להשתתף?</label><input class="input" type="number" min="1" max="10" name="max_people" value="${t.max_people}" required><span class="hint">יותר מ-1 = משימה משותפת, הקרדיטים מתחלקים</span></div></div>
      <div class="field"><label>עד מתי? (לא חובה)</label><input class="input" type="date" name="deadline" value="${t.deadline || ''}" style="width:180px"></div>
      <label class="check"><input type="checkbox" name="photo_required" ${t.photo_required ? 'checked' : ''}> חובה לצרף תמונה בדיווח</label>
      ${d.id ? `<div class="field" style="margin-top:8px"><label>👥 משתתפים</label><span class="hint">תיקון ידני — אפשר להוסיף או להסיר ילדים גם אחרי שדווח. הקרדיטים יתחלקו לפי הרשימה הזו באישור.</span>
        ${kids().map(k => `<label class="check"><input type="checkbox" name="ppl" value="${k.id}" ${js.some(j => j.kid_id === k.id) ? 'checked' : ''}> ${esc(k.avatar)} ${esc(k.display_name)}</label>`).join('')}</div>` : ''}
      <div class="row-end">${d.id ? `<button type="button" class="btn soft-bad" id="closeT">סגירת המשימה</button>` : ''}<button class="btn" type="submit">${d.id ? 'שמירה' : 'פרסום לילדים 📣'}</button></div></form>`);
    wirePickers(m);
    m.querySelector('#tF').onsubmit = async ev => {
      ev.preventDefault(); const f = ev.target;
      const row = { title: f.title.value.trim(), emoji: f.emoji.value.trim() || '⚡', description: f.description.value.trim() || null, credits: +f.credits.value, max_people: +f.max_people.value, deadline: f.deadline.value || null, photo_required: f.photo_required.checked };
      const want = d.id ? [...f.querySelectorAll('[name=ppl]:checked')].map(x => x.value) : null;
      if (want && taskClaim(t.id) && !want.length) return toast('יש דיווח שממתין — צריך להשאיר לפחות משתתף אחד', 'bad');
      if (want && want.length > row.max_people) row.max_people = want.length;
      const ok = await run(async () => {
        must(d.id ? await sb.from('ch_tasks').update(row).eq('id', d.id) : await sb.from('ch_tasks').insert(row));
        if (want) {
          const have = js.map(j => j.kid_id);
          for (const id of have.filter(x => !want.includes(x))) must(await sb.from('ch_task_joins').delete().eq('task_id', t.id).eq('kid_id', id));
          for (const id of want.filter(x => !have.includes(x))) must(await sb.from('ch_task_joins').insert({ task_id: t.id, kid_id: id }));
        }
      }, d.id ? 'נשמר' : 'המשימה פורסמה — הילדים קיבלו התראה 📣');
      if (ok) closeModal();
    };
    const cl = m.querySelector('#closeT');
    if (cl) cl.onclick = async () => {
      if (taskClaim(t.id)) return toast('יש דיווח שממתין לאישור — קודם לאשר או לדחות אותו', 'bad');
      if (!(await confirmBox('סגירת משימה', 'לסגור את המשימה? היא תיעלם מהילדים.', 'סגירה', 'danger'))) return;
      await run(async () => must(await sb.from('ch_tasks').update({ status: 'closed' }).eq('id', t.id)), 'המשימה נסגרה');
    };
  },
  async familyDone(d) {
    const r = S.rewards.find(x => x.id === d.id);
    if (!(await confirmBox('מימוש פרס משפחתי', `${esc(r.emoji)} ${esc(r.title)} מומש? הקופה תתאפס ותתחיל מחדש${r.stock !== null ? ' (והמלאי יירד באחד)' : ''}.`, 'כן, מומש 🎉', 'ok'))) return;
    await run(async () => must(await sb.from('ch_rewards').update({ shared_round: r.shared_round + 1, stock: r.stock === null ? null : Math.max(0, r.stock - 1) }).eq('id', r.id)), 'מזל טוב! הקופה התחילה מחדש 🎉');
  },
  async familyRefund(d) {
    const r = S.rewards.find(x => x.id === d.id);
    if (!(await confirmBox('החזרת קרדיטים', `להחזיר לכל ילד את מה שתרם לקופה של "${esc(r.title)}" (${poolOf(r)} קרדיטים)?`, 'החזרה', 'danger'))) return;
    await run(async () => must(await sb.from('ch_contributions').delete().eq('reward_id', r.id).eq('round', r.shared_round)), 'הקרדיטים הוחזרו');
  },
  async buy(d) {
    const r = S.rewards.find(x => x.id === d.id);
    if (!(await confirmBox('קנייה בחנות', `${esc(r.emoji)} ${esc(r.title)}<br>יורדים ${r.cost} קרדיטים, והבקשה עוברת לאישור.`, 'כן, אני רוצה!'))) return;
    await run(async () => must(await sb.from('ch_redemptions').insert({ reward_id: r.id, kid_id: S.me.id })), 'הבקשה נשלחה! 🎁');
  },
  async cancelBuy(d) {
    if (!(await confirmBox('ביטול בקשה', 'לבטל את הבקשה? הקרדיטים יחזרו אליך.', 'ביטול הבקשה', 'danger'))) return;
    await run(async () => must(await sb.from('ch_redemptions').delete().eq('id', d.id).eq('status','pending')), 'בוטל');
  },

  /* ----- מנהל: אישורים ----- */
  async approveRep(d) { await run(() => approveOne(S.reports.find(r => r.id === d.id)), 'אושר ✓'); },
  async approveAll() {
    const reps = pendingReports();
    if (!(await confirmBox('אישור הכל', `לאשר ${reps.length} דיווחים?`, 'אישור הכל', 'ok'))) return;
    await run(async () => { for (const r of reps) await approveOne(r); }, 'כולם אושרו ✓');
  },
  rejectRep(d) {
    const r = S.reports.find(x => x.id === d.id);
    reasonModal('דחיית דיווח', 'למשל: הכלים עוד היו בכיור', async note => must(r && r.kind === 'task'
      ? await sb.rpc('ch_review_task', { p_report: d.id, p_approve: false, p_note: note, p_total: null })
      : await sb.from('ch_reports').update({ status:'rejected', admin_note: note, reviewed_at: new Date().toISOString() }).eq('id', d.id)), 'הדיווח נדחה');
  },
  async approveRed(d) { await run(async () => must(await sb.from('ch_redemptions').update({ status:'approved', reviewed_at: new Date().toISOString() }).eq('id', d.id)), 'סומן כנמסר 🎁'); },
  rejectRed(d) { reasonModal('דחיית בקשה', 'הקרדיטים יחזרו לילד', async note => must(await sb.from('ch_redemptions').update({ status:'rejected', admin_note: note, reviewed_at: new Date().toISOString() }).eq('id', d.id)), 'נדחה, הקרדיטים הוחזרו'); },
  async reopenRep(d) {
    if (!(await confirmBox('ביטול החלטה', 'להחזיר את הדיווח למצב "ממתין"? אם אושר — הקרדיטים יורדו עד לאישור מחדש.', 'החזרה לממתין'))) return;
    await run(async () => must(await sb.from('ch_reports').update({ status:'pending', admin_note:null, reviewed_at:null }).eq('id', d.id)), 'הוחזר לממתינים');
  },
  async reopenRed(d) {
    const r = S.redemptions.find(x => x.id === d.id);
    if (r.status === 'rejected' && balanceOf(r.kid_id) < r.cost) return toast('לילד אין כרגע מספיק קרדיטים כדי לפתוח מחדש', 'bad');
    if (!(await confirmBox('ביטול החלטה', 'להחזיר את הבקשה למצב "ממתין"?', 'החזרה לממתין'))) return;
    await run(async () => must(await sb.from('ch_redemptions').update({ status:'pending', admin_note:null, reviewed_at:null }).eq('id', d.id)), 'הוחזר לממתינים');
  },

  bonus(d) {
    const k = prof(d.id);
    const m = openModal(`בונוס / קנס ל${k.display_name}`, `<form id="bF"><div class="field"><label>כמות קרדיטים</label><input class="input" type="number" name="v" required placeholder="10 לבונוס, ‎-5 לקנס" dir="ltr"></div>
      <div class="field"><label>סיבה</label><input class="input" name="t" maxlength="80" placeholder="עזרה מיוחדת לסבתא"></div><button class="btn big" type="submit">הוספה</button></form>`);
    m.querySelector('#bF').onsubmit = async ev => {
      ev.preventDefault(); const v = parseInt(ev.target.v.value, 10); if (!v) return toast('צריך מספר שונה מאפס', 'bad');
      const ok = await run(async () => must(await sb.from('ch_reports').insert({ kid_id: k.id, kind:'bonus', title: ev.target.t.value.trim() || (v > 0 ? 'בונוס' : 'קנס'), credits: v, status:'approved', reviewed_at: new Date().toISOString() })), 'נוסף');
      if (ok) closeModal();
    };
  },
  kidHist(d) {
    const k = prof(d.id);
    openModal(`${k.avatar} ${k.display_name}`, `<div class="row" style="gap:16px;margin-bottom:6px"><span class="chip gold" style="font-size:.95rem">יתרה ⭐ ${balanceOf(k.id)}</span></div>${streakCard(k.id)}<div class="section-t">📜 תעודות</div>${certButtons(k.id)}<div class="section-t">סיכום חודשי</div>${monthsTable(k.id)}<div class="section-t">פעילות</div>${activityList(k.id, 60)}`);
  },
  /* ----- מנהל: מטלות ----- */
  editChore(d) {
    const c = d.id ? chore(d.id) : { title:'', description:'', emoji:'🧹', credits:10, times_per_week:1, exclusive:false, assigned_to:null, active:true };
    const ks = kids(true), asg = c.assigned_to || [];
    const m = openModal(d.id ? 'עריכת מטלה' : 'מטלה חדשה', `<form id="cF">
      <div class="field"><label>שם המטלה</label><input class="input" name="title" value="${esc(c.title)}" required maxlength="60"></div>
      <div class="field"><label>אייקון</label>${emojiPicker('emoji', c.emoji, CHORE_EMOJIS)}</div>
      <div class="field"><label>תיאור (לא חובה)</label><input class="input" name="description" value="${esc(c.description||'')}" maxlength="140"></div>
      <div class="grid two"><div class="field"><label>קרדיטים</label><span class="hint">במטלה עם כמה ביצועים — על השלמת כולם בשבוע</span><input class="input" type="number" min="0" name="credits" value="${c.credits}" required></div>
      <div class="field"><label>כמה פעמים בשבוע</label><input class="input" type="number" min="1" max="14" name="times_per_week" value="${c.times_per_week}" required></div></div>
      <label class="check"><input type="checkbox" name="exclusive" ${c.exclusive?'checked':''}> רק ילד אחד יכול לבחור אותה בכל שבוע</label>
      <label class="check"><input type="checkbox" name="photo_required" ${c.photo_required?'checked':''}> 📷 חובה לצרף תמונה לכל דיווח</label>
      <div class="field" style="margin-top:8px"><label>למי המטלה מתאימה?</label><span class="hint">אם לא מסמנים אף אחד — לכל הילדים</span>
        ${ks.map(k => `<label class="check"><input type="checkbox" name="kid" value="${k.id}" ${asg.includes(k.id)?'checked':''}> ${esc(k.avatar)} ${esc(k.display_name)}</label>`).join('') || '<span class="muted small">עוד אין ילדים</span>'}</div>
      <label class="check"><input type="checkbox" name="active" ${c.active?'checked':''}> פעילה (מוצגת לילדים)</label>
      <div class="row-end">${d.id ? `<button type="button" class="btn soft-bad" id="del">מחיקה</button>` : ''}<button class="btn" type="submit">שמירה</button></div></form>`);
    wirePickers(m);
    m.querySelector('#cF').onsubmit = async ev => {
      ev.preventDefault(); const f = ev.target;
      const sel = [...f.querySelectorAll('[name=kid]:checked')].map(x => x.value);
      const row = { title: f.title.value.trim(), emoji: f.emoji.value.trim() || '🧹', description: f.description.value.trim() || null, credits: +f.credits.value, times_per_week: +f.times_per_week.value, exclusive: f.exclusive.checked, assigned_to: sel.length ? sel : null, active: f.active.checked, ...('streak_weeks' in S.settings ? { photo_required: f.photo_required.checked } : {}) };
      const ok = await run(async () => must(d.id ? await sb.from('ch_chores').update(row).eq('id', d.id) : await sb.from('ch_chores').insert(row)), 'נשמר');
      if (ok) closeModal();
    };
    const del = m.querySelector('#del');
    if (del) del.onclick = async () => {
      if (!(await confirmBox('מחיקת מטלה', 'המחיקה תמחק גם את הבחירות שלה (הקרדיטים שאושרו נשמרים). כדי רק להסתיר — עדיף לבטל את "פעילה".', 'מחיקה', 'danger'))) return;
      await run(async () => must(await sb.from('ch_chores').delete().eq('id', d.id)), 'נמחק');
    };
  },

  /* ----- מנהל: חנות ----- */
  editReward(d) {
    const r = d.id ? S.rewards.find(x => x.id === d.id) : { title:'', description:'', emoji:'🎁', cost:20, stock:null, active:true };
    const m = openModal(d.id ? 'עריכת פרס' : 'פרס חדש', `<form id="rF">
      <div class="field"><label>שם הפרס</label><input class="input" name="title" value="${esc(r.title)}" required maxlength="60"></div>
      <div class="field"><label>אייקון</label>${emojiPicker('emoji', r.emoji, REWARD_EMOJIS)}</div>
      <div class="field"><label>תיאור (לא חובה)</label><input class="input" name="description" value="${esc(r.description||'')}" maxlength="140"></div>
      <div class="grid two"><div class="field"><label>מחיר בקרדיטים</label><input class="input" type="number" min="1" name="cost" value="${r.cost}" required></div>
      <div class="field"><label>מלאי</label><input class="input" type="number" min="0" name="stock" value="${r.stock ?? ''}" placeholder="ללא הגבלה"></div></div>
      <label class="check"><input type="checkbox" name="shared" ${r.shared?'checked':''}> 🏡 פרס משפחתי — כל הילדים חוסכים ביחד לקופה משותפת</label>
      <label class="check"><input type="checkbox" name="active" ${r.active?'checked':''}> מוצג בחנות</label>
      <div class="row-end">${d.id ? `<button type="button" class="btn soft-bad" id="del">מחיקה</button>` : ''}<button class="btn" type="submit">שמירה</button></div></form>`);
    wirePickers(m);
    m.querySelector('#rF').onsubmit = async ev => {
      ev.preventDefault(); const f = ev.target;
      const row = { title: f.title.value.trim(), emoji: f.emoji.value.trim() || '🎁', description: f.description.value.trim() || null, cost: +f.cost.value, stock: f.stock.value === '' ? null : +f.stock.value, active: f.active.checked, ...('streak_weeks' in S.settings ? { shared: f.shared.checked } : {}) };
      const ok = await run(async () => must(d.id ? await sb.from('ch_rewards').update(row).eq('id', d.id) : await sb.from('ch_rewards').insert(row)), 'נשמר');
      if (ok) closeModal();
    };
    const del = m.querySelector('#del');
    if (del) del.onclick = async () => {
      if (!(await confirmBox('מחיקת פרס', 'למחוק את הפרס? בקשות קודמות נשמרות בהיסטוריה.', 'מחיקה', 'danger'))) return;
      await run(async () => must(await sb.from('ch_rewards').delete().eq('id', d.id)), 'נמחק');
    };
  },

  /* ----- מנהל: ילדים ----- */
  editKid(d) {
    const isNew = !d.id;
    const k = isNew ? { display_name:'', username:'', avatar: AVATARS[kids(true).length % AVATARS.length], color: COLORS[(kids(true).length + 1) % COLORS.length], active:true } : prof(d.id);
    const m = openModal(isNew ? 'הוספת ילד' : `עריכה · ${k.display_name}`, `<form id="kF">
      <div class="field"><label>שם</label><input class="input" name="display_name" value="${esc(k.display_name)}" required maxlength="30"></div>
      ${isNew ? `<div class="field"><label>שם משתמש לכניסה</label><input class="input" name="username" dir="ltr" autocapitalize="none" required><span class="hint">באנגלית: אותיות, ספרות, נקודה או מקף (3–20)</span></div>
      <div class="field"><label>סיסמה</label><input class="input" name="password" dir="ltr" minlength="6" required><span class="hint">לפחות 6 תווים. אפשר לאפס בכל עת.</span></div>` : ''}
      <div class="field"><label>אווטאר</label>${emojiPicker('avatar', k.avatar, AVATARS)}</div>
      <div class="field"><label>צבע</label><input type="hidden" name="color" value="${k.color}"><div class="colors" data-for="color">${COLORS.map(c => `<button type="button" data-c="${c}" class="${c===k.color?'on':''}" style="background:${c}"></button>`).join('')}</div></div>
      ${!isNew ? `<label class="check"><input type="checkbox" name="active" ${k.active?'checked':''}> החשבון פעיל</label>` : ''}
      <div class="row-end"><button class="btn" type="submit">${isNew ? 'יצירת חשבון' : 'שמירה'}</button></div></form>`);
    wirePickers(m);
    m.querySelector('#kF').onsubmit = async ev => {
      ev.preventDefault(); const f = ev.target, btn = f.querySelector('[type=submit]'); btn.disabled = true;
      const base = { display_name: f.display_name.value.trim(), avatar: f.avatar.value.trim() || '🙂', color: f.color.value };
      let ok;
      if (isNew) {
        const u = f.username.value.trim().toLowerCase();
        if (!USER_RE.test(u)) { btn.disabled = false; return toast('שם המשתמש צריך להיות באנגלית, 3–20 תווים', 'bad'); }
        if (S.profiles.some(p => p.username === u)) { btn.disabled = false; return toast('שם המשתמש כבר תפוס', 'bad'); }
        ok = await run(async () => {
          const tmp = supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, { auth:{ persistSession:false, autoRefreshToken:false, detectSessionInUrl:false, storageKey:'matalot-tmp' } });
          const { data, error } = await tmp.auth.signUp({ email: toEmail(u), password: f.password.value });
          if (error) throw error;
          if (!data.user || (data.user.identities && data.user.identities.length === 0)) throw new Error('שם המשתמש כבר קיים במערכת');
          must(await sb.from('ch_profiles').insert({ id: data.user.id, username: u, role:'kid', ...base }));
          if (!data.session) toast('נוצר — אבל צריך לכבות Confirm email ב-Supabase כדי שהילד יוכל להיכנס', 'bad');
        }, `החשבון של ${base.display_name} נוצר 🎉`);
      } else {
        ok = await run(async () => must(await sb.from('ch_profiles').update({ ...base, active: f.active.checked }).eq('id', d.id)), 'נשמר');
      }
      if (ok) closeModal(); else btn.disabled = false;
    };
  },
  setPass(d) {
    const k = prof(d.id);
    const m = openModal(`סיסמה חדשה ל${k.display_name}`, `<form id="spF"><p class="muted small" style="margin-bottom:10px">שם המשתמש: <b dir="ltr">${esc(k.username)}</b></p><div class="field"><label>סיסמה חדשה</label><input class="input" name="p" dir="ltr" minlength="6" required></div><button class="btn big" type="submit">עדכון</button></form>`);
    m.querySelector('#spF').onsubmit = async ev => {
      ev.preventDefault();
      const ok = await run(async () => must(await sb.rpc('ch_admin_set_password', { p_kid: k.id, p_password: ev.target.p.value })), 'הסיסמה עודכנה');
      if (ok) closeModal();
    };
  },
};

async function approveOne(r) {
  if (!r) return;
  const v = parseInt($('#cr-' + r.id)?.value, 10), note = ($('#pr-' + r.id)?.value || '').trim() || null;
  if (r.kind === 'task') return must(await sb.rpc('ch_review_task', { p_report: r.id, p_approve: true, p_note: note, p_total: isNaN(v) ? r.credits : v }));
  const credits = !multiFinal(r) ? 0 : isNaN(v) ? (chore(r.chore_id)?.credits ?? r.credits) : v;
  must(await sb.from('ch_reports').update({ status:'approved', credits, admin_note: note, reviewed_at: new Date().toISOString() }).eq('id', r.id));
}
function reasonModal(title, placeholder, fn, okMsg) {
  const m = openModal(title, `<form id="rsF"><div class="field"><label>הסבר לילד (לא חובה)</label><input class="input" name="n" maxlength="140" placeholder="${esc(placeholder)}"></div><button class="btn danger big" type="submit">דחייה</button></form>`);
  m.querySelector('#rsF').onsubmit = async ev => { ev.preventDefault(); const ok = await run(() => fn(ev.target.n.value.trim() || null), okMsg); if (ok) closeModal(); };
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = ACT[el.dataset.act]; if (fn) fn(el.dataset, el, e);
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'setF') return; e.preventDefault(); const f = e.target;
  run(async () => must(await sb.from('ch_settings').update({ family_name: f.family_name.value.trim() || 'מטלות הבית', store_mode: f.store_mode.value, store_days: Math.min(15, Math.max(1, +f.store_days.value || 3)), ...('streak_weeks' in S.settings ? { streak_weeks: Math.min(12, Math.max(2, +f.streak_weeks.value || 4)), streak_bonus: Math.min(500, Math.max(0, +f.streak_bonus.value || 0)) } : {}) }).eq('id', 1)), 'ההגדרות נשמרו');
});
document.addEventListener('click', e => {
  const b = e.target.closest('#modeSeg button'); if (!b) return;
  document.querySelectorAll('#modeSeg button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelector('#setF [name=store_mode]').value = b.dataset.v;
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
boot();
