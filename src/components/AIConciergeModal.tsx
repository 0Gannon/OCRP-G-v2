import React, { useState, useRef, useEffect } from 'react';
import { 
  X, 
  Sparkles, 
  Send, 
  Bot, 
  User, 
  MapPin, 
  Star, 
  ArrowRight, 
  Compass, 
  Waves,
  Sun,
  Fish,
  ThumbsUp,
  RefreshCw
} from 'lucide-react';
import { Property } from '../types';
import { askAIConcierge } from '../services/api';

interface AIConciergeModalProps {
  onClose: () => void;
  availableProperties: Property[];
  onSelectProperty: (property: Property) => void;
}

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  content: string;
  suggestedPropertyIds?: string[];
  timestamp: string;
}

export const AIConciergeModal: React.FC<AIConciergeModalProps> = ({
  onClose,
  availableProperties,
  onSelectProperty,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init-1',
      role: 'assistant',
      content: `Ahoy! I'm Salty Sandy, your local Ocean City vacation concierge. 🌊
Whether you're dreaming of sunrise balcony views over the Boardwalk, a bayfront haven with a private boat slip, or a peaceful family high-rise near Northside Park, I know every corner of Ocean City, MD and coastal Delmarva!

How can I help plan your ideal getaway? Tell me your group size, travel vibe, or preferred amenities!`,
      timestamp: 'Just now',
    },
  ]);

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const samplePrompts = [
    'Oceanfront condo for family of 6 near Boardwalk',
    'Pet-friendly house with a private boat dock in West OC',
    'Romantic weekend getaway with hot tub & sunset views',
    'Quietest beach area for kids with indoor pool',
    'Best crab shacks & Orange Crushes near our rentals',
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleSend = async (textToSend?: string) => {
    const text = textToSend || input;
    if (!text.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const chatHistory = [...messages, userMessage].map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        content: m.content,
      }));

      const reply = await askAIConcierge(chatHistory, availableProperties);

      // Extract matching property IDs mentioned or relevant in reply
      const lowerReply = reply.toLowerCase();
      const matchedIds: string[] = [];

      availableProperties.forEach((p) => {
        if (
          lowerReply.includes(p.name.toLowerCase()) || 
          (lowerReply.includes('boardwalk') && p.neighborhood === 'Downtown Boardwalk') ||
          (lowerReply.includes('boat') && p.type === 'Marina Canal Villa') ||
          (lowerReply.includes('carousel') && p.id === 'prop-2')
        ) {
          if (!matchedIds.includes(p.id)) {
            matchedIds.push(p.id);
          }
        }
      });

      const assistantMessage: ChatMessage = {
        id: `msg-${Date.now() + 1}`,
        role: 'assistant',
        content: reply,
        suggestedPropertyIds: matchedIds.slice(0, 2),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      console.error('Failed to get concierge response:', err);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now() + 1}`,
          role: 'assistant',
          content: "Ocean City is calling! I've loaded our top recommendations above. Feel free to explore our direct oceanfront condos or filter by your travel dates.",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-950/70 backdrop-blur-md flex justify-end animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-xl h-full shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-teal-700 via-teal-800 to-sky-900 text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-amber-300 shadow-xs">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-extrabold text-base text-white tracking-tight">Salty Sandy</h2>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full">
                  AI Beach Concierge
                </span>
              </div>
              <p className="text-[11px] text-teal-200">
                Ocean City, MD Local Expert & Booking Guide
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/70">
          {messages.map((msg) => {
            const isBot = msg.role === 'assistant';
            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isBot ? 'items-start' : 'items-end flex-row-reverse'}`}
              >
                {/* Avatar */}
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    isBot
                      ? 'bg-gradient-to-br from-teal-600 to-sky-700 text-white shadow-xs'
                      : 'bg-slate-800 text-white'
                  }`}
                >
                  {isBot ? <Sparkles className="w-4 h-4 text-amber-300" /> : <User className="w-4 h-4" />}
                </div>

                {/* Bubble */}
                <div className={`max-w-[85%] space-y-3`}>
                  <div
                    className={`p-4 rounded-3xl text-xs sm:text-sm leading-relaxed shadow-xs ${
                      isBot
                        ? 'bg-white text-slate-800 border border-slate-200/90 rounded-tl-xs whitespace-pre-line'
                        : 'bg-teal-600 text-white rounded-tr-xs'
                    }`}
                  >
                    {msg.content}
                  </div>

                  {/* Render suggested property mini-cards inside bot message */}
                  {isBot && msg.suggestedPropertyIds && msg.suggestedPropertyIds.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <span className="text-[11px] font-bold text-teal-800 uppercase tracking-wider block">
                        Matching Ocean City Rentals:
                      </span>
                      {msg.suggestedPropertyIds.map((propId) => {
                        const prop = availableProperties.find((p) => p.id === propId);
                        if (!prop) return null;
                        return (
                          <div
                            key={prop.id}
                            onClick={() => {
                              onSelectProperty(prop);
                              onClose();
                            }}
                            className="group flex items-center gap-3 p-2.5 bg-white rounded-2xl border border-teal-200 hover:border-teal-500 hover:shadow-md transition-all cursor-pointer"
                          >
                            <img
                              src={prop.images[0]?.url}
                              alt={prop.name}
                              className="w-14 h-14 rounded-xl object-cover shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <span className="text-[10px] font-bold text-teal-600 uppercase">
                                {prop.neighborhood}
                              </span>
                              <h4 className="text-xs font-bold text-slate-900 group-hover:text-teal-700 truncate">
                                {prop.name}
                              </h4>
                              <div className="flex items-center justify-between text-[11px] text-slate-500 mt-0.5">
                                <span>${prop.pricePerNight}/night</span>
                                <span className="font-semibold text-teal-700 flex items-center gap-0.5">
                                  View Details <ArrowRight className="w-3 h-3" />
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <span className="text-[10px] text-slate-400 block px-1">
                    {msg.timestamp}
                  </span>
                </div>
              </div>
            );
          })}

          {isLoading && (
            <div className="flex items-center gap-2 text-slate-500 text-xs p-3 bg-white rounded-2xl w-fit border border-slate-200 shadow-2xs">
              <Sparkles className="w-4 h-4 text-teal-600 animate-spin" />
              <span>Salty Sandy is exploring Ocean City listings & local tips...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Suggestion Chips */}
        <div className="px-4 py-2 border-t border-slate-200/80 bg-slate-50 overflow-x-auto flex gap-1.5 shrink-0">
          {samplePrompts.map((p, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(p)}
              disabled={isLoading}
              className="px-2.5 py-1 rounded-full bg-white hover:bg-teal-50 border border-slate-200 text-slate-700 hover:text-teal-900 text-[11px] font-medium whitespace-nowrap transition-colors shrink-0"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 sm:p-4 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything about Ocean City rentals, areas, or local secrets..."
            className="flex-1 px-4 py-3 rounded-2xl bg-slate-100 border border-slate-200 text-xs sm:text-sm font-medium focus:ring-2 focus:ring-teal-500 focus:bg-white focus:outline-hidden"
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className={`p-3 rounded-2xl font-bold transition-all ${
              !input.trim() || isLoading
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                : 'bg-teal-600 hover:bg-teal-700 text-white shadow-md shadow-teal-600/30 active:scale-95'
            }`}
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
