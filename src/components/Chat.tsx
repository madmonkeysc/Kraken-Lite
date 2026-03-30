import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { Send, StopCircle, User, Mic, MicOff, Paperclip, X, FileText, Image as ImageIcon } from 'lucide-react';
import type { Message, InferenceOptions } from '../types';

interface Attachment {
  name: string;
  type: string;
  content: string; 
  previewUrl?: string;
}

interface ChatProps {
  ollamaClient: any;
  selectedModel: string;
  initialMessages: Message[];
  systemPrompt: string;
  inferenceOptions: InferenceOptions;
  onMessagesUpdate?: (messages: Message[]) => void;
}

const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

export const Chat: React.FC<ChatProps> = ({ ollamaClient, selectedModel, initialMessages, systemPrompt, inferenceOptions, onMessagesUpdate }) => {
  const [messages, setMessages] = useState<Message[]>(
    initialMessages.length > 0 ? initialMessages : [
      { role: 'assistant', content: 'KRAKEN HUB ACTIVADO.\n\nPuedes ajustar mi temperatura y parámetros en el panel derecho (icono del cerebro).' }
    ]
  );
  
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (SpeechRec) {
      recognitionRef.current = new SpeechRec();
      recognitionRef.current.continuous = false;
      recognitionRef.current.lang = 'es-ES';
      recognitionRef.current.onresult = (e: any) => {
        const transcript = e.results[0][0].transcript;
        if (transcript) setInput(prev => (prev + ' ' + transcript).trim());
      };
      recognitionRef.current.onend = () => setIsListening(false);
    }
  }, []);

  const toggleListening = () => {
    if (isListening) { recognitionRef.current?.stop(); setIsListening(false); }
    else { try { recognitionRef.current?.start(); setIsListening(true); } catch(e){}}
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files; if (!files) return;
    Array.from(files).forEach(file => {
      const reader = new FileReader();
      const isImage = file.type.startsWith('image/');
      reader.onload = (event) => {
        const result = event.target?.result as string;
        setAttachments(prev => [...prev, {
          name: file.name, type: file.type,
          content: isImage ? result.split(',')[1] : result,
          previewUrl: isImage ? result : undefined
        }]);
      };
      if (isImage) reader.readAsDataURL(file); else reader.readAsText(file);
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  const removeAttachment = (index: number) => setAttachments(prev => prev.filter((_, i) => i !== index));
  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  useEffect(() => scrollToBottom(), [messages, isLoading, attachments]);
  useEffect(() => { if (onMessagesUpdate && messages.length > 1) onMessagesUpdate(messages); }, [messages]);

  const stopGenerating = () => { abortControllerRef.current?.abort(); setIsLoading(false); }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() && attachments.length === 0) return;
    if (!selectedModel || isLoading) return;

    if (isListening) { recognitionRef.current?.stop(); setIsListening(false); }

    const images = attachments.filter(a => a.type.startsWith('image/')).map(a => a.content);
    const files = attachments.filter(a => !a.type.startsWith('image/'));
    
    let finalContent = input;
    if (files.length > 0) {
      files.forEach(f => { finalContent = `[ARCHIVO ADJUNTO: ${f.name}]\nCONTENIDO:\n${f.content}\n---\n` + finalContent; });
    }

    const userMessage: Message = { role: 'user', content: finalContent, images: images.length > 0 ? images : undefined };
    setMessages(prev => [...prev, userMessage]);
    setInput(''); setAttachments([]); setIsLoading(true);
    setMessages(prev => [...prev, { role: 'assistant', content: '' }]);
    
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      const activeMsgs = messages.filter(m => !m.content.includes('KRAKEN HUB ACTIVADO.'));
      const chatMessages = [
        { role: 'system', content: systemPrompt },
        ...[...activeMsgs, userMessage]
      ];
      
      const response = await (ollamaClient as any).chat({
        model: selectedModel,
        messages: chatMessages,
        stream: true,
        options: {
          temperature: inferenceOptions.temperature,
          num_ctx: inferenceOptions.num_ctx,
          top_p: inferenceOptions.top_p,
          repeat_penalty: inferenceOptions.repeat_penalty
        }
      });

      for await (const chunk of response) {
        if (abortController.signal.aborted) break;
        setMessages(prev => {
          const newMsgs = [...prev];
          const last = newMsgs[newMsgs.length - 1];
          if (last.role === 'assistant') last.content += chunk.message.content;
          return newMsgs;
        });
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        setMessages(prev => {
          const n = [...prev];
          n[n.length-1].content += '\n\n🚨 Error de Conexión (Ollama Offline).';
          return n;
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%', position: 'relative', backgroundColor: '#FFFFFF' }}>
      <div style={{ flex: 1, overflowY: 'auto', padding: '3rem 12vw 12rem 12vw', display: 'flex', flexDirection: 'column', gap: '3rem' }}>
        {messages.map((msg, idx) => (
          <div key={idx} className="animate-fade-in" style={{ display: 'flex', gap: '20px', alignItems: 'flex-start' }}>
            <div style={{ 
              width: '40px', height: '40px', borderRadius: '50%', flexShrink: 0,
              backgroundColor: msg.role === 'assistant' ? '#F3F4F6' : '#FFFFFF',
              border: '1px solid #E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'
            }}>
              {msg.role === 'assistant' ? (
                 <img src="/kraken.png" alt="X" style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '6px', filter: 'invert(1)' }} />
              ) : ( <User size={20} color="#6B7280" /> )}
            </div>
            <div style={{ flex: 1, paddingTop: '4px' }}>
              {msg.images && msg.images.length > 0 && (
                <div style={{ display: 'flex', gap: '10px', marginBottom: '15px', flexWrap: 'wrap' }}>
                  {msg.images.map((img, i) => ( <img key={i} src={`data:image/jpeg;base64,${img}`} style={{ maxWidth: '200px', borderRadius: '12px', border: '1px solid #E5E7EB' }} /> ))}
                </div>
              )}
              <div className="markdown-body" style={{ color: '#000', fontSize: '1.05rem' }}>
                <ReactMarkdown>{msg.content}</ReactMarkdown>
              </div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} style={{ height: '40px' }} />
      </div>

      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '20px 10vw 40px 10vw', background: 'linear-gradient(to top, #FFF 80%, transparent)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {attachments.length > 0 && (
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', maxWidth: '800px', margin: '0 auto 10px auto', width: '100%' }}>
            {attachments.map((att, i) => (
              <div key={i} style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', backgroundColor: '#F3F4F6', borderRadius: '12px', border: '1px solid #E5E7EB' }}>
                {att.previewUrl ? <ImageIcon size={14} color="#2563EB" /> : <FileText size={14} color="#6B7280" />}
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#374151' }}>{att.name}</span>
                <button onClick={() => removeAttachment(i)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#9CA3AF', padding: '2px' }}> <X size={14} /> </button>
              </div>
            ))}
          </div>
        )}
        <form onSubmit={handleSubmit} style={{ display: 'flex', position: 'relative', width: '100%', maxWidth: '800px', margin: '0 auto', alignItems: 'center', gap: '10px' }}>
          <input type="file" multiple ref={fileInputRef} style={{ display: 'none' }} onChange={handleFileChange} />
          <button type="button" onClick={() => fileInputRef.current?.click()} className="btn-icon"> <Paperclip size={20} /> </button>
          <button type="button" onClick={toggleListening} className={`btn-icon ${isListening ? 'btn-icon-active' : ''}`}> {isListening ? <Mic size={20} className="animate-pulse" /> : <MicOff size={20} />} </button>
          <div style={{ position: 'relative', flex: 1 }}>
            <textarea className="glass-input" value={input} onChange={e => setInput(e.target.value)} disabled={isLoading || !selectedModel} placeholder={isListening ? "Escuchando..." : "Mensaje o referencia..."} rows={1} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(e); } }} style={{ width: '100%', padding: '16px 50px 16px 20px', borderRadius: '16px', color: '#000', outline: 'none', fontSize: '1rem', resize: 'none', transition: 'border 0.2s', lineHeight: '1.5' }} onInput={e => { e.currentTarget.style.height = 'auto'; e.currentTarget.style.height = `${Math.min(e.currentTarget.scrollHeight, 200)}px`; }} />
            {isLoading ? ( <button type="button" onClick={stopGenerating} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'none', color: '#EF4444', cursor: 'pointer' }}> <StopCircle size={20} /> </button>
            ) : ( <button type="submit" disabled={!input.trim() && attachments.length === 0} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'none', color: (input.trim() || attachments.length > 0) ? '#000' : '#D1D5DB', cursor: 'pointer' }}> <Send size={20} /> </button> )}
          </div>
        </form>
      </div>
    </div>
  );
};
