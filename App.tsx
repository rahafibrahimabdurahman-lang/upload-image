import React, { useState, useRef, useEffect } from 'react';
import { analyzeImageWithGemini, chatWithAI, fileToBase64 } from './services/geminiService';
import { AnalysisResult, AppState, ChatMessage } from './types';
import { 
  Upload, 
  Sparkles, 
  Search, 
  ShoppingBag, 
  AlertTriangle, 
  CheckCircle, 
  Loader2, 
  ExternalLink,
  Tag,
  Camera,
  MessageSquare,
  Send,
  ArrowLeft,
  MapPin,
  Globe
} from 'lucide-react';

const CURRENCIES = [
  { code: 'SAR', label: 'Saudi Arabia (SAR)' },
  { code: 'USD', label: 'Global / USA (USD)' },
  { code: 'AED', label: 'UAE (AED)' },
  { code: 'GBP', label: 'UK (GBP)' },
  { code: 'EUR', label: 'Europe (EUR)' },
  { code: 'CAD', label: 'Canada (CAD)' },
  { code: 'AUD', label: 'Australia (AUD)' },
  { code: 'JPY', label: 'Japan (JPY)' },
];

const App: React.FC = () => {
  const [currency, setCurrency] = useState('SAR');
  const [state, setState] = useState<AppState>({
    status: 'idle',
    image: null,
    imagePreview: null,
    result: null,
    chatMessages: [],
    isChatLoading: false
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [state.chatMessages]);

  const performAnalysis = async (file: File, targetCurrency: string) => {
    const previewUrl = URL.createObjectURL(file);
    
    setState(prev => ({
      ...prev,
      status: 'analyzing',
      image: file,
      imagePreview: prev.image === file ? prev.imagePreview : previewUrl, // Keep existing preview if same file
      error: undefined,
      // Clear chat if we are starting fresh or changing currency context completely
      chatMessages: prev.image === file && prev.result ? [] : prev.chatMessages,
    }));

    try {
      const base64 = await fileToBase64(file);
      const result = await analyzeImageWithGemini(base64, file.type, targetCurrency);
      
      setState(prev => ({
        ...prev,
        status: 'success',
        result,
        chatMessages: [{ role: 'assistant', content: `I've analyzed the ${result.item_info.name}. Prices are now in ${targetCurrency}. Ask me anything about it!` }]
      }));
    } catch (err: any) {
      setState(prev => ({
        ...prev,
        status: 'error',
        error: err.message || "Failed to analyze image. Please try again.",
      }));
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      performAnalysis(file, currency);
    }
  };

  const handleCurrencyChange = (newCurrency: string) => {
    setCurrency(newCurrency);
    // If we already have an image and a result, re-analyze automatically
    if (state.image && state.status === 'success') {
      performAnalysis(state.image, newCurrency);
    }
  };

  const handleChatSubmit = async (message: string) => {
    if (!state.result || !message.trim()) return;

    const newMessages: ChatMessage[] = [
      ...state.chatMessages,
      { role: 'user', content: message }
    ];

    setState(prev => ({
      ...prev,
      chatMessages: newMessages,
      isChatLoading: true
    }));

    try {
      const response = await chatWithAI(state.chatMessages, message, state.result, currency);
      
      setState(prev => ({
        ...prev,
        chatMessages: [...newMessages, { role: 'assistant', content: response }],
        isChatLoading: false
      }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        isChatLoading: false
      }));
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      performAnalysis(e.dataTransfer.files[0], currency);
    }
  };

  const reset = () => {
    setState({
      status: 'idle',
      image: null,
      imagePreview: null,
      result: null,
      chatMessages: [],
      isChatLoading: false
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-indigo-500/30">
      {/* Header */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-slate-950/80 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2 cursor-pointer" onClick={reset}>
            <div className="bg-gradient-to-tr from-green-600 to-emerald-500 p-2 rounded-lg">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
              Image Finder
            </span>
          </div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-sm font-medium text-emerald-400 relative hover:border-emerald-500/50 transition-colors">
              <Globe className="w-4 h-4 pointer-events-none" />
              <select 
                value={currency} 
                onChange={(e) => handleCurrencyChange(e.target.value)}
                className="bg-transparent appearance-none outline-none cursor-pointer text-slate-200 hover:text-white w-full pr-2"
                aria-label="Select Currency"
              >
                {CURRENCIES.map(c => (
                  <option key={c.code} value={c.code} className="bg-slate-900 text-slate-200">
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {state.status === 'idle' && (
          <HeroSection 
            currency={currency}
            onUploadClick={() => fileInputRef.current?.click()} 
            onDragOver={handleDragOver}
            onDrop={handleDrop}
          />
        )}

        {state.status === 'analyzing' && (
          <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-8 animate-in fade-in duration-500">
            <div className="relative w-64 h-64 rounded-2xl overflow-hidden shadow-2xl border-4 border-emerald-500/20">
              <img 
                src={state.imagePreview || ''} 
                alt="Analyzing" 
                className="w-full h-full object-cover opacity-50"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
                <Loader2 className="w-12 h-12 text-emerald-400 animate-spin" />
              </div>
              <div className="absolute inset-x-0 bottom-0 h-1 bg-emerald-500/20">
                <div className="h-full bg-emerald-500 animate-[loading_2s_ease-in-out_infinite]"></div>
              </div>
            </div>
            <div className="text-center space-y-2">
              <h2 className="text-2xl font-bold text-white">Analyzing for Market</h2>
              <p className="text-slate-400">Finding the best prices in {currency}...</p>
            </div>
          </div>
        )}

        {state.status === 'error' && (
          <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-4">
            <div className="p-4 rounded-full bg-red-500/10 text-red-400">
              <AlertTriangle className="w-10 h-10" />
            </div>
            <h3 className="text-xl font-semibold">Analysis Failed</h3>
            <p className="text-slate-400 max-w-md text-center">{state.error}</p>
            <button 
              onClick={reset}
              className="mt-4 px-6 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg font-medium transition-colors"
            >
              Try Again
            </button>
          </div>
        )}

        {state.status === 'success' && state.result && (
          <div className="animate-in slide-in-from-bottom-8 duration-700 space-y-6">
            
            {/* Back Button */}
            <div className="flex justify-start">
              <button 
                onClick={reset}
                className="flex items-center space-x-2 text-slate-400 hover:text-white transition-colors group"
              >
                <div className="p-2 rounded-full bg-slate-900 border border-slate-800 group-hover:bg-slate-800 group-hover:border-slate-700 transition-all">
                  <ArrowLeft className="w-5 h-5" />
                </div>
                <span className="font-medium">Scan Another Item</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Image Card */}
              <div className="lg:col-span-1 space-y-6">
                <div className="sticky top-24 rounded-2xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-900">
                  <img 
                    src={state.imagePreview || ''} 
                    alt="Analyzed Item" 
                    className="w-full h-auto object-cover max-h-[400px]"
                  />
                  <div className="p-4 border-t border-slate-800 space-y-4">
                    <div>
                      <h2 className="text-2xl font-bold text-white">{state.result.item_info.name}</h2>
                      <div className="flex flex-wrap gap-2 mt-2">
                        <Badge>{state.result.item_info.brand}</Badge>
                        <Badge variant="outline">{state.result.item_info.category}</Badge>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm text-slate-400">
                      <div>
                        <span className="block text-slate-500 text-xs uppercase tracking-wider mb-1">Material</span>
                        {state.result.item_info.materials.join(', ')}
                      </div>
                      <div>
                        <span className="block text-slate-500 text-xs uppercase tracking-wider mb-1">Style</span>
                        {state.result.item_info.style}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Data Columns */}
              <div className="lg:col-span-2 space-y-6">
                
                {/* AI Assistant Chat Section */}
                <AIAssistantSection 
                  messages={state.chatMessages} 
                  isLoading={state.isChatLoading} 
                  onSendMessage={handleChatSubmit}
                  chatRef={chatEndRef}
                  currency={currency}
                />

                {/* Price Comparison */}
                <PriceComparisonSection 
                  stores={state.result.stores} 
                  comparison={state.result.price_comparison} 
                  currency={currency}
                />

                {/* Alternatives */}
                <AlternativesSection alternatives={state.result.alternatives} />
                
              </div>
            </div>
          </div>
        )}

        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileChange} 
          accept="image/*" 
          className="hidden" 
        />
      </main>
    </div>
  );
};

// --- Sub Components ---

const HeroSection: React.FC<{ 
  currency: string;
  onUploadClick: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
}> = ({ currency, onUploadClick, onDragOver, onDrop }) => (
  <div className="flex flex-col items-center justify-center min-h-[80vh] text-center space-y-12">
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-5xl md:text-7xl font-bold tracking-tight">
        <span className="block text-white mb-2">Find it in seconds.</span>
        <span className="bg-clip-text text-transparent bg-gradient-to-r from-emerald-400 to-green-400">
          Best Prices in {currency}.
        </span>
      </h1>
      <p className="text-xl text-slate-400 leading-relaxed">
        Upload an image to identify items and find the best deals on <span className="text-white font-medium">major online stores</span>.
      </p>
    </div>

    <div 
      className="w-full max-w-xl group cursor-pointer"
      onClick={onUploadClick}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/50 hover:bg-slate-900 transition-all duration-300 p-12">
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 to-green-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
        <div className="relative z-10 flex flex-col items-center space-y-4">
          <div className="w-20 h-20 rounded-full bg-slate-800 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
            <Camera className="w-10 h-10 text-emerald-400" />
          </div>
          <div className="space-y-1">
            <h3 className="text-xl font-semibold text-white">Tap to Scan Item</h3>
            <p className="text-slate-400">Upload or take a photo</p>
          </div>
        </div>
        {/* Decorative elements */}
        <div className="absolute top-0 right-0 -mr-12 -mt-12 w-48 h-48 bg-emerald-500/20 blur-3xl rounded-full pointer-events-none" />
        <div className="absolute bottom-0 left-0 -ml-12 -mb-12 w-48 h-48 bg-green-500/20 blur-3xl rounded-full pointer-events-none" />
      </div>
    </div>
    
    <div className="flex gap-8 text-slate-500 text-sm font-medium">
      <div className="flex items-center gap-2">
        <ShoppingBag className="w-4 h-4" />
        <span>Prices in {currency}</span>
      </div>
      <div className="flex items-center gap-2">
        <MessageSquare className="w-4 h-4" />
        <span>Shopping Assistant</span>
      </div>
      <div className="flex items-center gap-2">
        <Search className="w-4 h-4" />
        <span>Direct Store Links</span>
      </div>
    </div>
  </div>
);

const AIAssistantSection: React.FC<{
  messages: ChatMessage[];
  isLoading: boolean;
  onSendMessage: (msg: string) => void;
  chatRef: React.RefObject<HTMLDivElement | null>;
  currency: string;
}> = ({ messages, isLoading, onSendMessage, chatRef, currency }) => {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim()) {
      onSendMessage(input);
      setInput('');
    }
  };

  return (
    <section className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6 relative overflow-hidden flex flex-col h-[500px]">
      <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 blur-[100px] rounded-full pointer-events-none" />
      
      <div className="flex items-center justify-between mb-4 relative z-10 border-b border-slate-800 pb-4">
        <h3 className="text-xl font-bold flex items-center gap-2 text-white">
          <MessageSquare className="w-5 h-5 text-emerald-400" />
          AI Assistant
        </h3>
        <span className="text-xs font-mono text-slate-500 bg-slate-900 border border-slate-800 px-2 py-1 rounded">
          Online
        </span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2 custom-scrollbar relative z-10">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-2xl p-3 text-sm leading-relaxed ${
              msg.role === 'user' 
                ? 'bg-emerald-600 text-white rounded-br-none' 
                : 'bg-slate-800 text-slate-200 rounded-bl-none'
            }`}>
              {msg.content}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-slate-800 text-slate-400 rounded-2xl rounded-bl-none p-3 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-xs">Typing...</span>
            </div>
          </div>
        )}
        <div ref={chatRef} />
      </div>

      <form onSubmit={handleSubmit} className="relative z-10 mt-auto">
        <div className="relative">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask about ${currency} prices, shipping, or details...`}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 pl-4 pr-12 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
          />
          <button 
            type="submit"
            disabled={!input.trim() || isLoading}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 bg-emerald-500 hover:bg-emerald-600 rounded-lg text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </section>
  );
};

const PriceComparisonSection: React.FC<{ 
  stores: AnalysisResult['stores']; 
  comparison: AnalysisResult['price_comparison']; 
  currency: string;
}> = ({ stores, comparison, currency }) => {
  const sortedStores = [...stores].sort((a, b) => a.price_value - b.price_value);

  return (
    <section className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-bold flex items-center gap-2 text-white">
          <ShoppingBag className="w-5 h-5 text-emerald-400" />
          Where to Find It ({currency})
        </h3>
        {comparison.replica_check !== 'Unsure' && (
          <div className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${
            comparison.replica_check === 'Likely Authentic' 
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
              : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
          }`}>
            {comparison.replica_check === 'Likely Authentic' ? <CheckCircle className="w-3 h-3"/> : <AlertTriangle className="w-3 h-3"/>}
            {comparison.replica_check}
          </div>
        )}
      </div>

      {/* Smart Recommendation */}
      <div className="mb-6 bg-slate-800/50 border border-slate-700 rounded-xl p-4 flex gap-3">
        <div className="bg-emerald-500/20 p-2 rounded-lg h-fit">
          <Sparkles className="w-4 h-4 text-emerald-400" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-white mb-1">AI Recommendation</h4>
          <p className="text-sm text-slate-300">{comparison.smart_recommendation}</p>
        </div>
      </div>

      {/* Stores Grid */}
      <div className="grid gap-3">
        {sortedStores.map((store, idx) => (
          <div 
            key={idx} 
            className={`group relative p-4 rounded-xl border transition-all duration-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              idx === 0 
                ? 'bg-emerald-950/20 border-emerald-500/30 hover:border-emerald-500/50' 
                : 'bg-slate-800/30 border-slate-800 hover:border-slate-600'
            }`}
          >
            <div className="flex items-center gap-4">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg font-bold ${
                idx === 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-400'
              }`}>
                {store.store_name.charAt(0)}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-semibold text-white">{store.store_name}</h4>
                  {idx === 0 && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500 text-slate-950 uppercase">
                      Best Deal
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-400 line-clamp-1">{store.product_title}</p>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-6 min-w-[200px]">
              <div className="text-right">
                <div className="text-lg font-bold text-white">{store.estimated_price}</div>
                <div className={`text-xs ${
                  store.availability === 'In Stock' ? 'text-emerald-400' : 'text-amber-400'
                }`}>
                  {store.availability}
                </div>
              </div>
              <a 
                href={store.url_hint} 
                target="_blank" 
                rel="noreferrer"
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                title={`Visit ${store.store_name}`}
              >
                <ExternalLink className="w-5 h-5" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

const AlternativesSection: React.FC<{ alternatives: AnalysisResult['alternatives'] }> = ({ alternatives }) => {
  const tiers = [
    { type: 'Budget Friendly', icon: <Tag className="w-4 h-4" />, data: alternatives.cheap_dupe, color: 'text-blue-400', bg: 'bg-blue-400/10' },
    { type: 'Mid-Range', icon: <CheckCircle className="w-4 h-4" />, data: alternatives.medium_option, color: 'text-indigo-400', bg: 'bg-indigo-400/10' },
    { type: 'Premium', icon: <Sparkles className="w-4 h-4" />, data: alternatives.premium_version, color: 'text-purple-400', bg: 'bg-purple-400/10' },
  ];

  return (
    <section>
       <h3 className="text-xl font-bold mb-4 flex items-center gap-2 text-white">
        <Tag className="w-5 h-5 text-slate-400" />
        Alternatives
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {tiers.map((tier, i) => (
          <div key={i} className="p-5 rounded-xl bg-slate-900 border border-slate-800 flex flex-col h-full">
            <div className={`w-fit px-3 py-1 rounded-full text-xs font-bold mb-3 flex items-center gap-2 ${tier.bg} ${tier.color}`}>
              {tier.icon}
              {tier.type}
            </div>
            <h4 className="font-semibold text-white mb-1">{tier.data.name}</h4>
            <div className="text-sm text-slate-400 mb-4">{tier.data.price_range}</div>
            <p className="text-xs text-slate-500 mt-auto pt-4 border-t border-slate-800">
              Key Feature: <span className="text-slate-300">{tier.data.key_feature}</span>
            </p>
          </div>
        ))}
      </div>
    </section>
  );
};

const Badge: React.FC<{ children: React.ReactNode, variant?: 'default' | 'outline' | 'secondary' }> = ({ 
  children, 
  variant = 'default' 
}) => {
  const styles = {
    default: "bg-emerald-600 text-white border-transparent",
    outline: "bg-transparent border-slate-700 text-slate-300",
    secondary: "bg-slate-800 text-slate-200 border-transparent",
  };

  return (
    <span className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 ${styles[variant]}`}>
      {children}
    </span>
  );
};

export default App;