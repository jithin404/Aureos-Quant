
import React, { useState, useEffect, useMemo } from 'react';
import { getMarketNews } from '../services/geminiService';
import { StockInvestment, NewsItem, User } from '../types';
import { Calendar, Tag, ExternalLink, Loader2, Newspaper, RefreshCw, Zap, CheckCircle2, Clock } from 'lucide-react';

interface NewsProps {
  portfolio: StockInvestment[];
  user: User;
  theme: string;
}

const News: React.FC<NewsProps> = ({ portfolio, user, theme }) => {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [sourceType, setSourceType] = useState<'verified' | 'ai' | 'none'>('none');
  const [errorStatus, setErrorStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [nextRefresh, setNextRefresh] = useState<Date | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchNews = async (isManual = false) => {
    if (portfolio.length === 0) {
      setNews([]);
      setLoading(false);
      return;
    }

    // Only show full-screen loader if it's the very first fetch
    const showLoader = news.length === 0;
    if (showLoader) setLoading(true);
    if (isManual) setIsRefreshing(true);

    const data = await getMarketNews(portfolio, user.id);

    setNews(data.items);
    setSourceType(data.sourceType);
    setErrorStatus(data.error || null);
    setLastUpdated(data.lastUpdated || null);
    setNextRefresh(data.nextRefresh || null);
    setLoading(false);
    setIsRefreshing(false);
  };

  const symbolFingerprint = useMemo(() => portfolio.map(s => s.symbol).sort().join('|'), [portfolio]);

  useEffect(() => {
    fetchNews();

    // Check for updates every 10 minutes (Ensures scheduled windows are hit)
    const interval = setInterval(() => fetchNews(), 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, [symbolFingerprint]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <Loader2 className="w-10 h-10 text-amber-500 animate-spin" />
        <p className="text-slate-400 animate-pulse font-medium">Synchronizing Global Intelligence Stream...</p>
      </div>
    );
  }

  if (portfolio.length === 0) {
    return (
      <div className="p-12 text-center flex flex-col items-center justify-center space-y-4 border-2 border-dashed border-slate-800 rounded-3xl">
        <div className="p-4 bg-slate-800/50 rounded-2xl">
          <Newspaper size={32} className="text-slate-600" />
        </div>
        <div>
          <h4 className="text-lg font-black uppercase tracking-tighter text-white">Insight Stream Offline</h4>
          <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-1">Intelligence requires active market positions.</p>
        </div>
        <p className="text-sm text-slate-400 max-w-sm">"Please add assets to your portfolio to activate the institutional news feed and AI sentiment analysis."</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-2 gap-4">
        <div className="flex flex-wrap gap-2">
          <div className="flex items-center gap-2 px-3 py-1 bg-amber-500/10 rounded-full border border-amber-500/20">
            <Zap size={12} className="text-amber-500" />
            <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest">Stock-Based News</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1 bg-blue-500/10 rounded-full border border-blue-500/20">
            <CheckCircle2 size={12} className="text-blue-400" />
            <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">
              {sourceType === 'ai' ? 'AI Generated' : 'Alpha Vantage API'}
            </span>
          </div>
          {lastUpdated && (
            <div className="flex items-center gap-2 px-3 py-1 bg-emerald-500/10 rounded-full border border-emerald-500/20">
              <Clock size={12} className="text-emerald-400" />
              <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">
                Updated: {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          )}
          {nextRefresh && (
            <div className="flex items-center gap-2 px-3 py-1 bg-slate-800/50 rounded-full border border-slate-700">
              <RefreshCw size={12} className="text-slate-400" />
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                Next: {nextRefresh.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          )}
          {errorStatus && (
            <div className="flex items-center gap-2 px-3 py-1 bg-amber-500/10 rounded-full border border-amber-500/20">
              <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest">
                Status: {errorStatus.includes('limit') ? 'Quota Active' : errorStatus}
              </span>
            </div>
          )}
        </div>
        <button
          onClick={() => fetchNews(true)}
          disabled={isRefreshing}
          className={`flex items-center gap-2 text-[10px] font-bold transition-colors uppercase tracking-widest px-3 py-2 rounded-xl border ${isRefreshing
            ? 'text-slate-600 border-slate-800 cursor-not-allowed'
            : 'text-slate-500 hover:text-white hover:bg-slate-800 border-slate-700'
            }`}
        >
          <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Sync Stream
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {news.length > 0 ? (
          news.map((item) => (
            <div key={item.id} className="bg-slate-900 border border-slate-800 p-6 rounded-3xl hover:border-amber-500/30 transition-all group shadow-xl">
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-500 uppercase tracking-widest">
                  <Newspaper size={14} />
                  {item.source}
                </div>
                <div className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${item.sentiment === 'positive' ? 'bg-emerald-500/10 text-emerald-500' :
                  item.sentiment === 'negative' ? 'bg-red-500/10 text-red-500' : 'bg-slate-800 text-slate-400'
                  }`}>
                  {item.sentiment}
                </div>
              </div>
              <h3 className="text-xl font-bold text-white mb-2 group-hover:text-amber-400 transition-colors leading-tight">{item.title}</h3>
              <p className="text-slate-400 text-sm mb-4 leading-relaxed font-medium">{item.summary}</p>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-800/50">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1 text-[10px] font-bold text-slate-500 uppercase tracking-tighter">
                    <Calendar size={12} /> {item.timestamp}
                  </span>
                  <div className="flex gap-2">
                    {item.relatedStocks.map(s => (
                      <span key={s} className="flex items-center gap-1 px-2 py-0.5 bg-slate-950 rounded text-[10px] font-bold text-slate-400 border border-slate-800">
                        <Tag size={10} /> {s}
                      </span>
                    ))}
                  </div>
                </div>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-500 hover:text-white transition-colors p-2 hover:bg-slate-800 rounded-lg"
                >
                  <ExternalLink size={18} />
                </a>
              </div>
            </div>
          ))
        ) : (
          <div className="p-12 text-center text-slate-500 border-2 border-dashed border-slate-800 rounded-3xl">
            Initializing market data stream. Please click refresh if data fails to load.
          </div>
        )}
      </div>
    </div>
  );
};

export default News;
