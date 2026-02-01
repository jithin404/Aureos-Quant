
import React, { useState, useEffect, useMemo } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { StockInvestment } from '../types';
import { THEME_PALETTES } from '../constants';
import { AppTheme } from '../App';
import { Activity, Clock, TrendingUp, TrendingDown, ChevronRight, List, Calendar, Info } from 'lucide-react';
import { ChartDataPoint } from '../services/chartUtils';

interface YourStocksProps {
  portfolio: StockInvestment[];
  theme: AppTheme;
}


const YourStocks: React.FC<YourStocksProps> = ({ portfolio, theme }) => {
  const [selectedStock, setSelectedStock] = useState<StockInvestment | null>(portfolio[0] || null);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Convert historical prices array to chart data format
  const buildChartData = (stock: StockInvestment): ChartDataPoint[] => {
    if (!stock.historicalPrices || stock.historicalPrices.length === 0) {
      // Fallback: just show current price as a flat line
      return [{ ts: 'Now', value: stock.currentPrice }];
    }

    const now = new Date();
    const length = stock.historicalPrices.length;

    const historyData = stock.historicalPrices.map((price, index) => {
      const daysAgo = length - index - 1;
      const date = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
      const ts = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
      return { ts, value: price };
    });

    // Append current live price
    historyData.push({
      ts: 'Now',
      value: stock.currentPrice
    });

    return historyData;
  };

  const refreshChart = () => {
    if (!selectedStock) return;
    setIsRefreshing(true);
    // Use real historical prices from the stock
    setChartData(buildChartData(selectedStock));
    setTimeout(() => setIsRefreshing(false), 300);
  };

  useEffect(() => {
    if (selectedStock) refreshChart();
  }, [selectedStock]);

  // Update selected stock when portfolio updates (e.g., prices refresh)
  useEffect(() => {
    if (selectedStock) {
      const updated = portfolio.find(s => s.symbol === selectedStock.symbol);
      if (updated && updated !== selectedStock) {
        setSelectedStock(updated);
      }
    }
  }, [portfolio]);

  const priceTrend = useMemo(() => {
    if (chartData.length < 2) return 'neutral';
    const first = chartData[0].value;
    const last = chartData[chartData.length - 1].value;
    return last >= first ? 'up' : 'down';
  }, [chartData]);

  const cardClass = theme === 'light' ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800';

  const sidebarItemClass = (symbol: string) => {
    const isActive = selectedStock?.symbol === symbol;
    const base = "w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between group";
    if (theme === 'light') {
      return isActive
        ? `${base} bg-amber-50 border-amber-200 shadow-sm ring-1 ring-amber-500/20`
        : `${base} bg-white border-slate-100 hover:border-slate-300 hover:bg-slate-50`;
    }
    return isActive
      ? `${base} bg-amber-500/10 border-amber-500/30 shadow-lg shadow-amber-500/5`
      : `${base} bg-slate-900/50 border-slate-800 hover:border-slate-700 hover:bg-slate-800/50`;
  };

  const chartColor = priceTrend === 'up' ? '#10b981' : '#ef4444';

  return (
    <div className="flex flex-col lg:flex-row gap-8 animate-in fade-in duration-500 h-full">
      {/* Sidebar List of Stocks */}
      <div className="w-full lg:w-80 flex flex-col gap-3 max-h-[calc(100vh-200px)] overflow-y-auto pr-2 scrollbar-thin">
        <div className="flex items-center gap-2 px-2 mb-2">
          <List size={14} className="text-amber-500" />
          <h3 className={`text-xs font-black uppercase tracking-[0.2em] ${theme === 'light' ? 'text-slate-400' : 'text-slate-500'}`}>Equity Positions</h3>
        </div>
        {portfolio.map((stock) => (
          <button
            key={stock.symbol}
            onClick={() => setSelectedStock(stock)}
            className={sidebarItemClass(stock.symbol)}
          >
            <div className="flex-1 min-w-0 pr-4">
              <div className={`text-lg font-black tracking-tighter leading-none mb-1 ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>{stock.symbol}</div>
              <div className="text-[10px] text-slate-500 font-black uppercase truncate tracking-tight">{stock.companyName}</div>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className={`text-sm font-bold tabular-nums ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>${stock.currentPrice.toFixed(2)}</div>
                <div className={`text-[10px] font-black ${stock.currentPrice >= stock.buyPrice ? 'text-emerald-500' : 'text-red-500'}`}>
                  {stock.currentPrice >= stock.buyPrice ? '+' : ''}{((stock.currentPrice - stock.buyPrice) / stock.buyPrice * 100).toFixed(2)}%
                </div>
              </div>
              <ChevronRight size={14} className={`flex-shrink-0 transition-transform ${selectedStock?.symbol === stock.symbol ? 'rotate-90 text-amber-500' : 'text-slate-600'}`} />
            </div>
          </button>
        ))}
      </div>

      {/* Main Chart Area */}
      <div className={`flex-1 ${cardClass} border rounded-[2.5rem] p-8 shadow-2xl flex flex-col min-h-[500px] relative overflow-hidden`}>
        {isRefreshing && (
          <div className="absolute top-0 left-0 w-full h-1 bg-amber-500/20 z-50">
            <div className="h-full bg-amber-500 animate-[loading_1s_ease-in-out_infinite]"></div>
          </div>
        )}

        {selectedStock ? (
          <>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-6">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-1">
                  <h3 className={`text-4xl font-black tracking-tighter ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>{selectedStock.companyName}</h3>
                  <span className={`px-2 py-1 rounded-lg text-xs font-black bg-slate-800 text-slate-400`}>{selectedStock.symbol}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Activity size={12} className="text-emerald-500" />
                  <p className="text-slate-500 text-sm font-medium">Terminal Live • Systematic Analysis</p>
                </div>
              </div>

              <div className="text-right">
                <div className={`text-5xl font-black tabular-nums tracking-tighter ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>
                  ${selectedStock.currentPrice.toFixed(2)}
                </div>
                <div className={`flex items-center justify-end gap-2 font-bold ${priceTrend === 'up' ? 'text-emerald-500' : 'text-red-500'}`}>
                  {priceTrend === 'up' ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
                  <span className="text-lg">${(Math.abs(chartData[chartData.length - 1]?.value - chartData[0]?.value) || 0).toFixed(2)}</span>
                  <span className="text-xs text-slate-500 font-medium">(30D Delta)</span>
                </div>
                <div className="mt-1 flex items-center justify-end gap-1.5">
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Entry:</span>
                  <span className={`text-sm font-bold ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>${selectedStock.buyPrice.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="flex-1 w-full min-h-[350px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="googleColor" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={chartColor} stopOpacity={0.1} />
                      <stop offset="95%" stopColor={chartColor} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'light' ? '#e2e8f0' : '#1e293b'} opacity={0.5} />
                  <XAxis
                    dataKey="ts"
                    hide={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    domain={['auto', 'auto']}
                    hide={false}
                    axisLine={false}
                    tickLine={false}
                    orientation="right"
                    tick={{ fontSize: 10, fill: '#64748b' }}
                  />
                  <Tooltip
                    cursor={{ stroke: '#64748b', strokeWidth: 1, strokeDasharray: '5 5' }}
                    contentStyle={{
                      backgroundColor: theme === 'light' ? '#fff' : '#0f172a',
                      borderColor: theme === 'light' ? '#e2e8f0' : '#1e293b',
                      borderRadius: '12px',
                    }}
                    labelStyle={{ color: '#64748b', fontSize: '10px', textTransform: 'uppercase' }}
                  />
                  <ReferenceLine
                    y={selectedStock.buyPrice}
                    stroke="#f59e0b"
                    strokeDasharray="5 5"
                    label={{ position: 'left', value: 'BUY', fill: '#f59e0b', fontSize: 10, fontWeight: 'bold' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke={chartColor}
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#googleColor)"
                    animationDuration={1500}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-8 flex items-center justify-between pt-6 border-t border-slate-800">
              <div className="flex gap-2">
                <div className="px-4 py-2 rounded-xl text-[10px] font-black transition-all border bg-amber-500 border-amber-500 text-slate-950 shadow-lg shadow-amber-500/20">
                  30D
                </div>
                <div className="px-4 py-2 rounded-xl text-[10px] font-black text-slate-600 flex items-center gap-1">
                  <Activity size={10} className="text-emerald-500" />
                  Real API Data
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase">
                  <Calendar size={12} className="text-amber-500" />
                  Scale: 30D
                </div>
                <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase">
                  <Info size={12} className="text-blue-500" />
                  Terminal: {new Date().toLocaleDateString()}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
            <Activity size={48} className="mb-4 opacity-20" />
            <p className="font-bold uppercase tracking-widest text-xs">Select a position to initialize terminal</p>
          </div>
        )}
      </div>

      <style>{`
        @keyframes loading {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(200%); }
        }
        .scrollbar-thin::-webkit-scrollbar {
          width: 4px;
        }
        .scrollbar-thin::-webkit-scrollbar-track {
          background: transparent;
        }
        .scrollbar-thin::-webkit-scrollbar-thumb {
          background: #334155;
          border-radius: 10px;
        }
      `}</style>
    </div>
  );
};

export default YourStocks;
