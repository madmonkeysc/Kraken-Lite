import { useState, useEffect } from 'react'
import { Ollama } from 'ollama'
import { Chat } from './components/Chat'
import { 
  Menu, X, PlusCircle, MessageSquare, Brain, 
  Trash2, Download, CheckCircle2,
  Thermometer, Database
} from 'lucide-react'

const ollama = new Ollama({ host: 'http://localhost:11434' })

import type { Message, ChatSession, InferenceOptions } from './types'

export const GEMS = [
  { id: 'engineer', name: 'Software Engineer', prompt: 'Actúa como un Ingeniero de Software Senior. Responde con código limpio y directo.' },
  { id: 'creative', name: 'Creative Designer', prompt: 'Actúa como Director Creativo. Propon ideas sorprendentes y estéticas.' },
  { id: 'translator', name: 'Traductor / Lector', prompt: 'Traduce o resume textos técnicos con absoluta precisión.' },
  { id: 'raw', name: 'Raw Engine', prompt: 'IA Asistente útil y neutral.' }
];

function App() {
  const [models, setModels] = useState<string[]>([])
  const [selectedModel, setSelectedModel] = useState<string>('')
  const [isSidebarOpen, setIsSidebarOpen] = useState(true)
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(false)
  const [selectedGem, setSelectedGem] = useState<string>('engineer')
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  
  // INFERENCE OPTIONS STATE
  const [inferenceOptions, setInferenceOptions] = useState<InferenceOptions>({
    temperature: 0.7,
    num_ctx: 4096,
    top_p: 0.9,
    repeat_penalty: 1.1
  })

  // MODEL MANAGEMENT STATE
  const [pullModelName, setPullModelName] = useState('')
  const [isPulling, setIsPulling] = useState(false)
  const [pullProgress, setPullProgress] = useState(0)

  // Initialization
  useEffect(() => {
    try {
      const savedSessions = localStorage.getItem('kraken_sessions')
      if (savedSessions) setSessions(JSON.parse(savedSessions))
    } catch (e) { console.error("History fail") }
    
    try {
      const savedOptions = localStorage.getItem('kraken_options')
      if (savedOptions) setInferenceOptions(JSON.parse(savedOptions))
    } catch (e) { console.error("Options fail") }
    
    refreshModels()
  }, [])

  useEffect(() => {
    localStorage.setItem('kraken_sessions', JSON.stringify(sessions))
  }, [sessions])

  useEffect(() => {
    localStorage.setItem('kraken_options', JSON.stringify(inferenceOptions))
  }, [inferenceOptions])

  const refreshModels = async () => {
    try {
      const response = await ollama.list()
      const names = response.models.map(m => m.name)
      setModels(names)
      if (names.length > 0 && !selectedModel) setSelectedModel(names[0])
    } catch(e) {}
  }

  const handleDeleteModel = async (model: string) => {
    if (!confirm(`¿Borrar modelo ${model}?`)) return;
    try {
      await ollama.delete({ model })
      refreshModels()
    } catch(e) { alert("Error al borrar") }
  }

  const handlePullModel = async () => {
    if (!pullModelName.trim()) return;
    setIsPulling(true);
    setPullProgress(0);
    try {
      const stream = await ollama.pull({ model: pullModelName, stream: true })
      for await (const part of stream) {
        if (part.total) {
          const percent = Math.round((part.completed / part.total) * 100)
          setPullProgress(percent)
        }
      }
      setPullModelName('')
      refreshModels()
      alert("Modelo descargado con éxito.")
    } catch(e) { alert("Error al descargar: Verifical el nombre del modelo.") }
    finally { setIsPulling(false); setPullProgress(0); }
  }

  const handleNewChat = () => { setActiveSessionId(null); if (window.innerWidth < 768) setIsSidebarOpen(false); }

  const handleUpdateSession = (messages: Message[]) => {
    if (!activeSessionId) {
      const newId = Date.now().toString()
      const title = messages.find(m => m.role === 'user')?.content.substring(0, 24) || 'Nueva Conversación'
      setSessions(prev => [{ id: newId, title, updatedAt: Date.now(), messages }, ...prev])
      setActiveSessionId(newId)
    } else {
      setSessions(prev => prev.map(s => s.id === activeSessionId ? { ...s, messages, updatedAt: Date.now() } : s).sort((a,b) => b.updatedAt - a.updatedAt))
    }
  }

  const activeMessages = activeSessionId ? sessions.find(s => s.id === activeSessionId)?.messages || [] : []
  const activeGemData = GEMS.find(g => g.id === selectedGem) || GEMS[0]

  return (
    <div style={{ display: 'flex', height: '100vh', width: '100vw', backgroundColor: '#FFFFFF', color: '#000000', overflow: 'hidden' }}>
      
      {/* 1. LEFT SIDEBAR (HISTORY & GEMS) */}
      <aside className="glass-panel" style={{ 
        width: isSidebarOpen ? '280px' : '0', minWidth: isSidebarOpen ? '280px' : '0',
        transition: 'all 0.3s ease', overflow: 'hidden', display: 'flex', flexDirection: 'column', backgroundColor: '#F9FAFB'
      }}>
        <div style={{ padding: '30px 20px', borderBottom: '1px solid #E5E7EB' }}>
          <img src="/kraken.png" alt="Logo" style={{ width: '140px', filter: 'invert(1)' }} />
        </div>
        
        <div style={{ padding: '20px' }}>
          <button onClick={handleNewChat} className="btn-icon" style={{ backgroundColor: '#000', color: '#FFF', width: '100%', gap: '8px', padding: '12px', fontWeight: 600 }}>
            <PlusCircle size={16} /> Nuevo Chat
          </button>
        </div>

        <div style={{ padding: '10px 20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <label style={{ fontSize: '0.65rem', color: '#9CA3AF', fontWeight: 800 }}>GEMA ACTIVA</label>
          <select value={selectedGem} onChange={e => setSelectedGem(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #E5E7EB', outline: 'none', cursor: 'pointer' }}>
            {GEMS.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '10px 12px' }}>
          {sessions.map(s => (
            <div key={s.id} onClick={() => setActiveSessionId(s.id)} style={{ padding: '10px', borderRadius: '6px', backgroundColor: activeSessionId === s.id ? '#E5E7EB' : 'transparent', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MessageSquare size={14} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.title}</span>
            </div>
          ))}
        </div>
      </aside>

      {/* 2. MAIN CHAT AREA */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, position: 'relative' }}>
        <header style={{ height: '64px', borderBottom: '1px solid #E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', backgroundColor: '#FFF' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
             {!isSidebarOpen && <Menu size={20} cursor="pointer" onClick={() => setIsSidebarOpen(true)} />}
             <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>{activeGemData.name}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* MODEL SELECTOR IN HEADER */}
            <select value={selectedModel} onChange={e => setSelectedModel(e.target.value)} style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #E5E7EB', fontSize: '0.8rem' }}>
              {models.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            <button onClick={() => setIsRightPanelOpen(!isRightPanelOpen)} className="btn-icon" style={{ backgroundColor: isRightPanelOpen ? '#F3F4F6' : 'transparent' }}>
              <Brain size={20} color={isRightPanelOpen ? '#000' : '#6B7280'} />
            </button>
          </div>
        </header>

        <div style={{ flex: 1, overflow: 'hidden' }}>
          <Chat 
            ollamaClient={ollama} 
            selectedModel={selectedModel} 
            initialMessages={activeMessages}
            systemPrompt={activeGemData.prompt}
            inferenceOptions={inferenceOptions}
            onMessagesUpdate={handleUpdateSession}
          />
        </div>
      </main>

      {/* 3. RIGHT PANEL (KRAKEN HUB) */}
      <aside className="glass-panel" style={{ 
        width: isRightPanelOpen ? '320px' : '0', minWidth: isRightPanelOpen ? '320px' : '0',
        transition: 'all 0.3s ease', overflow: 'hidden', display: 'flex', flexDirection: 'column', backgroundColor: '#F9FAFB', borderLeft: '1px solid #E5E7EB'
      }}>
        <div style={{ padding: '24px', flex: 1, overflowY: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800 }}>KRAKEN HUB</h2>
            <X size={20} cursor="pointer" onClick={() => setIsRightPanelOpen(false)} />
          </div>

          {/* SECTION: PARAMETERS */}
          <section style={{ marginBottom: '32px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <Thermometer size={16} color="#2563EB" />
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Parámetros de Inferencia</label>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '8px' }}>
                  <span>Temperatura</span>
                  <span style={{ fontWeight: 700 }}>{inferenceOptions.temperature}</span>
                </div>
                <input type="range" min="0" max="1" step="0.1" value={inferenceOptions.temperature} 
                  onChange={e => setInferenceOptions({...inferenceOptions, temperature: parseFloat(e.target.value)})}
                  style={{ width: '100%', accentColor: '#000' }} 
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '8px' }}>
                  <span>Contexto (Tokens)</span>
                  <span style={{ fontWeight: 700 }}>{inferenceOptions.num_ctx}</span>
                </div>
                <select value={inferenceOptions.num_ctx} onChange={e => setInferenceOptions({...inferenceOptions, num_ctx: parseInt(e.target.value)})}
                  style={{ width: '100%', padding: '6px', borderRadius: '4px', border: '1px solid #E5E7EB' }}>
                  <option value="2048">2048 (Ligero)</option>
                  <option value="4096">4096 (Estándar)</option>
                  <option value="8192">8192 (Largo)</option>
                  <option value="32768">32K (Crítico)</option>
                </select>
              </div>
            </div>
          </section>

          {/* SECTION: MODEL DOWNLOADER */}
          <section style={{ marginBottom: '32px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <Download size={16} color="#2563EB" />
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Descargar Modelos</label>
            </div>
            <div style={{ position: 'relative' }}>
              <input type="text" placeholder="Ej: llama3.1" value={pullModelName} onChange={e => setPullModelName(e.target.value)} disabled={isPulling}
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #E5E7EB', outline: 'none', fontSize: '0.85rem' }} />
              <button onClick={handlePullModel} disabled={isPulling} style={{ position: 'absolute', right: '5px', top: '5px', bottom: '5px', border: 'none', backgroundColor: '#000', color:'#FFF', borderRadius: '6px', padding: '0 10px', cursor: 'pointer' }}>
                {isPulling ? <div className="animate-spin" style={{ width: 14, height: 14, border: '2px solid #FFF', borderTopColor: 'transparent', borderRadius: '50%' }} /> : <Download size={14} />}
              </button>
            </div>
            {isPulling && (
              <div style={{ marginTop: '10px' }}>
                <div style={{ height: '4px', width: '100%', backgroundColor: '#E5E7EB', borderRadius: '2px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${pullProgress}%`, backgroundColor: '#000', transition: 'width 0.3s' }} />
                </div>
                <small style={{ fontSize: '0.65rem', color: '#6B7280' }}>Descargando: {pullProgress}%</small>
              </div>
            )}
          </section>

          {/* SECTION: INVENTORY */}
          <section>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <Database size={16} color="#2563EB" />
              <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Modelos Instalados</label>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {models.map(m => (
                <div key={m} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px', backgroundColor: '#FFF', border: '1px solid #E5E7EB', borderRadius: '8px' }}>
                   <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem' }}>
                     <CheckCircle2 size={14} color="#10B981" />
                     {m}
                   </div>
                   <Trash2 size={14} color="#EF4444" cursor="pointer" onClick={() => handleDeleteModel(m)} />
                </div>
              ))}
            </div>
          </section>
        </div>
      </aside>
    </div>
  )
}

export default App
