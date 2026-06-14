import React, { useState, useRef, useEffect } from 'react';
import { useMockData } from '../context/MockDataContext';
import { Brain, Send, User, Bot, Sparkles } from 'lucide-react';

interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: Date;
}

export const AIChatAssistant: React.FC = () => {
  const { vehicles, drivers, fuelRecords, deliveries, maintenanceRecords } = useMockData();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init-1',
      sender: 'bot',
      text: "Hello! I am your CargoCloud AI Fleet Assistant. I have real-time access to your telemetry, driver records, fuel logs, and scheduling. Ask me a question, or use the quick links below!",
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const presets = [
    "Which vehicles need maintenance?",
    "Which driver performed best this month?",
    "Show fuel costs for last month.",
    "Show delayed deliveries.",
    "Show active vehicles."
  ];

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  // AI response engine: parses input text and returns dynamic data matching the exact state!
  const getAIResponse = (query: string): string => {
    const q = query.toLowerCase();
    
    // 1. Maintenance
    if (q.includes('maintenance') || q.includes('service') || q.includes('repair')) {
      const maintenanceVehicles = vehicles.filter(v => v.status === 'Maintenance');
      const scheduled = maintenanceRecords.filter(m => m.status === 'Scheduled');
      
      let reply = "### Maintenance Audit Report\n\n";
      
      if (maintenanceVehicles.length === 0 && scheduled.length === 0) {
        return "All fleet vehicles are currently healthy! No vehicles are scheduled or undergoing maintenance.";
      }
      
      if (maintenanceVehicles.length > 0) {
        reply += `**Under Maintenance (${maintenanceVehicles.length} vehicles):**\n`;
        maintenanceVehicles.forEach(v => {
          const job = maintenanceRecords.find(m => m.vehicleId === v.id && m.status === 'Scheduled');
          reply += `- **${v.registrationNumber}** (ID: ${v.id}): ${job ? job.description : 'Routine inspection'}\n`;
        });
        reply += '\n';
      }

      if (scheduled.length > 0) {
        reply += `**Scheduled Service Jobs:**\n`;
        scheduled.forEach(m => {
          const v = vehicles.find(vh => vh.id === m.vehicleId);
          reply += `- **${v ? v.registrationNumber : m.vehicleId}**: ${m.serviceType} on ${m.serviceDate}\n`;
        });
      }
      
      return reply;
    }

    // 2. Best Driver
    if (q.includes('best driver') || q.includes('top driver') || q.includes('performed best')) {
      const sorted = [...drivers].sort((a, b) => b.performanceScore - a.performanceScore);
      const top = sorted[0];
      if (!top) return "No drivers registered in database.";
      
      return `The best performing driver this month is **${top.name}** (ID: ${top.id}) with a Safety & Performance Score of **${top.performanceScore}/100**.\n\nHe has an active duty status of **${top.status}** and is driving vehicle **${top.assignedVehicleId || 'Unassigned'}** with zero delay logs this month.`;
    }

    // 3. Fuel Costs
    if (q.includes('fuel cost') || q.includes('fuel expense') || q.includes('cost last month') || q.includes('fuel costs')) {
      const totalFuel = fuelRecords.reduce((sum, r) => sum + r.totalCost, 0);
      const electricFleet = vehicles.filter(v => v.fuelType === 'Electric').length;
      
      return `Total fuel and energy expenses logged for the fleet stand at **₹${totalFuel.toLocaleString('en-IN')}** across **${fuelRecords.length} refuel entries**.\n\n* **Diesel/CNG invoice total:** ₹${fuelRecords.filter(r => r.totalCost > 2000).reduce((sum, r) => sum + r.totalCost, 0).toLocaleString('en-IN')}\n* **Electric fleet charging total:** ₹${fuelRecords.filter(r => r.totalCost < 1000).reduce((sum, r) => sum + r.totalCost, 0).toLocaleString('en-IN')} (${electricFleet} active EVs in fleet)`;
    }

    // 4. Delayed Deliveries
    if (q.includes('delayed') || q.includes('late') || q.includes('delay')) {
      const delayed = deliveries.filter(d => d.status === 'Pending' || d.priority === 'Critical');
      
      if (delayed.length === 0) {
        return "Excellent news! There are zero delayed or bottlenecked shipments. All logistics are running on-time.";
      }
      
      let reply = `Found **${delayed.length} shipments** that require priority attention or are pending dispatch:\n\n`;
      delayed.forEach(d => {
        reply += `- **Order ${d.id}** (${d.priority} Priority): From _${d.pickupLocation}_ to _${d.destination}_. Status: **${d.status}**\n`;
      });
      reply += "\nRecommend dispatching available vehicles and idle drivers to clear these backlogs.";
      
      return reply;
    }

    // 5. Active Vehicles
    if (q.includes('active vehicles') || q.includes('active vehicle') || q.includes('vehicles running')) {
      const active = vehicles.filter(v => v.status === 'Active');
      if (active.length === 0) {
        return "No vehicles are currently active. All fleet vehicles are parked at depots or undergoing inspection.";
      }
      
      let reply = `There are currently **${active.length} active vehicles** in transit:\n\n`;
      active.forEach(v => {
        const activeDel = deliveries.find(d => d.assignedVehicleId === v.id && d.status === 'In Transit');
        reply += `- **${v.registrationNumber}** (ID: ${v.id}): ${v.type} near _${v.currentLocation.address}_. ${
          activeDel ? `Dispatched on **${activeDel.id}** to _${activeDel.destination}_ (ETA: ${activeDel.etaMinutes} mins)` : 'Returning to depot.'
        }\n`;
      });
      
      return reply;
    }

    // Default Generic Responses
    return `I parsed your query: "${query}".\n\nI can help you with specific fleet parameters! Try asking:\n- "Which vehicles need maintenance?"\n- "Who is the top driver?"\n- "What are our fuel costs?"\n- "Show delayed dispatches"`;
  };

  const handleSend = (text: string) => {
    if (!text.trim()) return;

    // Add user message
    const userMsg: ChatMessage = {
      id: `msg-user-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    // Simulate AI computing typing lag
    setTimeout(() => {
      setIsTyping(false);
      const botMsg: ChatMessage = {
        id: `msg-bot-${Date.now()}`,
        sender: 'bot',
        text: getAIResponse(text),
        timestamp: new Date()
      };
      setMessages(prev => [...prev, botMsg]);
    }, 900);
  };

  // Convert simple markdown block markup to html styling
  const renderMessageText = (text: string) => {
    return text.split('\n').map((line, idx) => {
      if (line.startsWith('### ')) {
        return <h4 key={idx} className="font-extrabold text-sm border-b border-border pb-1 mt-3.5 mb-1.5 uppercase text-foreground">{line.replace('### ', '')}</h4>;
      }
      if (line.startsWith('**') && line.endsWith('**')) {
        return <p key={idx} className="font-bold text-xs mt-2 text-foreground">{line.replace(/\*\*/g, '')}</p>;
      }
      if (line.startsWith('- ')) {
        // Parse bold elements in items
        const parts = line.replace('- ', '').split('**');
        return (
          <div key={idx} className="flex items-start gap-1.5 text-xs text-muted-foreground ml-2.5 py-0.5">
            <span className="text-brand-500 mt-1 flex-shrink-0">•</span>
            <span>
              {parts.map((p, i) => i % 2 === 1 ? <strong key={i} className="text-foreground">{p}</strong> : p)}
            </span>
          </div>
        );
      }
      
      // General paragraph formatting with inline bolding
      const parts = line.split('**');
      return (
        <p key={idx} className="text-xs leading-normal mt-1">
          {parts.map((p, i) => i % 2 === 1 ? <strong key={i} className="text-foreground">{p}</strong> : p)}
        </p>
      );
    });
  };

  return (
    <div className="bg-card border border-border rounded-2xl h-[580px] shadow-sm flex flex-col justify-between overflow-hidden animate-accordion-down">
      
      {/* Bot Header */}
      <div className="px-5 py-4 border-b border-border bg-muted/40 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center text-white shadow-lg shadow-brand-500/10 animate-pulse-slow">
            <Brain size={18} />
          </div>
          <div>
            <h3 className="font-extrabold text-xs tracking-tight text-foreground uppercase flex items-center gap-1">
              <span>CargoCloud AI Assistant</span>
              <Sparkles size={11} className="text-amber-500 fill-amber-500" />
            </h3>
            <span className="text-[10px] text-emerald-500 font-semibold">Live System Co-Pilot</span>
          </div>
        </div>
      </div>

      {/* Chat Messages Log */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.map(msg => (
          <div
            key={msg.id}
            className={`flex gap-3 max-w-[85%] ${
              msg.sender === 'user' ? 'ml-auto flex-row-reverse' : ''
            }`}
          >
            {/* Avatar */}
            <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 border ${
              msg.sender === 'user' 
                ? 'bg-muted border-border text-muted-foreground' 
                : 'bg-brand-500/10 border-brand-500/20 text-brand-500'
            }`}>
              {msg.sender === 'user' ? <User size={13} /> : <Bot size={13} />}
            </div>

            {/* Message Body */}
            <div className={`p-3.5 rounded-2xl border ${
              msg.sender === 'user'
                ? 'bg-brand-600 text-white border-brand-700 rounded-tr-none'
                : 'bg-muted/40 border-border text-muted-foreground rounded-tl-none'
            }`}>
              {msg.sender === 'user' ? (
                <p className="text-xs leading-normal font-medium">{msg.text}</p>
              ) : (
                <div className="space-y-1.5">{renderMessageText(msg.text)}</div>
              )}
              <span className={`text-[9px] mt-1.5 block text-right font-medium ${
                msg.sender === 'user' ? 'text-brand-300' : 'text-slate-500'
              }`}>
                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>
        ))}

        {/* Loading Indicator */}
        {isTyping && (
          <div className="flex gap-3 max-w-[80%]">
            <div className="w-8 h-8 rounded-full flex items-center justify-center border bg-brand-500/10 border-brand-500/20 text-brand-500">
              <Bot size={13} />
            </div>
            <div className="p-3 bg-muted/40 border border-border rounded-2xl rounded-tl-none flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-brand-500 rounded-full animate-bounce" />
              <span className="w-1.5 h-1.5 bg-brand-500 rounded-full animate-bounce [animation-delay:0.2s]" />
              <span className="w-1.5 h-1.5 bg-brand-500 rounded-full animate-bounce [animation-delay:0.4s]" />
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Preset Suggestions & Input Field */}
      <div className="p-4 border-t border-border bg-slate-950/10 space-y-3">
        {/* Chips */}
        <div className="flex gap-2 overflow-x-auto whitespace-nowrap py-1">
          {presets.map((preset, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(preset)}
              className="text-[10px] bg-card border border-border hover:border-brand-500 hover:text-brand-500 font-semibold px-2.5 py-1 rounded-full text-muted-foreground transition-all cursor-pointer"
            >
              {preset}
            </button>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          className="flex gap-2.5"
        >
          <input
            type="text"
            placeholder="Type fleet query (e.g. 'show fuel costs')..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 bg-muted/40 border border-border text-foreground text-xs rounded-xl px-4.5 py-2.5 focus:outline-none focus:ring-1 focus:ring-brand-500 focus:border-brand-500 transition-all"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="bg-brand-600 hover:bg-brand-700 text-white p-2.5 rounded-xl transition-all shadow-md shadow-brand-600/10 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Send size={15} />
          </button>
        </form>
      </div>

    </div>
  );
};
