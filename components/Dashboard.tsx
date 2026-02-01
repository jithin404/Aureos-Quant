
import React, { useMemo, useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { StockInvestment, PortfolioStats } from '../types';
import { ArrowUpRight, ArrowDownRight, DollarSign, Percent, TrendingUp, TrendingDown, LayoutDashboard, Sparkles, Trophy, X, Clock, Calendar, Activity } from 'lucide-react';
import { THEME_PALETTES } from '../constants';
import { AppTheme } from '../App';
import { ChartDataPoint } from '../services/chartUtils';

interface DashboardProps {
  portfolio: StockInvestment[];
  theme: AppTheme;
}

const Dashboard: React.FC<DashboardProps> = ({ portfolio, theme }) => {
  const palette = THEME_PALETTES[theme];
  const [celebration, setCelebration] = useState<{ show: boolean; value: number }>({ show: false, value: 0 });
  const [nextChartUpdate, setNextChartUpdate] = useState<Date>(new Date(Date.now() + 30 * 60 * 1000));

  const [highestMilestone, setHighestMilestone] = useState<number>(() => {
    const saved = localStorage.getItem('aureos_highest_milestone');
    return saved ? parseInt(saved, 10) : 0;
  });

  const [timeRange, setTimeRange] = useState<'1D' | '15D' | '30D'>('30D');

  const stats: PortfolioStats = useMemo(() => {
    let totalCost = 0;
    let currentValue = 0;
    let top: StockInvestment | undefined;
    let worst: StockInvestment | undefined;

    portfolio.forEach((s) => {
      const cost = s.buyPrice * s.shares;
      const value = s.currentPrice * s.shares;
      totalCost += cost;
      currentValue += value;
      const profitPct = ((s.currentPrice - s.buyPrice) / s.buyPrice) * 100;
      if (!top || profitPct > ((top.currentPrice - top.buyPrice) / top.buyPrice) * 100) top = s;
      if (!worst || profitPct < ((worst.currentPrice - worst.buyPrice) / worst.buyPrice) * 100) worst = s;
    });

    return {
      totalCost,
      currentValue,
      totalProfit: currentValue - totalCost,
      profitPercentage: totalCost === 0 ? 0 : ((currentValue - totalCost) / totalCost) * 100,
      topPerformer: top,
      worstPerformer: worst
    };
  }, [portfolio]);

  const trajectoryData: ChartDataPoint[] = useMemo(() => {
    if (portfolio.length === 0) return [];

    // Check if any stock has real historical prices
    const hasHistoricalData = portfolio.some(
      stock => stock.historicalPrices && stock.historicalPrices.length > 0
    );

    if (!hasHistoricalData) {
      return [];
    }

    // Find the minimum history length across all stocks
    const minLength = Math.min(
      ...portfolio
        .filter(s => s.historicalPrices && s.historicalPrices.length > 0)
        .map(s => s.historicalPrices.length)
    );

    if (minLength === 0) return [];

    // Aggregate portfolio value for each historical day
    let aggregated: ChartDataPoint[] = [];
    const now = new Date();

    for (let i = 0; i < minLength; i++) {
      let totalValue = 0;

      portfolio.forEach(stock => {
        if (stock.historicalPrices && stock.historicalPrices.length >= minLength) {
          totalValue += stock.historicalPrices[i] * stock.shares;
        }
      });

      const daysAgo = minLength - i - 1;
      const date = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
      const ts = date.toLocaleDateString([], { month: 'short', day: 'numeric' });

      aggregated.push({
        ts,
        value: parseFloat(totalValue.toFixed(2))
      });
    }

    // APPEND CURRENT VALUE FOR REAL-TIME CONTINUITY
    let liveTotalValue = 0;
    portfolio.forEach(stock => {
      liveTotalValue += stock.currentPrice * stock.shares;
    });

    aggregated.push({
      ts: 'Now',
      value: parseFloat(liveTotalValue.toFixed(2))
    });

    // Slice based on selected time range
    if (timeRange === '15D') {
      // 15 days + 'Now' point
      return aggregated.slice(-16);
    } else if (timeRange === '1D') {
      // Last historical day + 'Now' point for a jump view
      return aggregated.slice(-2);
    }

    return aggregated;
  }, [portfolio, timeRange]);

  const cardClass = theme === 'light'
    ? 'bg-white border-slate-200 shadow-sm'
    : theme === 'green' ? 'bg-emerald-900/40 border-emerald-800'
      : theme === 'blue' ? 'bg-blue-900/40 border-blue-800'
        : 'bg-slate-900 border-slate-800';

  const tooltipBg = theme === 'light' ? '#ffffff' : '#0f172a';

  if (portfolio.length === 0) {
    return (
      <div className="space-y-6 animate-in fade-in duration-700">
        <div className={`${cardClass} p-12 rounded-[3rem] border-2 border-dashed flex flex-col items-center justify-center text-center space-y-6`}>
          <div className="p-6 bg-amber-500/10 rounded-[2.5rem] animate-pulse">
            <LayoutDashboard size={48} className="text-amber-500" />
          </div>
          <div>
            <h3 className={`text-2xl font-black uppercase tracking-tighter ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>Terminal Ready</h3>
            <p className="text-slate-500 text-sm font-bold uppercase tracking-widest mt-2">No active positions detected in cloud storage.</p>
          </div>
          <div className="max-w-md">
            <p className={`text-base font-medium leading-relaxed ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
              "Aureos Quant is currently in idle mode. To activate institutional analytics and real-time tracking, please navigate to the
              <span className="text-amber-500 font-bold mx-1">Portfolio</span> tab and initialize your first equity position."
            </p>
          </div>
          <div className="flex gap-4">
            <div className="flex items-center gap-2 px-4 py-2 bg-slate-800/50 rounded-full border border-slate-700">
              <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">System Online</span>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 bg-slate-800/50 rounded-full border border-slate-700">
              <div className="w-2 h-2 rounded-full bg-blue-500"></div>
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Firestore Connected</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 relative">
      {/* Milestone Celebration Overlay */}
      {celebration.show && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 pointer-events-none">
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm animate-in fade-in duration-500 pointer-events-auto" onClick={() => setCelebration({ ...celebration, show: false })}></div>
          <div className={`relative ${cardClass} border-2 border-amber-500 shadow-[0_0_50px_rgba(245,158,11,0.3)] p-10 rounded-[2.5rem] max-w-lg w-full text-center animate-in zoom-in slide-in-from-bottom-10 duration-500 pointer-events-auto`}>
            <button
              onClick={() => setCelebration({ ...celebration, show: false })}
              className="absolute top-4 right-4 p-2 text-slate-500 hover:text-white transition-colors"
            >
              <X size={20} />
            </button>
            <div className="flex justify-center mb-6">
              <div className="relative">
                <div className="absolute inset-0 bg-amber-500 blur-2xl opacity-20 animate-pulse"></div>
                <Trophy size={80} className="text-amber-500 relative z-10" />
                <Sparkles size={32} className="absolute -top-2 -right-2 text-blue-400 animate-bounce" />
              </div>
            </div>
            <h2 className="heading-font text-4xl font-black text-white mb-2 tracking-tight">CONGRATULATIONS!</h2>
            <p className="text-slate-400 font-medium mb-6 uppercase tracking-widest text-xs">Portfolio Milestone Achieved</p>
            <div className="bg-slate-950/50 border border-slate-800 rounded-2xl p-6 mb-8">
              <p className="text-slate-500 text-sm mb-1 uppercase font-bold tracking-tighter">Net Profit Barrier Cleared</p>
              <h3 className="text-5xl font-black text-amber-500 tabular-nums">+${celebration.value.toLocaleString()}</h3>
            </div>
            <p className={`text-sm italic ${theme === 'light' ? 'text-slate-600' : 'text-slate-300'}`}>
              "In the world of quantitative trading, discipline leads to discovery. Your strategic positions have yielded exceptional returns."
            </p>
            <button
              onClick={() => setCelebration({ ...celebration, show: false })}
              className="mt-8 w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black py-4 rounded-2xl transition-all shadow-lg shadow-amber-500/20 uppercase tracking-widest text-xs"
            >
              Back to Terminal
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Net Asset Value', val: `$${stats.currentValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, icon: <DollarSign size={20} />, color: 'amber' },
          { label: 'Total Gain/Loss', val: `${stats.totalProfit >= 0 ? '+' : '-'}$${Math.abs(stats.totalProfit).toLocaleString(undefined, { minimumFractionDigits: 2 })}`, icon: stats.totalProfit >= 0 ? <TrendingUp size={20} /> : <TrendingDown size={20} />, color: stats.totalProfit >= 0 ? 'emerald' : 'red' },
          { label: 'Portfolio Yield', val: `${stats.profitPercentage.toFixed(2)}%`, icon: <Percent size={20} />, color: stats.profitPercentage >= 0 ? 'emerald' : 'red' },
          { label: 'Active Positions', val: `${portfolio.length} Assets`, icon: <LayoutDashboard size={20} />, color: 'slate' }
        ].map((m, i) => (
          <div key={i} className={`${cardClass} p-6 rounded-2xl shadow-lg relative overflow-hidden group transition-all`}>
            <div className="flex justify-between items-start mb-4">
              <div className={`p-2 rounded-lg transition-colors duration-500`} style={{ backgroundColor: `${palette.primary}20`, color: palette.primary }}>{m.icon}</div>
            </div>
            <p className={`text-sm font-medium ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>{m.label}</p>
            <h3 className={`text-2xl font-bold tabular-nums ${m.label.includes('Gain') ? (stats.totalProfit >= 0 ? 'text-emerald-500' : 'text-red-500') : (theme === 'light' ? 'text-slate-900' : 'text-white')}`}>
              {m.val}
            </h3>
          </div>
        ))}
      </div>

      <div className={`${cardClass} p-8 rounded-[3rem] shadow-xl h-[500px] relative overflow-hidden flex flex-col`}>
        <div className="flex justify-between items-center mb-6">
          <div>
            <h4 className={`text-xl font-black uppercase tracking-tighter ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>Portfolio Trajectory</h4>
            <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-1">Market Performance Hub • {timeRange} Window</p>
          </div>
          <div className="flex items-center gap-2 p-1 bg-slate-800/50 rounded-xl border border-slate-700">
            {(['1D', '15D', '30D'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setTimeRange(r)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition-all ${timeRange === r
                  ? 'bg-amber-500 text-slate-950 shadow-lg'
                  : 'text-slate-500 hover:text-white'
                  }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trajectoryData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={palette.primary} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={palette.primary} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'light' ? '#e2e8f0' : '#1e293b'} opacity={0.3} />
              <XAxis
                dataKey="ts"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: '#64748b', fontWeight: 'bold' }}
                interval="preserveStartEnd"
              />
              <YAxis
                domain={['auto', 'auto']}
                axisLine={false}
                tickLine={false}
                orientation="right"
                tick={{ fontSize: 10, fill: '#64748b', fontWeight: 'bold' }}
                tickFormatter={(val) => `$${val.toLocaleString()}`}
              />
              <Tooltip
                cursor={{ stroke: palette.primary, strokeWidth: 2, strokeDasharray: '5 5' }}
                contentStyle={{
                  backgroundColor: theme === 'light' ? '#fff' : '#0f172a',
                  borderColor: theme === 'light' ? '#e2e8f0' : '#1e293b',
                  borderRadius: '16px',
                  boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                  padding: '12px'
                }}
                itemStyle={{ color: palette.primary, fontWeight: 'bold' }}
                labelStyle={{ color: '#64748b', fontSize: '10px', textTransform: 'uppercase', marginBottom: '4px', fontWeight: 'black' }}
                formatter={(value: number) => [`$${value.toLocaleString()}`, 'Portfolio Value']}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke={palette.primary}
                strokeWidth={4}
                fillOpacity={1}
                fill="url(#colorValue)"
                animationDuration={2000}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[
          { label: 'Alpha Asset', stock: stats.topPerformer, color: 'emerald' },
          { label: 'Performance Lag', stock: stats.worstPerformer, color: 'red' }
        ].map((perf, i) => (
          <div key={i} className={`${cardClass} p-6 rounded-2xl shadow-lg relative overflow-hidden group transition-all`}>
            <h4 className={`text-xs font-bold uppercase tracking-widest mb-4 ${theme === 'light' ? 'text-slate-400' : 'text-slate-500'}`}>{perf.label}</h4>
            {perf.stock ? (
              <div className="relative z-10">
                <div className="flex items-end gap-2 mb-1">
                  <span className={`text-3xl font-bold ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>{perf.stock.symbol}</span>
                  <span className={`font-bold flex items-center gap-1 mb-1 tabular-nums ${perf.color === 'emerald' ? 'text-emerald-500' : 'text-red-500'}`}>
                    {perf.color === 'emerald' ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                    {(((perf.stock.currentPrice - perf.stock.buyPrice) / perf.stock.buyPrice) * 100).toFixed(2)}%
                  </span>
                </div>
                <p className="text-slate-500 text-sm font-medium">{perf.stock.companyName} • ${perf.stock.currentPrice.toFixed(2)}</p>
              </div>
            ) : <p className="text-slate-600">No active positions</p>}
            <div className="absolute right-0 bottom-0 opacity-5 group-hover:opacity-10 transition-opacity">
              {perf.color === 'emerald' ? <TrendingUp size={120} /> : <TrendingDown size={120} />}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Dashboard;
