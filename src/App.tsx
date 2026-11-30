import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Activity, ArrowUp, Bot, ChevronDown, Command, Cpu, FolderOpen, Menu, MessageSquare, Plus, Search, Settings2, ShieldCheck, Sparkles, X, Zap } from "lucide-react";

type Message = { id: string; role: "user" | "assistant"; content: string; provider?: string; model?: string; timestamp: number };
type Model = { id: string; name: string; provider: string; type: "cloud" | "local"; available: boolean };
const starters = [
  ["Plan my day", "Turn a messy to-do list into a clear plan."],
  ["Explain something", "Break down a difficult topic step by step."],
  ["Help me code", "Debug, refactor, or build something new."],
] as const;
const makeId = () => globalThis.crypto?.randomUUID?.() ?? String(Date.now() + Math.random());

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [models, setModels] = useState<Model[]>([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [version, setVersion] = useState("dev");
  const [platform, setPlatform] = useState("Desktop");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [modelMenu, setModelMenu] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [systemInfo, setSystemInfo] = useState<{ platform: string; architecture: string } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([
      window.akura.app.getVersion().catch(() => "dev"),
      window.akura.system.getInfo().catch(() => null),
      window.akura.ai.getModels().catch(() => [] as Model[]),
    ]).then(([appVersion, info, found]) => {
      if (!alive) return;
      setVersion(appVersion);
      const sys = info as { platform?: string; architecture?: string } | null;
      if (sys) {
        setPlatform(sys.platform ?? "Desktop");
        setSystemInfo({ platform: sys.platform ?? "Unknown", architecture: sys.architecture ?? "Unknown" });
      }
      const list = Array.isArray(found) ? found as Model[] : [];
      setModels(list);
      setSelectedModel(list.find((item) => item.available)?.id ?? "");
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const selected = useMemo(() => models.find((item) => item.id === selectedModel), [models, selectedModel]);

  async function send(text = input): Promise<void> {
    const content = text.trim();
    if (!content || busy) return;
    setMessages((old) => [...old, { id: makeId(), role: "user", content, timestamp: Date.now() }]);
    setInput("");
    setBusy(true);
    try {
      const raw = await window.akura.ai.sendMessage(content, selectedModel || undefined);
      const result = raw as { success?: boolean; content?: string; provider?: string; model?: string; error?: string };
      if (!result?.success || !result.content) throw new Error(result?.error || "No AI provider responded. Check your .env settings or local Ollama service.");
      setMessages((old) => [...old, { id: makeId(), role: "assistant", content: result.content!, provider: result.provider, model: result.model, timestamp: Date.now() }]);
    } catch (error) {
      setMessages((old) => [...old, { id: makeId(), role: "assistant", content: `I couldn't complete that request.\n\n${error instanceof Error ? error.message : "Unknown error"}`, timestamp: Date.now() }]);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); void send(); }
  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void send(); }
  }
  async function refreshModels() {
    const found = await window.akura.ai.getModels().catch(() => [] as Model[]);
    const list = found as Model[];
    setModels(list);
    setSelectedModel(list.find((item) => item.available)?.id ?? "");
  }

  return <div className="app-shell">
    <aside className={`sidebar ${sidebarOpen ? "" : "collapsed"}`}>
      <div className="brand-row"><div className="brand-mark">A</div>{sidebarOpen && <div className="brand-copy"><b>AKURA</b><small>PERSONAL INTELLIGENCE</small></div>}<button className="icon-btn push" onClick={() => setSidebarOpen((v) => !v)} aria-label="Toggle sidebar"><Menu size={17}/></button></div>
      <button className="new-chat" onClick={() => { setMessages([]); setInput(""); }}><Plus size={17}/>{sidebarOpen && "New conversation"}</button>
      {sidebarOpen && <><div className="section-label">WORKSPACE</div><button className="nav-item active"><MessageSquare size={16}/>Chat</button><button className="nav-item" onClick={() => setSettingsOpen(true)}><Settings2 size={16}/>Settings</button><button className="nav-item" onClick={() => void window.akura.files.selectFile()}><FolderOpen size={16}/>Files</button><div className="side-spacer"/><div className="system-card"><span className="online-dot"/><div><b>System nominal</b><small>{platform} · v{version}</small></div></div><div className="profile"><div className="profile-avatar">A</div><div><b>Local workspace</b><small>Personal instance</small></div></div></>}
    </aside>
    <main className="main-panel">
      <header className="topbar"><div className="crumb">Workspace <span>/</span> <b>Chat</b></div><div className="top-actions"><div className="connection"><i className={models.some((m) => m.available) ? "online-dot" : "offline-dot"}/>{models.some((m) => m.available) ? "Systems online" : "Offline mode"}</div><button className="icon-btn" onClick={() => inputRef.current?.focus()} aria-label="Focus chat"><Search size={17}/></button><button className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Settings"><Settings2 size={17}/></button></div></header>
      <section className="chat-area" ref={listRef}>
        {messages.length === 0 ? <div className="welcome">
          <div className="eyebrow"><i/> YOUR INTELLIGENCE, AMPLIFIED <i/></div><div className="emblem"><div><Sparkles size={25}/></div></div>
          <h1>Think beyond<br/><span>the ordinary.</span></h1>
          <p>A quieter kind of powerful. Ask, create, explore —<br/> AKURA is ready to work alongside you.</p>
          <div className="starter-grid">{starters.map(([title, desc], index) => <button className="starter" key={title} onClick={() => void send(index === 0 ? "Help me plan my day." : index === 1 ? "Explain a topic to me step by step." : "Help me with a coding task.")}><span>{index === 0 ? <Activity size={17}/> : index === 1 ? <Sparkles size={17}/> : <Command size={17}/>}</span><b>{title}</b><small>{desc}</small><ArrowUp className="starter-arrow" size={14}/></button>)}</div>
        </div> : <div className="messages"><div className="date-divider">TODAY</div>{messages.map((message) => <article className={`message ${message.role}`} key={message.id}><div className="message-avatar">{message.role === "assistant" ? <Sparkles size={16}/> : "Y"}</div><div className="message-main"><div className="message-meta"><b>{message.role === "assistant" ? "AKURA" : "YOU"}</b><time>{new Date(message.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time></div><div className="message-content">{message.content}</div>{message.provider && <small className="source-label">{message.provider}{message.model ? ` · ${message.model}` : ""}</small>}</div></article>)}{busy && <div className="message assistant"><div className="message-avatar"><Sparkles size={16}/></div><div className="message-main"><b className="thinking">AKURA · THINKING</b><div className="dots"><i/><i/><i/></div></div></div>}</div>}
      </section>
      <footer className="composer-wrap"><div className="composer-box"><form onSubmit={submit}><textarea ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={keyDown} placeholder="Message AKURA..." rows={1} disabled={busy}/><div className="composer-tools"><div className="tool-left"><button type="button" className="tool-btn" onClick={() => void window.akura.files.selectFile()} title="Attach file"><Plus size={17}/></button><div className="model-wrap"><button type="button" className="model-picker" onClick={() => setModelMenu((v) => !v)}><i className="online-dot"/>{selected?.name ?? "Auto model"}<ChevronDown size={13}/></button>{modelMenu && <div className="model-menu">{models.length === 0 && <small>No providers configured</small>}{models.map((model) => <button type="button" key={model.id} disabled={!model.available} onClick={() => { setSelectedModel(model.id); setModelMenu(false); }}><i className={model.available ? "online-dot" : "offline-dot"}/><span>{model.name}<small>{model.provider} · {model.type}</small></span></button>)}</div>}</div></div><div className="tool-right"><span>SHIFT + ENTER FOR NEW LINE</span><button className="send-btn" type="submit" disabled={!input.trim() || busy}><ArrowUp size={17}/></button></div></div></form></div><div className="disclaimer"><ShieldCheck size={12}/> Cloud providers may process messages externally. AKURA can make mistakes.</div></footer>
    </main>
    {settingsOpen && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSettingsOpen(false); }}><section className="settings-modal"><header><div><small>PREFERENCES</small><h2>System settings</h2></div><button className="icon-btn" onClick={() => setSettingsOpen(false)}><X size={18}/></button></header><h3><Cpu size={15}/> Runtime</h3><div className="setting-row"><span>Application version</span><b>v{version}</b></div><div className="setting-row"><span>Platform</span><b>{systemInfo?.platform ?? platform} · {systemInfo?.architecture ?? ""}</b></div><h3><Zap size={15}/> AI providers</h3>{models.length === 0 ? <p className="empty-note">No provider is configured. Add a cloud API key to your local .env file or start Ollama.</p> : models.map((model) => <div className="setting-row" key={model.id}><span>{model.name}<small>{model.provider} · {model.type}</small></span><b className={model.available ? "available" : ""}>{model.available ? "Available" : "Unavailable"}</b></div>)}<button className="refresh" onClick={() => void refreshModels()}><Activity size={14}/> Refresh provider status</button><p className="security-note"><ShieldCheck size={15}/> Sensitive desktop actions remain disabled until explicit permission and confirmation controls are implemented.</p></section></div>}
  </div>;
}
