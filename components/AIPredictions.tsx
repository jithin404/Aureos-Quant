
import React, { useState, useEffect, useRef } from 'react';
import { subscribeToAIInsights, AIInsightsData, getCachedAIInsights } from '../services/aiService';
import { StockInvestment, AIPrediction, User } from '../types';
import { BrainCircuit, TrendingUp, TrendingDown, Minus, Clock, RefreshCw, BarChart3, Info, ShieldQuestion, Search, AlertCircle, Sparkles } from 'lucide-react';
import { AppTheme } from '../App';
import { THEME_PALETTES } from '../constants';

interface EnhancedAIPrediction extends AIPrediction {
  identifiedPattern: string;
}

interface AIPredictionsProps {
  portfolio: StockInvestment[];
  user: User;
  theme: AppTheme;
}

const AIPredictions: React.FC<AIPredictionsProps> = ({ portfolio, user, theme }) => {
  const [predictions, setPredictions] = useState<EnhancedAIPrediction[]>([]);
  const [opportunities, setOpportunities] = useState<EnhancedAIPrediction[]>([]);
  const [summary, setSummary] = useState('');
  const [macroConfidence, setMacroConfidence] = useState('0%');
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<number>(Date.now());
  const [nextRefresh, setNextRefresh] = useState<Date | null>(null);
  const hasFetchedRef = useRef(false);

  const palette = THEME_PALETTES[theme];

  useEffect(() => {
    if (portfolio.length === 0) {
      setPredictions([]);
      setOpportunities([]);
      setSummary('');
      setLoading(false);
      return;
    }

    hasFetchedRef.current = false;

    // Subscribe to Firestore updates
    const unsubscribe = subscribeToAIInsights(async (data: AIInsightsData & { isEmpty?: boolean }) => {
      try {
        if (data.isEmpty && !hasFetchedRef.current) {
          // No cached data exists - trigger an initial fetch
          hasFetchedRef.current = true;
          console.log("AI Predictions: No cache found, triggering initial fetch...");

          try {
            const freshData = await getCachedAIInsights(portfolio, [], true, user.id);
            setPredictions(freshData.predictions as EnhancedAIPrediction[]);
            setOpportunities(freshData.opportunities as EnhancedAIPrediction[] || []);
            setSummary(freshData.summary);
            setMacroConfidence(freshData.confidence || '0%');
            setLastUpdated(freshData.lastUpdated?.getTime() || Date.now());
            setNextRefresh(freshData.nextRefresh || null);
          } catch (error) {
            console.error("Error fetching AI insights:", error);
            setSummary('Unable to generate insights. Please try again later.');
          }
          setLoading(false);
        } else if (!data.isEmpty) {
          // Cache exists - use it
          setPredictions(data.predictions as EnhancedAIPrediction[]);
          setOpportunities(data.opportunities as EnhancedAIPrediction[] || []);
          setSummary(data.summary);
          setMacroConfidence(data.confidence);
          setLastUpdated(data.lastUpdated);
          setNextRefresh(data.nextRefresh || null);
          setLoading(false);
        } else {
          setLoading(false);
        }
      } catch (err) {
        console.error("AI subscription callback error:", err);
        setLoading(false);
        setSummary('Connection interrupted. Please refresh the page.');
      }
    });

    return () => unsubscribe();
  }, [portfolio]);

  const getTrendBadge = (trend: 'BULLISH' | 'BEARISH' | 'NEUTRAL') => {
    const isBull = trend === 'BULLISH';
    const isBear = trend === 'BEARISH';

    const colors = {
      BULLISH: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
      BEARISH: 'bg-red-500/10 text-red-500 border-red-500/20',
      NEUTRAL: 'bg-slate-500/10 text-slate-500 border-slate-500/20'
    };

    return (
      <span className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black tracking-tighter border flex items-center gap-1.5 ${colors[trend]}`}>
        {isBull && <TrendingUp size={12} className="text-emerald-500" />}
        {isBear && <TrendingDown size={12} className="text-red-500" />}
        {!isBull && !isBear && <Minus size={12} className="text-slate-500" />}
        {trend}
      </span>
    );
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center h-[500px] space-y-6">
      <BrainCircuit className="w-20 h-20 animate-spin-slow" style={{ color: palette.primary }} />
      <div className="text-center">
        <p className="text-2xl font-black tracking-tighter uppercase">Synchronizing AI Terminal</p>
        <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-1">Executing pattern recognition engine v4.0</p>
      </div>
    </div>
  );

  if (portfolio.length === 0) {
    return (
      <div className="p-12 text-center flex flex-col items-center justify-center space-y-6 border-2 border-dashed border-slate-800 rounded-[3rem] animate-in fade-in duration-700">
        <div className="p-6 bg-slate-800/50 rounded-[2rem]">
          <BrainCircuit size={48} className="text-slate-600" />
        </div>
        <div>
          <h4 className="text-2xl font-black uppercase tracking-tighter text-white">Neural Engine Interrupted</h4>
          <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-2">Analytical vectors require asset parameters.</p>
        </div>
        <p className={`text-base font-medium max-w-md ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
          "Predictive modeling is currently disabled. Please initialize your portfolio to begin generating institutional-grade AI insights and stability projections."
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-24 animate-in fade-in duration-700">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex flex-wrap gap-2">
          <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold border ${theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-slate-900 border-slate-800 text-slate-500'}`}>
            <Clock size={12} style={{ color: palette.primary }} />
            LAST SYNC: {new Date(lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
          <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold border ${theme === 'light' ? 'bg-blue-50 border-blue-200 text-blue-600' : 'bg-blue-500/10 border-blue-500/20 text-blue-500'}`}>
            <Sparkles size={12} />
            GEMINI AI ANALYSIS
          </div>
          {nextRefresh && (
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold border ${theme === 'light' ? 'bg-emerald-50 border-emerald-200 text-emerald-600' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500'}`}>
              <RefreshCw size={12} />
              NEXT: {nextRefresh.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          )}
        </div>
      </div>

      {/* Macro Summary Card */}
      <div className={`p-10 rounded-[3rem] relative overflow-hidden group border-2 ${theme === 'light' ? 'bg-amber-50 border-amber-200' : 'bg-amber-500/5 border-amber-500/20 shadow-2xl shadow-amber-500/5'}`}>
        <div className="absolute -right-16 -top-16 opacity-[0.03] group-hover:opacity-[0.08] transition-all duration-1000 rotate-12" style={{ color: palette.primary }}><BrainCircuit size={320} /></div>
        <div className="flex justify-between items-start mb-5 relative z-10">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/10"><BarChart3 style={{ color: palette.primary }} size={24} /></div>
            <h3 className="text-xl font-black uppercase tracking-tighter" style={{ color: palette.primary }}>Institutional Sentiment Pulse</h3>
          </div>
          {predictions.length > 0 && (
            <div className={`px-4 py-2 rounded-2xl border flex flex-col items-end ${theme === 'light' ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-950 border-slate-800 shadow-xl'}`}>
              <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Macro Confidence</span>
              <span className="text-xl font-black text-amber-500 tabular-nums">{macroConfidence}</span>
            </div>
          )}
        </div>
        <p className={`leading-relaxed text-2xl font-bold relative z-10 tracking-tight ${theme === 'light' ? 'text-slate-800' : 'text-slate-100'}`}>{summary}</p>
      </div>

      {/* Portfolio Analysis Section */}
      <div>
        <div className="flex items-center gap-3 mb-8">
          <div className="w-1.5 h-8 rounded-full bg-amber-500"></div>
          <h2 className="text-3xl font-black uppercase tracking-tighter">Portfolio Pattern Scan</h2>
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
          {predictions.map((p, idx) => (
            <div key={idx} className={`${theme === 'light' ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'} p-8 rounded-[2.5rem] border-2 shadow-2xl hover:translate-y-[-6px] transition-all flex flex-col justify-between group`}>
              <div>
                <div className="flex justify-between items-start mb-8">
                  <div>
                    <h4 className={`text-5xl font-black tracking-tighter mb-2 transition-colors ${theme === 'light' ? 'text-slate-900 group-hover:text-amber-600' : 'text-white group-hover:text-amber-400'}`}>{p.symbol}</h4>
                    <div className="flex flex-wrap gap-2 mt-4">
                      <div className="flex flex-col gap-1.5">
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1">Current Bias</span>
                        {getTrendBadge(p.shortTermTrend as any)}
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1">Macro Bias</span>
                        {getTrendBadge(p.longTermTrend as any)}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-3">
                    <div className={`px-6 py-4 rounded-[1.5rem] font-black text-lg tracking-[0.1em] shadow-xl ${p.recommendation === 'BUY' ? 'bg-emerald-500 text-slate-950 shadow-emerald-500/20' : p.recommendation === 'SELL' ? 'bg-red-500 text-white shadow-red-500/20' : 'bg-blue-600 text-white shadow-blue-500/20'}`}>
                      {p.recommendation}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black text-slate-500 uppercase">Analysis Confidence</span>
                      <span className="text-xs font-black text-amber-500">{(p.confidence * 100).toFixed(0)}%</span>
                    </div>
                  </div>
                </div>

                {/* Identified Pattern Badge - PROMIMENT DISPLAY */}
                <div className="mb-6 p-5 rounded-3xl bg-slate-950/40 border border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-amber-500/10 rounded-2xl"><Search size={22} className="text-amber-500" /></div>
                    <div>
                      <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-1">Graph Pattern Identified</span>
                      <span className="text-xl font-black text-amber-400 uppercase tracking-tighter">{p.identifiedPattern}</span>
                    </div>
                  </div>
                  <div className="hidden md:block">
                    <div className="flex items-center gap-1.5 text-emerald-500 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                      <TrendingUp size={12} />
                      <span className="text-[10px] font-black uppercase">Technical Match</span>
                    </div>
                  </div>
                </div>

                {/* Analysis Text */}
                <div className={`p-7 rounded-3xl mb-8 border-l-[6px] border-amber-500 shadow-inner ${theme === 'light' ? 'bg-slate-50 text-slate-700' : 'bg-slate-950/20 text-slate-300'}`}>
                  <div className="flex gap-4">
                    <Info size={22} className="text-amber-500 flex-shrink-0 mt-1" />
                    <p className="text-base leading-relaxed font-bold italic tracking-tight">{p.reasoning}</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-8 border-t border-slate-800">
                <div className="text-sm font-medium">
                  <span className="text-slate-500 uppercase tracking-widest block text-[10px] mb-1 font-black">STABLE PRICE TARGET</span>
                  <span className="font-black text-4xl tabular-nums tracking-tighter" style={{ color: palette.primary }}>${p.targetPrice.toFixed(2)}</span>
                </div>
                <div className="flex items-center gap-3 bg-slate-950/50 px-5 py-2.5 rounded-2xl border border-slate-800">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
                  <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Valid Signal</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Market Opportunities Section */}
      {opportunities.length > 0 && (
        <div className="mt-20">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-1.5 h-8 rounded-full bg-blue-500"></div>
            <h2 className="text-3xl font-black uppercase tracking-tighter">AI Market Opportunities</h2>
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-500 text-[10px] font-black uppercase tracking-wider ml-2">
              <Sparkles size={12} />
              Growth Vectors Found
            </div>
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
            {opportunities.map((p, idx) => (
              <div key={idx} className={`${theme === 'light' ? 'bg-white border-slate-200 shadow-xl' : 'bg-slate-900 border-slate-800 shadow-2xl shadow-blue-500/5'} p-8 rounded-[2.5rem] border-2 border-blue-500/20 hover:border-blue-500/40 hover:translate-y-[-6px] transition-all flex flex-col justify-between group`}>
                <div>
                  <div className="flex justify-between items-start mb-8">
                    <div>
                      <h4 className={`text-5xl font-black tracking-tighter mb-2 transition-colors ${theme === 'light' ? 'text-slate-900 group-hover:text-blue-600' : 'text-white group-hover:text-blue-400'}`}>{p.symbol}</h4>
                      <div className="flex flex-wrap gap-2 mt-4">
                        <div className="flex flex-col gap-1.5">
                          <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1">Opportunity bias</span>
                          {getTrendBadge(p.shortTermTrend as any)}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-3">
                      <div className="px-6 py-4 rounded-[1.5rem] font-black text-lg tracking-[0.1em] shadow-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-blue-500/20">
                        POTENTIAL
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black text-slate-500 uppercase">Growth Potential</span>
                        <span className="text-xs font-black text-blue-500">{(p.confidence * 100).toFixed(0)}%</span>
                      </div>
                    </div>
                  </div>

                  <div className="mb-6 p-5 rounded-3xl bg-blue-500/5 border border-blue-500/10 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-blue-500/10 rounded-2xl"><TrendingUp size={22} className="text-blue-500" /></div>
                      <div>
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-1">Growth Catalyst Identified</span>
                        <span className="text-xl font-black text-blue-400 uppercase tracking-tighter">{p.identifiedPattern}</span>
                      </div>
                    </div>
                  </div>

                  <div className={`p-7 rounded-3xl mb-8 border-l-[6px] border-blue-500 shadow-inner ${theme === 'light' ? 'bg-blue-50 text-slate-700' : 'bg-blue-950/10 text-slate-300'}`}>
                    <div className="flex gap-4">
                      <Info size={22} className="text-blue-500 flex-shrink-0 mt-1" />
                      <p className="text-base leading-relaxed font-bold italic tracking-tight">{p.reasoning}</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-8 border-t border-slate-800">
                  <div className="text-sm font-medium">
                    <span className="text-slate-500 uppercase tracking-widest block text-[10px] mb-1 font-black">AI PROJECTED TARGET</span>
                    <span className="font-black text-4xl tabular-nums tracking-tighter text-blue-500">${p.targetPrice.toFixed(2)}</span>
                  </div>
                  <div className="flex items-center gap-3 bg-blue-500/5 px-5 py-2.5 rounded-2xl border border-blue-500/10">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
                    <span className="text-[11px] font-black text-blue-400 uppercase tracking-widest">Actionable Opportunity</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AI Accuracy Disclaimer Footer - MANDATORY */}
      <div className={`mt-20 p-10 rounded-[3rem] border-2 border-dashed flex flex-col md:flex-row items-center md:items-start gap-8 ${theme === 'light' ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
        <div className="p-5 bg-red-500/10 rounded-[2rem] flex-shrink-0"><ShieldQuestion size={48} className="text-red-500" /></div>
        <div className="flex-1 text-center md:text-left">
          <div className="flex items-center justify-center md:justify-start gap-2 mb-3">
            <AlertCircle size={20} className="text-red-500" />
            <h5 className="text-base font-black uppercase tracking-[0.2em] text-slate-200">Terminal Integrity Disclaimer</h5>
          </div>
          <p className="text-sm text-slate-500 leading-relaxed font-bold tracking-tight">
            AUREOS Quant utilized advanced geometric vector analysis to project these market movements based on real-time data and historical trends.
            <span className="text-red-400 block mt-4 p-5 bg-red-500/5 rounded-2xl border border-red-500/20 italic font-black text-base">
              "Attention User: AI analysis results are NOT always correct. Patterns identified in historical charts are probabilistic, not certain. Markets are subject to high-volatility anomalies. Always consult with a licensed financial advisor before trading."
            </span>
          </p>
        </div>
      </div>

      <style>{`
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin-slow {
          animation: spin-slow 15s linear infinite;
        }
      `}</style>
    </div>
  );
};

export default AIPredictions;
