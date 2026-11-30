import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  Activity, Bot, ChevronLeft, ChevronRight, Code2, Cpu, Folder, FolderOpen,
  HardDrive, LayoutDashboard, MessageSquare, Monitor, Plus, RefreshCw,
  Settings, ShieldCheck, Sparkles, Terminal, X, Zap, FileText, Clock3
} from "lucide-react";

type Page = "dashboard" | "files" | "system" | "chat" | "settings";
type Message = { id: string; role: "user" | "assistant"; content: string; provider?: string; model?: string };
type Model = { id: string; name: string; provider: string; type: "cloud" | "local"; available: boolean };
type SystemInfo = {
  platform: string; architecture: string; release: string; appVersion: string;
  operatingSystem: string; hostname: string;
  cpu: { model: string; cores: number; speedMHz: number };
  memory: { totalBytes: number; freeBytes: number; usedBytes: number; usagePercent: number };
  uptimeSeconds: number;
  process: { pid: number; uptimeSeconds: number; memoryUsageBytes: number };
};
const nav: { id: Page; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "داشبورد", icon: LayoutDashboard },
  { id: "files", label: "مدیریت فایل‌ها", icon: FolderOpen },
  { id: "system", label: "وضعیت سیستم", icon: Monitor },
  { id: "chat", label: "دستیار هوشمند", icon: MessageSquare },
  { id: "settings", label: "تنظیمات", icon: Settings },
];
const fmtBytes = (n: number) => {
  if (!Number.isFinite(n) || n < 0) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"]; let v = n, i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
};
const fmtUptime = (seconds: number) => {
  const d = Math.floor(seconds / 86400), h = Math.floor(seconds % 86400 / 3600), m = Math.floor(seconds % 3600 / 60);
  return [d ? `${d} روز` : "", h ? `${h} ساعت` : "", `${m} دقیقه`].filter(Boolean).join(" و ");
};
const id = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now());

export default function App() {
  const [page, setPage] = useState<Page>("dashboard");
  const [sidebar, setSidebar] = useState(true);
  const [info, setInfo] = useState<SystemInfo | null>(null);
  const [models, setModels] = useState<Model[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedPath, setSelectedPath] = useState("");
  const [pathKind, setPathKind] = useState<"file" | "folder" | "">("");
  const [notice, setNotice] = useState("");
  const [modelId, setModelId] = useState("");

  async function refreshSystem() {
    try { setInfo(await window.akura.system.getInfo()); }
    catch { setNotice("دریافت اطلاعات سیستم ناموفق بود."); }
  }
  async function refreshModels() {
    const found = await window.akura.ai.getModels().catch(() => [] as Model[]);
    setModels(found);
    if (!modelId) setModelId(found.find(m => m.available)?.id ?? "");
  }
  useEffect(() => { void refreshSystem(); void refreshModels(); }, []);
  const availableModels = useMemo(() => models.filter(m => m.available), [models]);

  async function chooseFile() {
    const path = await window.akura.files.selectFile().catch(() => null);
    if (path) { setSelectedPath(path); setPathKind("file"); setNotice("فایل انتخاب شد."); }
  }
  async function chooseFolder() {
    const path = await window.akura.files.selectDirectory().catch(() => null);
    if (path) { setSelectedPath(path); setPathKind("folder"); setNotice("پوشه انتخاب شد."); }
  }
  async function sendMessage(event?: FormEvent) {
    event?.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    if (!availableModels.length) {
      setNotice("برای چت هوشمند باید یک سرویس AI یا Ollama محلی راه‌اندازی شود. سایر ابزارهای AKURA مستقل‌اند.");
      return;
    }
    setMessages(old => [...old, { id: id(), role: "user", content: text }]);
    setInput(""); setBusy(true); setNotice("");
    try {
      const result = await window.akura.ai.sendMessage(text, modelId || undefined);
      if (!result.success || !result.content) throw new Error(result.error || "پاسخی دریافت نشد.");
      setMessages(old => [...old, { id: id(), role: "assistant", content: result.content, provider: result.provider, model: result.model }]);
    } catch (e) {
      setMessages(old => [...old, { id: id(), role: "assistant", content: `خطا در ارتباط با مدل: ${e instanceof Error ? e.message : "خطای ناشناخته"}` }]);
    } finally { setBusy(false); }
  }
  function onKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage(); }
  }

  return <div className="akura-app" dir="rtl">
    <aside className={`sidebar ${sidebar ? "" : "sidebar-mini"}`}>
      <div className="brand"><div className="brand-symbol"><Sparkles size={21}/></div>{sidebar && <div><b>AKURA</b><small>دستیار دسکتاپ شخصی</small></div>}
        <button className="collapse-btn" onClick={() => setSidebar(v => !v)} title="جمع کردن منو">{sidebar ? <ChevronRight size={17}/> : <ChevronLeft size={17}/>}</button>
      </div>
      <button className="quick-chat" onClick={() => { setPage("chat"); setMessages([]); }}><Plus size={17}/>{sidebar && "گفت‌وگوی جدید"}</button>
      <div className="nav-caption">{sidebar && "فضای کاری"}</div>
      <nav>{nav.map(item => { const Icon = item.icon; return <button key={item.id} className={`nav-link ${page === item.id ? "active" : ""}`} onClick={() => setPage(item.id)} title={item.label}><Icon size={18}/>{sidebar && <span>{item.label}</span>}</button>; })}</nav>
      <div className="sidebar-bottom"><span className="status-light"/>{sidebar && <div><b>هسته محلی فعال</b><small>ابزارهای پایه بدون API</small></div>}</div>
    </aside>
    <main className="main-content">
      <header className="top-header">
        <div><span className="breadcrumb">AKURA</span><span className="slash">/</span><b>{nav.find(n => n.id === page)?.label}</b></div>
        <div className="header-actions"><span className="local-badge"><i/> مستقل از API</span><button className="header-icon" onClick={() => void refreshSystem()} title="به‌روزرسانی"><RefreshCw size={17}/></button><button className="header-icon" onClick={() => setPage("settings")} title="تنظیمات"><Settings size={17}/></button></div>
      </header>
      <section className="page-scroll">
        {notice && <div className="notice"><span>{notice}</span><button onClick={() => setNotice("")}><X size={15}/></button></div>}
        {page === "dashboard" && <div className="page-inner">
          <div className="welcome-row"><div><div className="eyebrow"><span/> فضای کاری هوشمند شما</div><h1>سلام، خوش اومدی به <em>AKURA</em></h1><p>ابزارهای دسکتاپ آماده‌اند؛ برای قابلیت‌های هوشمند گفت‌وگو، مدل AI را جداگانه متصل کن.</p></div><div className="hero-orb"><div><Sparkles size={35}/></div></div></div>
          <div className="section-heading"><div><h2>نمای کلی سیستم</h2><p>اطلاعات زنده از دستگاه شما · بدون نیاز به API</p></div><button className="subtle-btn" onClick={() => void refreshSystem()}><RefreshCw size={14}/> بروزرسانی</button></div>
          <div className="metric-grid">
            <Metric icon={Cpu} label="پردازنده" value={info ? `${info.cpu.cores} هسته` : "در حال دریافت"} detail={info?.cpu.model ?? "اطلاعات CPU"} />
            <Metric icon={Activity} label="مصرف حافظه RAM" value={info ? `${info.memory.usagePercent}%` : "—"} detail={info ? `${fmtBytes(info.memory.usedBytes)} از ${fmtBytes(info.memory.totalBytes)}` : "در انتظار اطلاعات"} progress={info?.memory.usagePercent}/>
            <Metric icon={HardDrive} label="سیستم‌عامل" value={info?.platform ?? "—"} detail={info ? `${info.architecture} · ${info.release}` : "اطلاعات دستگاه"}/>
            <Metric icon={Clock3} label="زمان روشن بودن" value={info ? fmtUptime(info.uptimeSeconds) : "—"} detail={info?.hostname ?? "نام دستگاه"}/>
          </div>
          <div className="section-heading"><div><h2>ابزارهای سریع</h2><p>عملیات محلی که بدون سرویس هوش مصنوعی اجرا می‌شوند</p></div></div>
          <div className="tool-grid">
            <Tool icon={FolderOpen} title="انتخاب پوشه" desc="باز کردن انتخاب‌گر پوشه ویندوز" onClick={() => void chooseFolder()}/>
            <Tool icon={FileText} title="انتخاب فایل" desc="انتخاب یک فایل از دستگاه" onClick={() => void chooseFile()}/>
            <Tool icon={Monitor} title="مشخصات سیستم" desc="مشاهده CPU، RAM و سیستم‌عامل" onClick={() => setPage("system")}/>
            <Tool icon={Terminal} title="محیط توسعه" desc="وضعیت ابزارهای توسعه و ترمینال" onClick={() => setNotice("اتصال ترمینال امن هنوز پیاده‌سازی نشده و در فهرست توسعه قرار دارد.")}/>
          </div>
          <div className="bottom-grid"><div className="panel"><div className="panel-title"><ShieldCheck size={17}/> <b>حریم خصوصی و اجرا</b></div><p>ابزارهای پایه در خود دستگاه اجرا می‌شوند. متن گفتگو فقط هنگام استفاده از دستیار هوشمند به ارائه‌دهنده مدل انتخاب‌شده ارسال می‌شود.</p></div><div className="panel ai-panel"><div className="panel-title"><Bot size={17}/> <b>وضعیت هوش مصنوعی</b></div><strong>{availableModels.length ? `${availableModels.length} مدل در دسترس` : "مدلی متصل نیست"}</strong><p>{availableModels.length ? "می‌توانی از چت هوشمند استفاده کنی." : "قابلیت‌های محلی فعال‌اند؛ چت و کمک کدنویسی به مدل نیاز دارند."}</p><button className="subtle-btn" onClick={() => setPage("settings")}>مدیریت اتصال‌ها <ChevronLeft size={14}/></button></div></div>
        </div>}
        {page === "files" && <div className="page-inner"><PageTitle title="مدیریت فایل‌ها" subtitle="انتخاب فایل و پوشه با پنجره‌های بومی سیستم‌عامل؛ مستقل از AI."/><div className="file-actions"><button className="primary-btn" onClick={() => void chooseFile()}><FileText size={18}/> انتخاب فایل</button><button className="secondary-btn" onClick={() => void chooseFolder()}><Folder size={18}/> انتخاب پوشه</button></div><div className="panel selected-file"><div className="panel-title"><FolderOpen size={18}/><b>مورد انتخاب‌شده</b></div>{selectedPath ? <><span className="file-type">{pathKind === "folder" ? "پوشه" : "فایل"}</span><code dir="ltr">{selectedPath}</code><button className="subtle-btn" onClick={() => { void navigator.clipboard?.writeText(selectedPath); setNotice("مسیر در کلیپ‌بورد کپی شد."); }}>کپی مسیر</button></> : <p className="empty-state">هنوز فایلی انتخاب نکرده‌ای. برای شروع یکی از دکمه‌های بالا را بزن.</p>}</div><div className="panel info-panel"><ShieldCheck size={18}/><p>در این نسخه انتخاب فایل و پوشه فعال است. مرور، جست‌وجو، کپی، انتقال و حذف فایل‌ها هنوز به ابزارهای مستقل نیاز دارند و به‌عنوان قابلیت آماده نمایش داده نمی‌شوند.</p></div></div>}
        {page === "system" && <div className="page-inner"><PageTitle title="وضعیت سیستم" subtitle="اطلاعات دستگاه مستقیماً از سیستم‌عامل خوانده می‌شود؛ بدون API هوش مصنوعی."/><div className="system-toolbar"><span className="local-badge"><i/> خواندن محلی اطلاعات</span><button className="subtle-btn" onClick={() => void refreshSystem()}><RefreshCw size={14}/> بروزرسانی اطلاعات</button></div>{info ? <><div className="metric-grid"><Metric icon={Cpu} label="پردازنده" value={info.cpu.model} detail={`${info.cpu.cores} هسته · ${info.cpu.speedMHz} MHz`}/><Metric icon={Activity} label="RAM استفاده‌شده" value={fmtBytes(info.memory.usedBytes)} detail={`${fmtBytes(info.memory.freeBytes)} آزاد از ${fmtBytes(info.memory.totalBytes)}`} progress={info.memory.usagePercent}/><Metric icon={Monitor} label="سیستم‌عامل" value={info.operatingSystem} detail={`${info.platform} · ${info.architecture}`}/><Metric icon={Zap} label="زمان روشن بودن دستگاه" value={fmtUptime(info.uptimeSeconds)} detail={`نسخه AKURA: ${info.appVersion}`}/></div><div className="panel details-panel"><h3>جزئیات دستگاه</h3><Detail label="نام دستگاه" value={info.hostname}/><Detail label="شناسه پردازش AKURA" value={String(info.process.pid)}/><Detail label="مصرف حافظه خود AKURA" value={fmtBytes(info.process.memoryUsageBytes)}/><Detail label="مدل پردازنده" value={info.cpu.model}/></div></> : <div className="panel empty-state">در حال دریافت اطلاعات سیستم…</div>}</div>}
        {page === "chat" && <div className="chat-page"><div className="chat-heading"><div className="chat-avatar"><Bot size={24}/></div><h1>دستیار هوشمند AKURA</h1><p>چت، دیباگ و کمک کدنویسی با مدل آنلاین یا محلی</p><span className="api-required">برای این بخش اتصال AI لازم است</span></div><div className="chat-messages">{messages.length === 0 ? <div className="chat-empty"><Code2 size={26}/><b>از کجا شروع کنیم؟</b><p>کدت رو بررسی کنیم، خطا رو دیباگ کنیم یا یک قابلیت جدید بسازیم.</p></div> : messages.map(m => <div className={`chat-message ${m.role}`} key={m.id}><b>{m.role === "user" ? "شما" : "AKURA"}</b><p>{m.content}</p>{m.provider && <small>{m.provider} · {m.model}</small>}</div>)}{busy && <div className="chat-message assistant">در حال پردازش…</div>}</div><form className="chat-composer" onSubmit={sendMessage}><textarea value={input} onChange={e => setInput(e.target.value)} onKeyDown={onKey} placeholder="پیامت رو بنویس… (Enter برای ارسال)" rows={2}/><button className="send-btn" disabled={!input.trim() || busy}><ChevronLeft size={18}/></button></form></div>}
        {page === "settings" && <div className="page-inner"><PageTitle title="تنظیمات" subtitle="مدیریت اتصال هوش مصنوعی و وضعیت برنامه."/><div className="panel settings-card"><div className="panel-title"><Bot size={18}/><b>ارائه‌دهندگان هوش مصنوعی</b></div><p>این اتصال فقط برای چت، دیباگ و دستیار کدنویسی استفاده می‌شود. ابزارهای محلی AKURA به API وابسته نیستند.</p>{models.length ? models.map(m => <div className="provider-row" key={m.id}><div><b>{m.name}</b><small>{m.provider} · {m.type === "local" ? "محلی" : "ابری"}</small></div><span className={m.available ? "state-on" : "state-off"}>{m.available ? "در دسترس" : "قطع"}</span></div>) : <div className="empty-state">هیچ مدل هوش مصنوعی پیکربندی نشده است.</div>}<button className="subtle-btn" onClick={() => void refreshModels()}><RefreshCw size={14}/> بررسی دوباره اتصال‌ها</button></div><div className="panel settings-card"><div className="panel-title"><ShieldCheck size={18}/><b>امنیت</b></div><p>عملیات حساس باید پیش از اجرا مجوز و تأیید صریح بگیرند. ترمینال آزاد و حذف خودکار فایل‌ها فعال نیستند.</p></div><div className="panel settings-card"><div className="panel-title"><Monitor size={18}/><b>درباره برنامه</b></div><Detail label="نسخه" value={info?.appVersion ?? "—"}/><Detail label="سیستم‌عامل" value={info?.operatingSystem ?? "—"}/><Detail label="معماری" value={info?.architecture ?? "—"}/></div></div>}
      </section>
    </main>
  </div>;
}
function PageTitle({title,subtitle}:{title:string;subtitle:string}) { return <div className="page-title"><div><h1>{title}</h1><p>{subtitle}</p></div></div>; }
function Metric({icon:Icon,label,value,detail,progress}:{icon:typeof Cpu;label:string;value:string;detail:string;progress?:number}) { return <div className="metric-card"><div className="metric-top"><span>{label}</span><Icon size={18}/></div><strong>{value}</strong><small>{detail}</small>{progress !== undefined && <div className="progress"><i style={{width:`${Math.min(100,Math.max(0,progress))}%`}}/></div>}</div>; }
function Tool({icon:Icon,title,desc,onClick}:{icon:typeof Folder;title:string;desc:string;onClick:()=>void}) { return <button className="tool-card" onClick={onClick}><span><Icon size={20}/></span><b>{title}</b><small>{desc}</small><ChevronLeft className="tool-arrow" size={16}/></button>; }
function Detail({label,value}:{label:string;value:string}) { return <div className="detail-row"><span>{label}</span><b>{value}</b></div>; }
