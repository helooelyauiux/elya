import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { cloudConfigured, hasSession, loadKey, saveKey, signIn, signOut } from "./cloud";

type Page = "Home" | "Finances" | "Journal" | "Calendar" | "Trackers" | "Planner" | "Insights" | "Settings";
type Mood = "Calm" | "Bright" | "Tender" | "Tired";
type JournalEntry = { id: number; title: string; description: string; date: string; location: string; mood: Mood };
type Task = { id: number; title: string; date: string; priority: "High" | "Medium" | "Low"; done: boolean };
type Transaction = { id: number; title: string; amount: number; category: string; date: string; type: "expense" | "income" };

const todayISO = new Date().toISOString().slice(0, 10);
const fmtMoney = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 });
const navItems: { page: Page; icon: IconName }[] = [
  { page: "Home", icon: "home" }, { page: "Finances", icon: "wallet" }, { page: "Journal", icon: "book" },
  { page: "Calendar", icon: "calendar" }, { page: "Trackers", icon: "pulse" }, { page: "Planner", icon: "check" },
  { page: "Insights", icon: "chart" }, { page: "Settings", icon: "settings" },
];

const initialEntries: JournalEntry[] = [
  { id: 1, title: "A long walk home", description: "Took the quiet streets back after dinner. The air felt soft and the city finally seemed to exhale. I want to remember how unhurried everything felt.", date: todayISO, location: "West Village", mood: "Calm" },
  { id: 2, title: "Sunday light", description: "Coffee, the paper, and that perfect square of morning sun on the kitchen floor. A small, good day.", date: shiftDate(-2), location: "Home", mood: "Bright" },
  { id: 3, title: "Notes from the train", description: "Watched towns blur past the window and wrote down a few ideas I have been carrying around.", date: shiftDate(-5), location: "Hudson Line", mood: "Tender" },
  { id: 4, title: "Dinner with Mira", description: "We ordered too much pasta and stayed until the chairs were stacked around us.", date: shiftDate(-9), location: "Via Carota", mood: "Bright" },
];
const initialTasks: Task[] = [
  { id: 1, title: "Book dentist appointment", date: todayISO, priority: "High", done: false },
  { id: 2, title: "Water the olive tree", date: todayISO, priority: "Low", done: true },
  { id: 3, title: "Send photos to Mama", date: todayISO, priority: "Medium", done: false },
  { id: 4, title: "Pick up dry cleaning", date: shiftDate(2), priority: "Medium", done: false },
];
const initialTransactions: Transaction[] = [
  { id: 1, title: "La Cabra", amount: 8.5, category: "Food", date: todayISO, type: "expense" },
  { id: 2, title: "Groceries", amount: 64.2, category: "Home", date: shiftDate(-1), type: "expense" },
  { id: 3, title: "Studio invoice", amount: 2400, category: "Income", date: shiftDate(-3), type: "income" },
  { id: 4, title: "Metro", amount: 34, category: "Transport", date: shiftDate(-4), type: "expense" },
  { id: 5, title: "Bookshop", amount: 42, category: "Leisure", date: shiftDate(-6), type: "expense" },
];

function shiftDate(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function useStored<T>(key: string, seed: T) {
  const [value, setValue] = useState<T>(() => {
    try { return JSON.parse(localStorage.getItem(key) || "") as T; } catch { return seed; }
  });
  useEffect(() => localStorage.setItem(key, JSON.stringify(value)), [key, value]);
  return [value, setValue] as const;
}

// Same as useState, but loads from / saves to your Supabase database so every device sees the same data.
type SyncStatus = "idle" | "loading" | "ready" | "saveError" | "error";
function useCloud<T>(key: string, seed: T, enabled: boolean) {
  const [value, setValue] = useState<T>(seed);
  const [status, setStatus] = useState<SyncStatus>("idle");
  const lastSaved = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setStatus("loading");
    loadKey<T>(key)
      .then(remote => {
        if (!alive) return;
        if (remote !== undefined) { lastSaved.current = JSON.stringify(remote); setValue(remote); }
        setStatus("ready");
      })
      .catch(() => { if (alive) setStatus("error"); });
    return () => { alive = false; };
  }, [key, enabled]);

  useEffect(() => {
    if (status !== "ready" && status !== "saveError") return;
    const json = JSON.stringify(value);
    if (json === lastSaved.current) return;
    const timer = setTimeout(() => {
      saveKey(key, value)
        .then(() => { lastSaved.current = json; setStatus("ready"); })
        .catch(() => setStatus("saveError"));
    }, 500);
    return () => clearTimeout(timer);
  }, [value, status, key]);

  return [value, setValue, status] as const;
}

type IconName = "home" | "wallet" | "book" | "calendar" | "pulse" | "check" | "chart" | "settings" | "plus" | "search" | "pin" | "arrow" | "trash" | "moon" | "sun" | "lock" | "more" | "download" | "chevron";
const paths: Record<IconName, ReactNode> = {
  home: <><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-6h6v6"/></>,
  wallet: <><path d="M4 6h14a2 2 0 0 1 2 2v10H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12"/><path d="M16 11h6v4h-6a2 2 0 0 1 0-4Z"/></>,
  book: <><path d="M4 3h13a3 3 0 0 1 3 3v15H6a2 2 0 0 1-2-2Z"/><path d="M4 17h13M8 7h7"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/></>,
  pulse: <path d="M2 12h4l2.4-6 4.2 12 2.5-6H22"/>,
  check: <><rect x="3" y="3" width="18" height="18" rx="6"/><path d="m8 12 3 3 6-7"/></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20V7"/><path d="M2 20h22"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1A1.7 1.7 0 0 0 9 4.6 1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/></>,
  plus: <path d="M12 5v14M5 12h14"/>, search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  arrow: <path d="M5 12h14m-5-5 5 5-5 5"/>, trash: <><path d="M4 7h16M9 3h6l1 4M7 7l1 14h8l1-14M10 11v6M14 11v6"/></>,
  moon: <path d="M20 15.5A8 8 0 0 1 8.5 4 8 8 0 1 0 20 15.5Z"/>, sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></>,
  lock: <><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
  more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
  download: <><path d="M12 3v12m-5-5 5 5 5-5"/><path d="M4 20h16"/></>,
  chevron: <path d="m9 5 7 7-7 7"/>,
};
function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{paths[name]}</svg>;
}

function Logo() { return <img className="logo-mark" src="/elyalogo.jpg" alt="Elya" />; }
function GlassCard({ children, className = "", onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return <section className={`glass-card ${className}`} onClick={onClick}>{children}</section>;
}
function SectionTitle({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: ReactNode }) {
  return <div className="section-title"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h2>{title}</h2></div>{action}</div>;
}
function ArrowButton({ children, onClick, dark = false, type = "button" }: { children: ReactNode; onClick?: () => void; dark?: boolean; type?: "button" | "submit" }) {
  return <button type={type} className={`pill-button ${dark ? "dark" : ""}`} onClick={onClick}><span>{children}</span><i><Icon name="arrow" size={17}/></i></button>;
}
function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return <button className={`toggle ${checked ? "on" : ""}`} onClick={onChange} aria-label="Toggle setting"><span/></button>;
}

export default function App() {
  const [unlocked, setUnlocked] = useState(() => cloudConfigured && hasSession());
  const [lockError, setLockError] = useState("");
  const [page, setPage] = useState<Page>("Home");
  const [dark, setDark] = useStored("elya-theme", false);
  const [clock24, setClock24] = useStored("elya-clock", false);
  const [entries, setEntries, entriesStatus] = useCloud<JournalEntry[]>("journal_entries", initialEntries, unlocked);
  const [tasks, setTasks, tasksStatus] = useCloud<Task[]>("tasks", initialTasks, unlocked);
  const [transactions, setTransactions, transactionsStatus] = useCloud<Transaction[]>("transactions", initialTransactions, unlocked);
  const statuses = [entriesStatus, tasksStatus, transactionsStatus];
  const [journalOpen, setJournalOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [entryDate, setEntryDate] = useState(todayISO);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setQuickOpen(v => !v); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  function openJournal(date = todayISO) { setEntryDate(date); setJournalOpen(true); }
  function addEntry(entry: Omit<JournalEntry, "id">) { setEntries([{ ...entry, id: Date.now() }, ...entries]); }
  async function unlock(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password") || "");
    setLockError("");
    if (!cloudConfigured) { setLockError("Your database keys are missing. Add them in Vercel, then redeploy."); return; }
    try { await signIn(password); setUnlocked(true); }
    catch (err) { setLockError(err instanceof Error ? err.message : "Something went wrong."); }
  }
  function lock() { signOut(); setUnlocked(false); }

  // If the saved sign-in expired, go back to the lock screen.
  useEffect(() => {
    if (unlocked && statuses.includes("error") && !hasSession()) setUnlocked(false);
  });

  if (!unlocked) return <LockScreen onUnlock={unlock} dark={dark} error={lockError}/>;
  if (statuses.includes("error")) return <div className={`lock-screen ${dark ? "dark-theme" : ""}`}><Ambient/><div className="lock-card"><Logo/><h1>Couldn't reach your space.</h1><p>Check your connection and try again. Nothing was lost.</p><button className="pill-button" onClick={() => location.reload()}>Try again</button></div></div>;
  if (statuses.some(s => s === "idle" || s === "loading")) return <div className={`lock-screen ${dark ? "dark-theme" : ""}`}><Ambient/><div className="lock-card"><Logo/><h1>Opening your space…</h1></div></div>;

  const pageProps = { entries, setEntries, tasks, setTasks, transactions, setTransactions, openJournal, clock24 };
  return (
    <div className={dark ? "app dark-theme" : "app"}>
      <Ambient/>
      <aside className="sidebar-rail">
        <div className="brand" title="Elya"><Logo/></div>
        <nav>{navItems.map(item => <button key={item.page} className={page === item.page ? "active" : ""} onClick={() => setPage(item.page)} title={item.page}><Icon name={item.icon}/></button>)}</nav>
        <button className="theme-mini" onClick={() => setDark(!dark)}><Icon name={dark ? "sun" : "moon"} size={18}/></button>
      </aside>
      <aside className="context-panel">
        <div><span className="eyebrow">Personal space</span><div className="wordmark">Elya</div></div>
        <div className="context-copy"><span className="eyebrow">{page}</span><p>{pageDescriptions[page]}</p></div>
        <div className="context-stats">
          <span>ALL <b>{entries.length}</b></span><span>TODAY <b>{tasks.filter(t => t.date === todayISO).length}</b></span><span>ARCHIVED <b>0</b></span>
        </div>
        <button className="profile-chip"><span>EL</span><div><b>Elya</b><small>Just for you</small></div><Icon name="more" size={18}/></button>
      </aside>
      <main className="main-content">
        <header className="topbar"><div><span className="mobile-wordmark"><Logo/> Elya</span></div><div className="top-actions"><button className="shortcut" onClick={() => setQuickOpen(true)}><Icon name="search" size={16}/> Quick add <kbd>⌘ K</kbd></button><button className="circle-button" onClick={() => openJournal()}><Icon name="plus"/></button></div></header>
        <div className="page-shell" key={page}>
          {page === "Home" && <HomePage {...pageProps}/>}
          {page === "Finances" && <FinancesPage {...pageProps}/>}
          {page === "Journal" && <JournalPage {...pageProps}/>}
          {page === "Calendar" && <CalendarPage {...pageProps}/>}
          {page === "Trackers" && <TrackersPage/>}
          {page === "Planner" && <PlannerPage {...pageProps}/>}
          {page === "Insights" && <InsightsPage entries={entries} transactions={transactions}/>}
          {page === "Settings" && <SettingsPage onLock={lock} saveFailed={statuses.includes("saveError")} dark={dark} setDark={setDark} clock24={clock24} setClock24={setClock24} entries={entries} transactions={transactions} tasks={tasks}/>}
        </div>
      </main>
      <nav className="mobile-dock">{navItems.slice(0, 5).map(item => <button key={item.page} className={page === item.page ? "active" : ""} onClick={() => setPage(item.page)}><Icon name={item.icon}/><small>{item.page}</small></button>)}</nav>
      {journalOpen && <JournalModal date={entryDate} onClose={() => setJournalOpen(false)} onSave={addEntry}/>}
      {quickOpen && <QuickMenu onClose={() => setQuickOpen(false)} onAction={(target) => { setQuickOpen(false); if (target === "Journal") openJournal(); else setPage(target as Page); }}/>}
    </div>
  );
}

const pageDescriptions: Record<Page, string> = {
  Home: "A gentle look at your day.", Finances: "Spend with intention.", Journal: "Keep what matters close.",
  Calendar: "Your days, with room to breathe.", Trackers: "Small rituals, quietly adding up.", Planner: "Make space for what is next.",
  Insights: "Patterns worth noticing.", Settings: "Make Elya feel like yours.",
};

function Ambient() { return <div className="ambient" aria-hidden><span className="orb one"/><span className="orb two"/><span className="orb three"/><span className="noise"/></div>; }

function LockScreen({ onUnlock, dark, error }: { onUnlock: (e: FormEvent<HTMLFormElement>) => void; dark: boolean; error?: string }) {
  const now = new Date();
  return <div className={`lock-screen ${dark ? "dark-theme" : ""}`}><Ambient/><div className="lock-time">{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}<span>{now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</span></div><form className="lock-card" onSubmit={onUnlock}><Logo/><h1>Welcome home, Elya.</h1><p>Your days, thoughts, and little victories are waiting.</p><label><Icon name="lock" size={18}/><input name="password" type="password" placeholder="Password" autoFocus required/><button aria-label="Unlock" type="submit"><Icon name="arrow"/></button></label><small>{error ? <b>{error}</b> : "Enter your password to open your space."}</small></form></div>;
}

function getGreeting() {
  const h = new Date().getHours();
  const options = h < 5 ? ["Good evening, Elya?", "Can’t sleep, Elya?"] : h < 12 ? ["Bonjour, Elya.", "Bonjour, mademoiselle."] : h < 18 ? ["A pleasant afternoon, Elya.", "Good afternoon, Elya."] : ["Good evening, Elya.", "What do you have in mind, Elya?"];
  return options[Math.floor(Math.random() * options.length)];
}

type SharedProps = {
  entries: JournalEntry[]; setEntries: (v: JournalEntry[]) => void; tasks: Task[]; setTasks: (v: Task[]) => void;
  transactions: Transaction[]; setTransactions: (v: Transaction[]) => void; openJournal: (date?: string) => void; clock24: boolean;
};

function HomePage({ entries, tasks, setTasks, transactions, openJournal, clock24 }: SharedProps) {
  const greeting = useMemo(getGreeting, []);
  const [now, setNow] = useState(new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(timer); }, []);
  const todayTasks = tasks.filter(t => t.date === todayISO);
  const spent = transactions.filter(t => t.date === todayISO && t.type === "expense").reduce((n, t) => n + t.amount, 0);
  return <><div className="hero-heading"><span className="eyebrow">YOUR DAY, AT A GLANCE</span><h1>{greeting}</h1><p>Here’s what is quietly unfolding today.</p></div>
    <div className="bento home-bento">
      <GlassCard className="clock-widget"><span className="eyebrow">LOCAL TIME</span><div className="clock-digits">{now.toLocaleTimeString([], { hour12: !clock24 })}</div><p>{now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</p><span className="live-dot">LIVE</span></GlassCard>
      <GlassCard className="date-widget"><div className="date-orb"/><span className="eyebrow">TODAY</span><strong>{now.toLocaleDateString([], { weekday: "short" })} {now.getDate()}<sup>{ordinal(now.getDate())}</sup></strong><em>{now.toLocaleDateString([], { month: "long" })}</em></GlassCard>
      <GlassCard className="tasks-widget"><SectionTitle eyebrow="PLANNER" title="Today’s little list" action={<span className="count-tag">{todayTasks.filter(t => t.done).length}/{todayTasks.length}</span>}/><div className="task-list">{todayTasks.map(task => <button className={task.done ? "task done" : "task"} key={task.id} onClick={() => setTasks(tasks.map(t => t.id === task.id ? { ...t, done: !t.done } : t))}><i><Icon name="check" size={14}/></i><span>{task.title}</span><small>{task.priority}</small></button>)}</div></GlassCard>
      <GlassCard className="mood-widget"><span className="eyebrow">MOOD OF THE DAY</span><div className="mood-face">⌣</div><h3>Quietly optimistic</h3><p>A soft start counts, too.</p></GlassCard>
      <GlassCard className="spending-widget solid-dark"><span className="eyebrow">SPENT TODAY</span><strong>{fmtMoney.format(spent)}</strong><p>Well within your daily rhythm.</p><MiniBars/></GlassCard>
      <GlassCard className="savings-widget"><span className="eyebrow">PARIS FUND</span><strong>₱162,000 <small>of ₱250,000</small></strong><Progress value={65}/><p>65% there · a little closer</p></GlassCard>
      <GlassCard className="journal-widget"><SectionTitle eyebrow="RECENT PAGES" title="From your journal" action={<button className="text-button" onClick={() => openJournal()}>Add entry <Icon name="plus" size={15}/></button>}/><div className="folder-row">{entries.slice(0, 3).map((entry, i) => <div className="journal-folder" key={entry.id}><div className="papers"><i/><i/></div><div className="folder-front"><span>0{i + 1}</span><h3>{entry.title}</h3><small>{new Date(entry.date + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" })} · {entry.location}</small></div></div>)}</div></GlassCard>
      <GlassCard className="habit-widget"><span className="eyebrow">HABITS</span><div className="ring"><span>4<small>/5</small></span></div><div><h3>Almost there.</h3><p>One more ritual for a complete day.</p></div></GlassCard>
      <GlassCard className="new-entry-card solid-dark"><span className="eyebrow">A SPACE FOR WHAT’S ON YOUR MIND</span><h2>Keep this moment.</h2><ArrowButton onClick={() => openJournal()}>New entry</ArrowButton></GlassCard>
    </div></>;
}

function ordinal(n: number) { if (n > 10 && n < 20) return "th"; return n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th"; }
function Progress({ value }: { value: number }) { return <div className="progress"><span style={{ width: `${value}%` }}/></div>; }
function MiniBars() { return <div className="mini-bars">{[35, 62, 46, 78, 54, 86, 44, 68].map((h, i) => <i key={i} style={{ height: `${h}%` }}/>)}</div>; }

function FinancesPage({ transactions, setTransactions }: SharedProps) {
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const expenses = transactions.filter(t => t.type === "expense").reduce((n, t) => n + t.amount, 0);
  const income = transactions.filter(t => t.type === "income").reduce((n, t) => n + t.amount, 0);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    setTransactions([{ id: Date.now(), title: String(f.get("title")), amount: Number(f.get("amount")), category: String(f.get("category")), date: String(f.get("date")), type: String(f.get("type")) as "income" | "expense" }, ...transactions]); setAdding(false);
  }
  return <><PageHeader eyebrow="MONEY, MINUS THE NOISE" title="Finances" text="A clear, kind look at where things stand." action={<ArrowButton dark onClick={() => setAdding(!adding)}>Add transaction</ArrowButton>}/>
    {adding && <GlassCard className="inline-form"><form onSubmit={submit}><input name="title" placeholder="What was it?" required/><input name="amount" type="number" step="0.01" placeholder="Amount" required/><select name="category"><option>Food</option><option>Home</option><option>Transport</option><option>Leisure</option><option>Income</option></select><select name="type"><option value="expense">Expense</option><option value="income">Income</option></select><input name="date" type="date" defaultValue={todayISO}/><button type="submit">Save</button></form></GlassCard>}
    <div className="finance-summary"><GlassCard><span className="eyebrow">AVAILABLE</span><strong>{fmtMoney.format(income - expenses)}</strong><small>After this month’s spending</small></GlassCard><GlassCard><span className="eyebrow">INCOME</span><strong>{fmtMoney.format(income)}</strong><small>+8% from last month</small></GlassCard><GlassCard className="solid-dark"><span className="eyebrow">SPENT</span><strong>{fmtMoney.format(expenses)}</strong><small>36% of your monthly budget</small></GlassCard></div>
    <div className="two-column"><GlassCard><SectionTitle eyebrow="MONTHLY RHYTHM" title="Budget vs actual"/>{[["Home", 62], ["Food", 48], ["Transport", 34], ["Leisure", 71]].map(([n, v]) => <div className="budget-row" key={n}><div><span>{n}</span><small>{v}%</small></div><Progress value={Number(v)}/></div>)}</GlassCard><GlassCard><SectionTitle eyebrow="BY CATEGORY" title="Where it went"/><div className="donut-wrap"><div className="donut"/><div className="legend">{["Home · 38%", "Food · 27%", "Leisure · 21%", "Other · 14%"].map(x => <span key={x}><i/>{x}</span>)}</div></div></GlassCard></div>
    <GlassCard><SectionTitle eyebrow="RECENT ACTIVITY" title="Transactions" action={<label className="search-box"><Icon name="search" size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search"/></label>}/><div className="transaction-list">{transactions.filter(t => t.title.toLowerCase().includes(search.toLowerCase())).map(t => <div key={t.id}><i>{t.category.slice(0, 1)}</i><span><b>{t.title}</b><small>{t.category} · {new Date(t.date + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" })}</small></span><strong className={t.type}>{t.type === "expense" ? "−" : "+"}{fmtMoney.format(t.amount)}</strong></div>)}</div></GlassCard>
  </>;
}

function PageHeader({ eyebrow, title, text, action }: { eyebrow: string; title: string; text: string; action?: ReactNode }) { return <div className="page-header"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{text}</p></div>{action}</div>; }

function JournalPage({ entries, setEntries, openJournal }: SharedProps) {
  const [search, setSearch] = useState(""); const [selected, setSelected] = useState<JournalEntry | null>(null);
  const filtered = entries.filter(e => [e.title, e.description, e.location, e.mood].join(" ").toLowerCase().includes(search.toLowerCase()));
  function remove(entry: JournalEntry) { if (confirm("Delete this entry?")) { setEntries(entries.filter(e => e.id !== entry.id)); setSelected(null); } }
  return <><PageHeader eyebrow="YOUR PRIVATE PAGES" title="Journal" text={`${entries.length} moments kept, each one still yours.`} action={<ArrowButton dark onClick={() => openJournal()}>New entry</ArrowButton>}/>
    <div className="journal-toolbar"><label className="search-box large"><Icon name="search" size={18}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search your thoughts, moods, places…"/></label><button>All dates <Icon name="chevron" size={14}/></button><button>All moods <Icon name="chevron" size={14}/></button></div>
    <div className="journal-grid">{filtered.map((entry, i) => <article className={`entry-card tone-${i % 3}`} key={entry.id} onClick={() => setSelected(entry)}><div className="entry-top"><span className="eyebrow">{new Date(entry.date + "T12:00").toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}</span><button onClick={e => { e.stopPropagation(); remove(entry); }} title="Delete entry"><Icon name="trash" size={17}/></button></div><h2>{entry.title}</h2><p>{entry.description}</p><div className="entry-meta"><span><Icon name="pin" size={14}/>{entry.location}</span><span>{entry.mood}</span></div></article>)}</div>
    {!filtered.length && <div className="empty-state">Nothing here yet. Maybe this moment is the first.</div>}
    {selected && <div className="modal-layer" onMouseDown={() => setSelected(null)}><article className="reader-modal" onMouseDown={e => e.stopPropagation()}><button className="modal-close" onClick={() => setSelected(null)}>×</button><span className="eyebrow">{new Date(selected.date + "T12:00").toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</span><h1>{selected.title}</h1><div className="reader-location"><Icon name="pin" size={15}/>{selected.location} · {selected.mood}</div><p>{selected.description}</p><button className="delete-text" onClick={() => remove(selected)}><Icon name="trash" size={15}/> Delete this entry</button></article></div>}
  </>;
}

function CalendarPage({ entries, setEntries, tasks, openJournal }: SharedProps) {
  const [cursor, setCursor] = useState(new Date()); const [selected, setSelected] = useState(todayISO); const [week, setWeek] = useState(false);
  const year = cursor.getFullYear(), month = cursor.getMonth(), first = new Date(year, month, 1), days = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const selectedEntries = entries.filter(e => e.date === selected), selectedTasks = tasks.filter(t => t.date === selected);
  return <><PageHeader eyebrow="MAKE ROOM FOR YOUR DAYS" title="Calendar" text="Plans and memories, sharing the same page." action={<div className="segment"><button className={!week ? "active" : ""} onClick={() => setWeek(false)}>Month</button><button className={week ? "active" : ""} onClick={() => setWeek(true)}>Week</button></div>}/>
    <div className="calendar-layout"><GlassCard className="calendar-card"><div className="calendar-head"><button onClick={() => setCursor(new Date(year, month - 1, 1))}>←</button><h2>{cursor.toLocaleDateString([], { month: "long", year: "numeric" })}</h2><button onClick={() => setCursor(new Date(year, month + 1, 1))}>→</button><button className="today-button" onClick={() => { setCursor(new Date()); setSelected(todayISO); }}>Today</button></div><div className="weekdays">{["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map(d => <span key={d}>{d}</span>)}</div><div className={`calendar-grid ${week ? "week-view" : ""}`}>{cells.map((d, i) => { if (!d) return <span className="day empty" key={`e${i}`}/>; const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`; const hasEntry = entries.some(e => e.date === iso), hasTask = tasks.some(t => t.date === iso); return <button key={iso} className={`day ${iso === todayISO ? "today" : ""} ${iso === selected ? "selected" : ""}`} onClick={() => setSelected(iso)}><span>{d}</span><i>{hasEntry && <b/>}{hasTask && <b/>}</i></button>; })}</div></GlassCard>
    <GlassCard className="day-panel"><span className="eyebrow">SELECTED DAY</span><h2>{new Date(selected + "T12:00").toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</h2><button className="add-line" onClick={() => openJournal(selected)}><Icon name="plus" size={17}/> Add journal entry</button><div className="agenda"><span className="eyebrow">JOURNAL</span>{selectedEntries.map(e => <div key={e.id}><i/><span><b>{e.title}</b><small>{e.location}</small></span><button onClick={() => confirm("Delete this entry?") && setEntries(entries.filter(x => x.id !== e.id))}><Icon name="trash" size={14}/></button></div>)}{!selectedEntries.length && <p>No pages from this day.</p>}<span className="eyebrow">TASKS</span>{selectedTasks.map(t => <div key={t.id}><i className={t.done ? "done" : ""}/><span><b>{t.title}</b><small>{t.priority} priority</small></span></div>)}{!selectedTasks.length && <p>Nothing planned. Plenty of room.</p>}</div></GlassCard></div>
  </>;
}

function TrackersPage() {
  const habits = [{ name: "Morning pages", streak: 12, done: true }, { name: "Move for 30 min", streak: 8, done: true }, { name: "Read ten pages", streak: 21, done: true }, { name: "No phone after 10", streak: 5, done: false }];
  const [checked, setChecked] = useState(habits.map(h => h.done));
  return <><PageHeader eyebrow="SMALL THINGS, OFTEN" title="Trackers" text="Your rituals are becoming a life."/><div className="tracker-grid"><GlassCard className="habits-card"><SectionTitle eyebrow="TODAY’S RITUALS" title="Four gentle promises" action={<span className="count-tag">{checked.filter(Boolean).length}/4</span>}/>{habits.map((h, i) => <button className="habit-row" key={h.name} onClick={() => setChecked(checked.map((v, j) => i === j ? !v : v))}><i className={checked[i] ? "checked" : ""}><Icon name="check" size={14}/></i><span><b>{h.name}</b><small>{h.streak} day streak</small></span><strong>{h.streak}</strong></button>)}</GlassCard><GlassCard className="streak-card solid-dark"><span className="eyebrow">BEST STREAK</span><strong>21</strong><h3>days of reading</h3><p>That is three full weeks of showing up.</p></GlassCard>
    <GlassCard className="heatmap-card"><SectionTitle eyebrow="THE LAST 12 WEEKS" title="Consistency, in quiet squares"/><div className="heatmap">{Array.from({ length: 84 }, (_, i) => <i key={i} className={`level-${(i * 7 + i % 5) % 5}`}/>)}</div><div className="heat-legend"><span>Less</span>{[0,1,2,3,4].map(i => <i key={i} className={`level-${i}`}/>)}<span>More</span></div></GlassCard>
    <GlassCard className="mood-chart"><SectionTitle eyebrow="THIS WEEK" title="Your emotional weather"/><div className="mood-line"><svg viewBox="0 0 600 160" preserveAspectRatio="none"><path d="M0 105 C70 95 90 35 160 58 S250 145 325 95 S420 38 480 62 S550 78 600 30"/><path className="fill" d="M0 105 C70 95 90 35 160 58 S250 145 325 95 S420 38 480 62 S550 78 600 30 V160 H0Z"/></svg></div><div className="chart-labels">{["M","T","W","T","F","S","S"].map((d,i) => <span key={i}>{d}</span>)}</div></GlassCard></div></>;
}

function PlannerPage({ tasks, setTasks }: SharedProps) {
  const [title, setTitle] = useState("");
  function add(e: FormEvent) { e.preventDefault(); if (title.trim()) { setTasks([...tasks, { id: Date.now(), title, date: todayISO, priority: "Medium", done: false }]); setTitle(""); } }
  return <><PageHeader eyebrow="ONE THING AT A TIME" title="Planner" text="A calm place for everything that needs doing."/><GlassCard className="planner-card"><form className="task-add" onSubmit={add}><input value={title} onChange={e => setTitle(e.target.value)} placeholder="What would feel good to finish?"/><button><Icon name="plus"/> Add task</button></form><div className="planner-groups"><span className="eyebrow">TODAY · {tasks.filter(t => t.date === todayISO).length} THINGS</span>{tasks.map(task => <div className={`planner-task ${task.done ? "done" : ""}`} key={task.id}><button onClick={() => setTasks(tasks.map(t => t.id === task.id ? {...t, done: !t.done} : t))}><Icon name="check" size={15}/></button><span><b>{task.title}</b><small>{new Date(task.date + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" })}</small></span><i>{task.priority}</i><button onClick={() => setTasks(tasks.filter(t => t.id !== task.id))}><Icon name="trash" size={16}/></button></div>)}</div></GlassCard></>;
}

function InsightsPage({ entries, transactions }: { entries: JournalEntry[]; transactions: Transaction[] }) {
  const spent = transactions.filter(t => t.type === "expense").reduce((n,t) => n + t.amount, 0);
  return <><PageHeader eyebrow="PATTERNS WORTH NOTICING" title="Insights" text="A thoughtful look back, without judgment." action={<div className="segment"><button className="active">Month</button><button>Week</button></div>}/><div className="insight-stats"><GlassCard><span className="eyebrow">TOTAL SPENT</span><strong>{fmtMoney.format(spent)}</strong><small>12% less than last month</small></GlassCard><GlassCard><span className="eyebrow">HABITS KEPT</span><strong>86%</strong><small>Your steadiest month yet</small></GlassCard><GlassCard><span className="eyebrow">JOURNAL PAGES</span><strong>{entries.length}</strong><small>Mostly written at home</small></GlassCard><GlassCard className="solid-dark"><span className="eyebrow">AVERAGE MOOD</span><strong>4.2</strong><small>Calm, with brighter weekends</small></GlassCard></div><div className="two-column"><GlassCard><SectionTitle eyebrow="INCOME & EXPENSES" title="A balanced month"/><div className="trend-chart"><div className="chart-y"><span>₱90k</span><span>₱60k</span><span>₱30k</span><span>₱0</span></div><svg viewBox="0 0 600 230" preserveAspectRatio="none"><path className="gridline" d="M0 15H600M0 80H600M0 145H600M0 215H600"/><path className="line-a" d="M0 150 C70 120 100 50 170 75 S270 125 330 60 S450 95 510 45 S560 55 600 30"/><path className="line-b" d="M0 190 C70 170 120 140 180 160 S250 115 330 150 S430 100 500 125 S560 95 600 105"/></svg></div></GlassCard><GlassCard className="takeaways"><SectionTitle eyebrow="GENTLE OBSERVATIONS" title="A few things to keep"/><div><span>01</span><p>You spent <b>12% less</b> than last month, without skipping the things you love.</p></div><div><span>02</span><p>Your morning pages tend to make for <b>calmer days</b>.</p></div><div><span>03</span><p>Saturday was your brightest day this month. Keep a little space for it.</p></div></GlassCard></div></>;
}

function SettingsPage({ onLock, saveFailed, dark, setDark, clock24, setClock24, entries, tasks, transactions }: { onLock: () => void; saveFailed: boolean; dark: boolean; setDark: (v:boolean)=>void; clock24:boolean; setClock24:(v:boolean)=>void; entries:JournalEntry[]; tasks:Task[]; transactions:Transaction[] }) {
  function download() { const blob = new Blob([JSON.stringify({ journal_entries: entries, tasks, transactions }, null, 2)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "elya-data.json"; a.click(); }
  return <><PageHeader eyebrow="YOUR SPACE, YOUR WAY" title="Settings" text="A few thoughtful choices to make Elya feel right."/><div className="settings-layout"><GlassCard><SectionTitle eyebrow="APPEARANCE" title="How things feel"/><div className="setting-row"><i><Icon name={dark ? "moon" : "sun"}/></i><span><b>Dark mode</b><small>A softer glow for evenings</small></span><Toggle checked={dark} onChange={() => setDark(!dark)}/></div><div className="setting-row"><i><Icon name="pulse"/></i><span><b>24-hour clock</b><small>{clock24 ? "18:42 feels just right" : "6:42 PM feels just right"}</small></span><Toggle checked={clock24} onChange={() => setClock24(!clock24)}/></div></GlassCard><GlassCard><SectionTitle eyebrow="YOUR DATA" title="Always yours"/><button className="data-row" onClick={download}><Icon name="download"/><span><b>Export everything</b><small>Download a tidy JSON copy</small></span><Icon name="chevron" size={17}/></button><button className="data-row" onClick={onLock}><Icon name="lock"/><span><b>Lock this device</b><small>{saveFailed ? "Last change didn't save. Check your connection." : "Your data stays safe online"}</small></span><Icon name="chevron" size={17}/></button></GlassCard></div></>;
}

function JournalModal({ date, onClose, onSave }: { date:string; onClose:()=>void; onSave:(e:Omit<JournalEntry,"id">)=>void }) {
  function submit(e:FormEvent<HTMLFormElement>) { e.preventDefault(); const f = new FormData(e.currentTarget); onSave({ title:String(f.get("title")), description:String(f.get("description")), date:String(f.get("date")), location:String(f.get("location")), mood:String(f.get("mood")) as Mood }); onClose(); }
  return <div className="modal-layer" onMouseDown={onClose}><form className="journal-modal" onSubmit={submit} onMouseDown={e=>e.stopPropagation()}><button type="button" className="modal-close" onClick={onClose}>×</button><span className="eyebrow">A NEW PAGE</span><h1>What do you have in mind, Elya?</h1><label><span>Title</span><input name="title" placeholder="Give this moment a name" required autoFocus/></label><label><span>Your thoughts</span><textarea name="description" rows={6} placeholder="Write it just as it felt…"/></label><div className="form-row"><label><span>Date</span><input name="date" type="date" defaultValue={date}/></label><label><span><Icon name="pin" size={13}/> Location</span><input name="location" placeholder="Where were you?"/></label></div><label><span>Mood</span><select name="mood"><option>Calm</option><option>Bright</option><option>Tender</option><option>Tired</option></select></label><div className="modal-actions"><button type="button" onClick={onClose}>Not now</button><ArrowButton dark type="submit">Keep this entry</ArrowButton></div></form></div>;
}

function QuickMenu({ onClose, onAction }: { onClose:()=>void; onAction:(p:string)=>void }) {
  return <div className="modal-layer quick-layer" onMouseDown={onClose}><div className="quick-menu" onMouseDown={e=>e.stopPropagation()}><div className="quick-search"><Icon name="search"/><span>What would you like to add?</span><kbd>ESC</kbd></div>{[["Journal","A thought worth keeping"],["Planner","Something to remember"],["Finances","Income or an expense"],["Calendar","A plan for later"]].map(([p,s])=><button key={p} onClick={()=>onAction(p)}><i><Icon name={navItems.find(n=>n.page===p)?.icon || "plus"}/></i><span><b>New {p === "Planner" ? "task" : p.toLowerCase() + " entry"}</b><small>{s}</small></span><Icon name="arrow" size={18}/></button>)}</div></div>;
}
