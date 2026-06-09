'use client';

import { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Sparkles, ChevronDown } from 'lucide-react';
import { useAgentCommand } from '../hooks/useAgentCommand';
import clsx from 'clsx';

const SUGGESTIONS = [
  'Show me high-scoring leads from the last 7 days',
  'Screen resumes for React Developer role',
  'Which projects are delayed?',
  'Show overdue invoices',
  'Onboard a new client and staff their project',
  'Help',
];

export default function ChatInterface() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const { sendCommand, loading, history, clearHistory } = useAgentCommand();
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history]);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    const msg = input.trim();
    setInput('');
    try { await sendCommand(msg); } catch (e) { /* handled in hook */ }
  };

  const handleSuggestion = (s) => {
    setInput(s);
    inputRef.current?.focus();
  };

  const renderResult = (data) => {
    if (!data) return null;
    if (data.type === 'table' && data.data) {
      const keys = Object.keys(data.data[0] || {});
      return (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr>{keys.map(k => <th key={k} className="text-left px-2 py-1 text-brand-400 font-medium border-b border-slate-700/50">{k}</th>)}</tr></thead>
            <tbody>{data.data.slice(0, 5).map((row, i) => (
              <tr key={i} className="border-b border-slate-800/30">{keys.map(k => <td key={k} className="px-2 py-1 text-slate-300">{String(row[k])}</td>)}</tr>
            ))}</tbody>
          </table>
          {data.data.length > 5 && <p className="text-xs text-slate-500 mt-1">+{data.data.length - 5} more...</p>}
        </div>
      );
    }
    if (data.type === 'email_draft' && data.email) {
      return (
        <div className="mt-2 p-3 rounded-lg bg-brand-500/10 border border-brand-500/20">
          <p className="text-xs text-brand-400 font-medium">📧 {data.email.subject}</p>
          <p className="text-xs text-slate-400 mt-1 line-clamp-3" dangerouslySetInnerHTML={{ __html: data.email.body?.substring(0, 200) + '...' }} />
        </div>
      );
    }
    if (data.type === 'workflow' && data.steps) {
      return (
        <div className="mt-2 space-y-1">
          {data.steps.map((s, i) => (
            <div key={i} className="flex items-start gap-2 text-xs">
              <span className="w-5 h-5 rounded-full gradient-bg text-white flex items-center justify-center flex-shrink-0 text-[10px] font-bold">{s.step}</span>
              <div><span className="badge-blue text-[10px] mr-1">{s.module}</span><span className="text-slate-300">{s.action}</span></div>
            </div>
          ))}
        </div>
      );
    }
    if (data.suggestions) {
      return (
        <div className="mt-2 flex flex-wrap gap-1">
          {data.suggestions.map((s, i) => (
            <button key={i} onClick={() => handleSuggestion(s)} className="text-[10px] px-2 py-1 rounded-full bg-brand-500/10 text-brand-400 hover:bg-brand-500/20 transition-colors">{s}</button>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <>
      {/* Floating Button */}
      {!isOpen && (
        <button
          id="chat-toggle"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-2xl gradient-bg text-white shadow-2xl shadow-brand-500/40 flex items-center justify-center hover:scale-110 active:scale-95 transition-all duration-200 animate-glow"
        >
          <MessageCircle className="w-6 h-6" />
        </button>
      )}

      {/* Chat Panel */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 z-50 w-[420px] h-[600px] max-h-[80vh] glass-card flex flex-col animate-slide-up shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700/30 gradient-bg rounded-t-2xl">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-white" />
              <div>
                <h3 className="text-sm font-bold text-white">UniFlow AI Agent</h3>
                <p className="text-[10px] text-white/70">Ask me anything about your business</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={clearHistory} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors text-white/70 hover:text-white text-xs">Clear</button>
              <button onClick={() => setIsOpen(false)} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors text-white/70 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {history.length === 0 && (
              <div className="text-center py-8">
                <Sparkles className="w-10 h-10 text-brand-400 mx-auto mb-3 animate-pulse-slow" />
                <p className="text-sm text-slate-400 mb-4">What can I help you with?</p>
                <div className="space-y-2">
                  {SUGGESTIONS.slice(0, 4).map((s, i) => (
                    <button key={i} onClick={() => handleSuggestion(s)} className="block w-full text-left text-xs px-3 py-2 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 text-slate-300 hover:text-slate-100 transition-colors">💡 {s}</button>
                  ))}
                </div>
              </div>
            )}

            {history.map((msg, i) => (
              <div key={i} className={clsx('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div className={clsx(
                  'max-w-[85%] px-4 py-2.5 rounded-2xl text-sm',
                  msg.role === 'user'
                    ? 'gradient-bg text-white rounded-br-md'
                    : msg.error
                      ? 'bg-red-900/20 border border-red-800/30 text-red-300 rounded-bl-md'
                      : 'bg-slate-800/70 text-slate-200 rounded-bl-md border border-slate-700/30'
                )}>
                  <p className="whitespace-pre-wrap text-xs leading-relaxed">{msg.content}</p>
                  {msg.data && renderResult(msg.data)}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-slate-800/70 px-4 py-3 rounded-2xl rounded-bl-md border border-slate-700/30">
                  <div className="flex gap-1.5">
                    <span className="typing-dot w-2 h-2 rounded-full bg-brand-400"></span>
                    <span className="typing-dot w-2 h-2 rounded-full bg-brand-400"></span>
                    <span className="typing-dot w-2 h-2 rounded-full bg-brand-400"></span>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t border-slate-700/30">
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                id="chat-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Type a command..."
                className="flex-1 px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500/50"
                disabled={loading}
              />
              <button
                id="chat-send"
                onClick={handleSend}
                disabled={loading || !input.trim()}
                className="p-2.5 rounded-xl gradient-bg text-white disabled:opacity-50 hover:scale-105 active:scale-95 transition-all"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
