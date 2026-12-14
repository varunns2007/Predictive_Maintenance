import React, { useState } from 'react';
import { askAgenticAI } from '../../services/api';
import { Bot, Send, X, Sparkles } from 'lucide-react';

interface AgenticAIAssistantProps {
  onClose: () => void;
}

export const AgenticAIAssistant: React.FC<AgenticAIAssistantProps> = ({ onClose }) => {
  const [messages, setMessages] = useState<Array<{ sender: 'user' | 'ai'; text: string; structuredCards?: any[] }>>([
    {
      sender: 'ai',
      text: 'Hello Varun! I am the TwinSense Grounded Intelligence Assistant. Ask me about machine failure probabilities, SHAP fault drivers, production bottlenecks, What-If simulations, outcome verifications, contract rules, payment holds, or SHA-256 audit verification.',
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const samplePrompts = [
    "Which machine is most likely to fail?",
    "Why is the assembly machine degrading?",
    "How does this machine affect factory output?",
    "What happens if we perform maintenance now?",
    "Did the recommended maintenance action work?",
    "Which vendor invoices are on hold and why?",
  ];

  const handleSend = async (promptText?: string) => {
    const query = promptText || input;
    if (!query.trim()) return;

    const newMessages = [...messages, { sender: 'user' as const, text: query }];
    setMessages(newMessages);
    if (!promptText) setInput('');
    setLoading(true);

    try {
      const res = await askAgenticAI(query);
      setMessages([...newMessages, { sender: 'ai', text: res.answer, structuredCards: res.structuredCards }]);
    } catch (err) {
      setMessages([...newMessages, { sender: 'ai', text: 'Error executing retrieval query. Please ensure backend is running.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 w-full sm:w-[480px] bg-[#FFFDF7] border-l border-[#9FB2AC]/50 shadow-2xl z-50 flex flex-col text-[#2B0509]">
      {/* Header */}
      <div className="p-4 border-b border-[#7A1422] flex items-center justify-between bg-[#5D0D18] text-[#FFF9EB]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#FFF9EB] flex items-center justify-center shadow-md">
            <Bot className="w-5 h-5 text-[#5D0D18]" />
          </div>
          <div>
            <h2 className="text-sm font-black text-[#FFF9EB] flex items-center gap-1.5">
              TwinSense Grounded AI <Sparkles className="w-3.5 h-3.5 text-[#FFF9EB] animate-pulse" />
            </h2>
            <p className="text-[11px] text-[#9FB2AC] font-mono font-bold">Live Twin, ML, SimPy &amp; Audit Retrieval</p>
          </div>
        </div>
        <button onClick={onClose} className="p-1 text-[#FFF9EB] hover:opacity-80 rounded-xl">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Message History */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#FFF9EB]">
        {messages.map((m, idx) => (
          <div key={idx} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
            <div className={`max-w-[90%] p-3.5 rounded-2xl text-xs leading-relaxed font-semibold ${
              m.sender === 'user' 
                ? 'bg-[#5D0D18] text-[#FFF9EB] rounded-br-none shadow-md' 
                : 'bg-[#FFFDF7] text-[#2B0509] border border-[#9FB2AC]/40 rounded-bl-none shadow-sm'
            }`}>
              {m.text}
            </div>

            {/* Structured Card Items if present */}
            {m.structuredCards && m.structuredCards.length > 0 && (
              <div className="w-full mt-2 space-y-2">
                {m.structuredCards.map((card, cIdx) => (
                  <div key={cIdx} className="p-3 bg-[#FFFDF7] rounded-xl border border-[#9FB2AC]/40 text-xs space-y-1 shadow-sm">
                    <div className="font-extrabold text-[#5D0D18] flex items-center justify-between">
                      <span>{card.title}</span>
                      {card.severity && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[#5D0D18] text-[#FFF9EB] font-mono font-bold">
                          {card.severity}
                        </span>
                      )}
                    </div>
                    {card.reason && <div className="text-[#2B0509] text-[11px] font-medium">{card.reason}</div>}
                    {card.measured && (
                      <div className="text-[11px] text-[#5D0D18] font-bold">
                        Measured: <strong className="text-[#5D0D18]">{card.measured}</strong> | Limit: <span>{card.limit}</span>
                      </div>
                    )}
                    {card.time && <div className="text-[10px] font-mono text-[#5D0D18]/70 font-bold">{card.time}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-[#5D0D18] font-mono font-bold">
            <Bot className="w-4 h-4 animate-spin text-[#5D0D18]" /> Querying database retrieval pipeline...
          </div>
        )}
      </div>

      {/* Suggested Quick Prompts */}
      <div className="p-3 border-t border-[#9FB2AC]/30 bg-[#FFFDF7]">
        <div className="text-[10px] font-black text-[#5D0D18] uppercase tracking-wider mb-2">
          Suggested Queries
        </div>
        <div className="flex flex-wrap gap-1.5">
          {samplePrompts.map((prompt) => (
            <button
              key={prompt}
              onClick={() => handleSend(prompt)}
              className="text-[11px] px-2.5 py-1 rounded-xl bg-[#FFF9EB] hover:bg-[#FFFDF7] text-[#5D0D18] font-bold border border-[#9FB2AC]/40 hover:border-[#5D0D18] transition-all text-left truncate max-w-full"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Prompt Input Footer */}
      <div className="p-3 border-t border-[#9FB2AC]/30 flex items-center gap-2 bg-[#FFFDF7]">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Ask AI assistant about compliance, safe loads, or payment holds..."
          className="flex-1 px-3.5 py-2 bg-[#FFF9EB] border border-[#9FB2AC]/50 rounded-xl text-xs text-[#2B0509] font-medium placeholder:text-[#5D0D18]/50 focus:outline-none focus:border-[#5D0D18]"
        />
        <button
          onClick={() => handleSend()}
          className="p-2 rounded-xl bg-[#5D0D18] hover:bg-[#7A1422] text-[#FFF9EB] shadow-md transition-all"
        >
          <Send className="w-4 h-4 text-[#FFF9EB]" />
        </button>
      </div>
    </div>
  );
};
