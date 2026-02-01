
import React, { useMemo, useState, useEffect, useRef } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { StockInvestment } from '../types';
import { THEME_PALETTES } from '../constants';
import { Plus, Pencil, Trash2, X, Check, Activity, Search, Loader2, Tag, DollarSign } from 'lucide-react';
import { AppTheme } from '../App';
import { searchStocks } from '../services/stockService';
import { SoldStock } from '../types';

interface PortfolioProps {
  portfolio: StockInvestment[];
  setPortfolio: React.Dispatch<React.SetStateAction<StockInvestment[]>>;
  soldStocks: SoldStock[];
  setSoldStocks: React.Dispatch<React.SetStateAction<SoldStock[]>>;
  theme: AppTheme;
}

const Portfolio: React.FC<PortfolioProps> = ({ portfolio, setPortfolio, soldStocks, setSoldStocks, theme }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSellModalOpen, setIsSellModalOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [sellingStock, setSellingStock] = useState<StockInvestment | null>(null);
  const [soldPriceInput, setSoldPriceInput] = useState<number>(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [formData, setFormData] = useState<StockInvestment>({
    symbol: '', companyName: '', shares: 0, buyPrice: 0, currentPrice: 0, sector: 'Technology', historicalPrices: []
  });
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  const palette = THEME_PALETTES[theme];
  const prevPrices = useRef<{ [key: string]: number }>({});
  const [priceDirections, setPriceDirections] = useState<{ [key: string]: 'up' | 'down' | null }>({});

  useEffect(() => {
    const newDirections: { [key: string]: 'up' | 'down' | null } = {};
    portfolio.forEach(stock => {
      const prev = prevPrices.current[stock.symbol];
      if (prev !== undefined && prev !== stock.currentPrice) newDirections[stock.symbol] = stock.currentPrice > prev ? 'up' : 'down';
      prevPrices.current[stock.symbol] = stock.currentPrice;
    });
    setPriceDirections(newDirections);
    const timer = setTimeout(() => setPriceDirections({}), 1500);
    return () => clearTimeout(timer);
  }, [portfolio]);

  const pieData = useMemo(() => {
    return portfolio.map(s => ({ name: s.symbol, value: s.shares * s.currentPrice })).sort((a, b) => b.value - a.value);
  }, [portfolio]);

  const filteredPortfolio = useMemo(() => {
    return portfolio.filter(s => s.symbol.toLowerCase().includes(searchTerm.toLowerCase()) || s.companyName.toLowerCase().includes(searchTerm.toLowerCase()));
  }, [portfolio, searchTerm]);

  // Debounced search logic
  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (formData.symbol.length > 1 && showDropdown) {
        setIsSearching(true);
        const results = await searchStocks(formData.symbol);
        setSearchResults(results);
        setIsSearching(false);
      } else {
        setSearchResults([]);
      }
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [formData.symbol, showDropdown]);

  const cardClass = theme === 'light' ? 'bg-white border-slate-200 shadow-sm'
    : theme === 'green' ? 'bg-emerald-900/40 border-emerald-800'
      : theme === 'blue' ? 'bg-blue-900/40 border-blue-800'
        : 'bg-slate-900 border-slate-800';

  const tableHeaderClass = theme === 'light' ? 'bg-slate-50 text-slate-500' : 'bg-slate-950/50 text-slate-500';

  const handleOpenAddModal = () => {
    setEditingIndex(null);
    setFormData({
      symbol: '',
      companyName: '',
      shares: 0,
      buyPrice: 0,
      currentPrice: 0,
      sector: 'Technology',
      historicalPrices: []
    });
    setSearchResults([]);
    setShowDropdown(false);
    setIsModalOpen(true);
  };

  const handleOpenSellModal = (stock: StockInvestment) => {
    setSellingStock(stock);
    setSoldPriceInput(stock.currentPrice);
    setIsSellModalOpen(true);
  };

  const handleSellConfirm = () => {
    if (!sellingStock) return;

    const profit = (soldPriceInput - sellingStock.buyPrice) * sellingStock.shares;
    const realized: SoldStock = {
      symbol: sellingStock.symbol,
      companyName: sellingStock.companyName,
      shares: sellingStock.shares,
      buyPrice: sellingStock.buyPrice,
      soldPrice: soldPriceInput,
      totalProfit: profit,
      soldAt: new Date().toISOString()
    };

    setSoldStocks(prev => [realized, ...prev]);
    setPortfolio(prev => prev.filter(s => s.symbol !== sellingStock.symbol));
    setIsSellModalOpen(false);
    alert(`Successfully sold ${sellingStock.symbol} at $${soldPriceInput.toFixed(2)}`);
  };

  const validateForm = () => {
    if (!formData.symbol.trim()) {
      alert('Ticker symbol is required.');
      return false;
    }
    if (!formData.companyName.trim()) {
      alert('Company name is required.');
      return false;
    }
    if (formData.shares <= 0) {
      alert('Shares quantity must be greater than 0.');
      return false;
    }
    if (formData.buyPrice <= 0) {
      alert('Buy price must be greater than 0.');
      return false;
    }
    return true;
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`${cardClass} lg:col-span-1 p-6 rounded-3xl shadow-xl flex flex-col items-center`}>
          <div className="w-full flex justify-between items-center mb-4">
            <h4 className={`text-lg font-bold ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>Asset Mix</h4>
            <div className="animate-pulse" style={{ color: palette.primary }}><Activity size={16} /></div>
          </div>
          <div className="w-full h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value">
                  {pieData.map((_, index) => <Cell key={`cell-${index}`} fill={palette.chart[index % palette.chart.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: theme === 'light' ? '#fff' : '#0f172a', borderColor: palette.grid, borderRadius: '12px' }} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`${cardClass} lg:col-span-2 rounded-3xl shadow-xl overflow-hidden flex flex-col`}>
          <div className={`p-6 border-b flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center ${theme === 'light' ? 'border-slate-100 bg-white' : 'border-slate-800 bg-slate-900/50'}`}>
            <div>
              <h4 className={`text-lg font-bold ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>Institutional Holdings</h4>
              <p className="text-xs text-slate-500">Real-time valuation of active positions</p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
              <div className="relative group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-amber-500 transition-colors" size={16} />
                <input type="text" placeholder="Search Ticker..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className={`border rounded-xl pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all w-full sm:w-48 ${theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-slate-950 border-slate-800 text-white'}`} />
              </div>
              <button onClick={handleOpenAddModal} className="flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2 rounded-xl text-sm font-bold transition-all transform hover:scale-105 whitespace-nowrap">
                <Plus size={18} /> Add Stocks
              </button>
            </div>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left">
              <thead>
                <tr className={`${tableHeaderClass} text-xs font-bold uppercase tracking-wider`}>
                  <th className="px-6 py-4">Security</th>
                  <th className="px-6 py-4">Position</th>
                  <th className="px-6 py-4">Last Price</th>
                  <th className="px-6 py-4">Bought Price</th>
                  <th className="px-6 py-4">Total Value</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {filteredPortfolio.length > 0 ? (
                  filteredPortfolio.map((s) => {
                    const profitPct = ((s.currentPrice - s.buyPrice) / s.buyPrice) * 100;
                    const dir = priceDirections[s.symbol];
                    return (
                      <tr key={s.symbol} className="hover:bg-slate-800/20 transition-colors group">
                        <td className="px-6 py-4">
                          <div className={`font-bold transition-colors uppercase tracking-tight ${theme === 'light' ? 'text-slate-900 group-hover:text-amber-600' : 'text-white group-hover:text-amber-400'}`}>{s.symbol}</div>
                          <div className="text-[10px] text-slate-500 font-bold uppercase">{s.sector}</div>
                        </td>
                        <td className="px-6 py-4">
                          <div className={`font-medium ${theme === 'light' ? 'text-slate-600' : 'text-slate-300'}`}>{s.shares} Sh.</div>
                          <div className="text-[10px] text-slate-500">Avg ${s.buyPrice.toFixed(2)}</div>
                        </td>
                        <td className={`px-6 py-4 transition-colors duration-500 ${dir === 'up' ? 'text-emerald-500 bg-emerald-500/5' : dir === 'down' ? 'text-red-500 bg-red-500/5' : (theme === 'light' ? 'text-slate-900' : 'text-white')}`}>
                          <div className="font-bold tabular-nums">${s.currentPrice.toFixed(2)}</div>
                          <div className={`text-[10px] font-bold ${profitPct >= 0 ? 'text-emerald-500/70' : 'text-red-500/70'}`}>{profitPct >= 0 ? '+' : ''}{profitPct.toFixed(2)}%</div>
                        </td>
                        <td className="px-6 py-4">
                          <div className={`font-bold tabular-nums ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>${s.buyPrice.toFixed(2)}</div>
                        </td>
                        <td className="px-6 py-4">
                          <div className={`font-bold tabular-nums ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>${(s.currentPrice * s.shares).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end gap-1 opacity-10 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => handleOpenSellModal(s)} className="p-1.5 hover:text-emerald-400 text-slate-500 transition-colors" title="Sell Assets"><Tag size={14} /></button>
                            <button onClick={() => { setEditingIndex(portfolio.findIndex(p => p.symbol === s.symbol)); setFormData(s); setIsModalOpen(true); }} className="p-1.5 hover:text-blue-400 text-slate-500 transition-colors"><Pencil size={14} /></button>
                            <button onClick={() => { if (confirm(`Remove ${s.symbol}?`)) setPortfolio(p => p.filter(item => item.symbol !== s.symbol)); }} className="p-1.5 hover:text-red-400 text-slate-500 transition-colors"><Trash2 size={14} /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center">
                      <div className="flex flex-col items-center justify-center space-y-3">
                        <Activity className="w-10 h-10 text-slate-700 opacity-20" />
                        <div>
                          <p className={`text-sm font-bold uppercase tracking-widest ${theme === 'light' ? 'text-slate-400' : 'text-slate-500'}`}>No Assets Detected</p>
                          <p className="text-xs text-slate-500 mt-1 uppercase font-black">Add one to get started.</p>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {/* Sell Confirmation Modal */}
      {isSellModalOpen && sellingStock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-300">
          <div className={`${cardClass} w-full max-w-md rounded-[2.5rem] border-2 shadow-2xl p-8 animate-in zoom-in duration-300`}>
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className={`text-2xl font-black tracking-tighter ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>LIQUIDATE ASSET</h3>
                <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mt-1">Market Exit Terminal</p>
              </div>
              <button onClick={() => setIsSellModalOpen(false)} className="p-2 hover:bg-slate-800/10 rounded-full transition-colors">
                <X size={24} className="text-slate-500" />
              </button>
            </div>

            <div className="space-y-6">
              <div className="p-5 rounded-3xl bg-slate-950/40 border border-slate-800">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[10px] font-black text-slate-500 uppercase">Equity</span>
                  <span className="text-lg font-black text-white">{sellingStock.symbol}</span>
                </div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[10px] font-black text-slate-500 uppercase">Shares</span>
                  <span className="text-sm font-bold text-slate-300">{sellingStock.shares}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black text-slate-500 uppercase">Cost Basis</span>
                  <span className="text-sm font-bold text-slate-300">${sellingStock.buyPrice.toFixed(2)}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Sold Price (USD)</label>
                <div className="relative">
                  <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-500" size={16} />
                  <input
                    type="number"
                    value={soldPriceInput || ''}
                    onChange={(e) => setSoldPriceInput(parseFloat(e.target.value) || 0)}
                    className={`w-full border rounded-2xl pl-10 pr-4 py-4 text-xl font-black focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all ${theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-slate-950 border-slate-800 text-white'}`}
                  />
                </div>
              </div>

              <div className="p-5 rounded-3xl bg-emerald-500/5 border border-emerald-500/10 flex justify-between items-center">
                <span className="text-[10px] font-black text-emerald-500 uppercase">Projected realized P&L</span>
                <span className={`text-xl font-black ${(soldPriceInput - sellingStock.buyPrice) >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                  {((soldPriceInput - sellingStock.buyPrice) * sellingStock.shares) >= 0 ? '+' : ''}
                  ${((soldPriceInput - sellingStock.buyPrice) * sellingStock.shares).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>

              <button
                onClick={handleSellConfirm}
                className="w-full py-4 rounded-2xl text-xs font-black uppercase tracking-widest bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-all shadow-xl shadow-emerald-500/20"
              >
                Confirm Sell Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal logic for Adding/Editing Stocks */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-300">
          <div className={`${cardClass} w-full max-w-lg rounded-[2.5rem] border-2 shadow-2xl p-8 animate-in zoom-in duration-300`}>
            <div className="flex justify-between items-center mb-8">
              <div>
                <h3 className={`text-2xl font-black tracking-tighter ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>
                  {editingIndex !== null ? 'RECONFIGURE ASSET' : 'INITIALIZE POSITION'}
                </h3>
                <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest mt-1">
                  Terminal Query • Internal Asset Manager
                </p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-800/10 rounded-full transition-colors">
                <X size={24} className="text-slate-500" />
              </button>
            </div>

            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5 relative">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Ticker Symbol</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={formData.symbol}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase();
                        setFormData({ ...formData, symbol: val });
                        if (val.length > 0) {
                          setShowDropdown(true);
                        } else {
                          setShowDropdown(false);
                          setSearchResults([]);
                        }
                      }}
                      onFocus={() => {
                        if (formData.symbol.length > 0) setShowDropdown(true);
                      }}
                      placeholder="e.g. AAPL"
                      className={`w-full border rounded-2xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all ${theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-slate-950 border-slate-800 text-white'}`}
                    />
                    {isSearching && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 text-amber-500 animate-spin" size={16} />}
                  </div>

                  {showDropdown && (formData.symbol.length > 1 || searchResults.length > 0) && (
                    <div className={`absolute z-[63] left-0 right-0 mt-1 max-h-64 overflow-y-auto border rounded-xl shadow-2xl ${theme === 'light' ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
                      {isSearching && searchResults.length === 0 && (
                        <div className="px-4 py-3 text-xs text-slate-500 font-bold animate-pulse">Searching global markets...</div>
                      )}
                      {!isSearching && searchResults.length === 0 && formData.symbol.length > 1 && (
                        <div className="px-4 py-3 text-xs text-slate-500 font-bold">No assets found.</div>
                      )}
                      {searchResults.map((res: any) => (
                        <button
                          key={res.symbol}
                          onClick={() => {
                            setFormData({ ...formData, symbol: res.symbol, companyName: res.name });
                            setShowDropdown(false);
                            setSearchResults([]);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-amber-500/10 flex flex-col transition-colors border-b last:border-b-0 ${theme === 'light' ? 'border-slate-100' : 'border-slate-800'}`}
                        >
                          <div className="flex justify-between items-center w-full">
                            <span className={`text-sm font-black ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>{res.symbol}</span>
                            <span className="text-[10px] text-amber-500/70 font-black px-1.5 py-0.5 rounded border border-amber-500/20">{res.type}</span>
                          </div>
                          <span className="text-[10px] text-slate-500 font-bold truncate mt-0.5">{res.name} • {res.region}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Sector</label>
                  <select
                    value={formData.sector}
                    onChange={(e) => setFormData({ ...formData, sector: e.target.value })}
                    className={`w-full border rounded-2xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all ${theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-slate-950 border-slate-800 text-white'}`}
                  >
                    <option>Technology</option>
                    <option>Finance</option>
                    <option>Energy</option>
                    <option>Healthcare</option>
                    <option>Consumer</option>
                    <option>Crypto</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Company Entity Name</label>
                <input
                  type="text"
                  value={formData.companyName}
                  onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                  placeholder="e.g. Bitcoin Core Foundation"
                  className={`w-full border rounded-2xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all ${theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-slate-950 border-slate-800 text-white'}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Share Quantity</label>
                  <input
                    type="number"
                    value={formData.shares || ''}
                    onChange={(e) => setFormData({ ...formData, shares: parseFloat(e.target.value) || 0 })}
                    placeholder="0.00"
                    className={`w-full border rounded-2xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all ${theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-slate-950 border-slate-800 text-white'}`}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Buy Price (USD)</label>
                  <input
                    type="number"
                    value={formData.buyPrice || ''}
                    onChange={(e) => setFormData({ ...formData, buyPrice: parseFloat(e.target.value) || 0 })}
                    placeholder="0.00"
                    className={`w-full border rounded-2xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all ${theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-slate-950 border-slate-800 text-white'}`}
                  />
                </div>
              </div>

              <div className="flex gap-4 pt-4">
                <button
                  onClick={() => setIsModalOpen(false)}
                  className={`flex-1 px-6 py-4 rounded-2xl text-xs font-black uppercase tracking-widest border transition-all ${theme === 'light' ? 'border-slate-200 text-slate-500 hover:bg-slate-50' : 'border-slate-800 text-slate-500 hover:bg-white/5'}`}
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    if (!validateForm()) return;

                    const newStock = { ...formData, currentPrice: formData.currentPrice || formData.buyPrice };
                    if (editingIndex !== null) {
                      const updated = [...portfolio];
                      updated[editingIndex] = newStock;
                      setPortfolio(updated);
                    } else {
                      setPortfolio([...portfolio, newStock]);
                    }
                    setIsModalOpen(false);
                    setFormData({ symbol: '', companyName: '', shares: 0, buyPrice: 0, currentPrice: 0, sector: 'Technology', historicalPrices: [] });
                  }}
                  className="flex-1 px-6 py-4 rounded-2xl text-xs font-black uppercase tracking-widest bg-amber-500 text-slate-950 hover:bg-amber-400 transition-all shadow-xl shadow-amber-500/20"
                >
                  Confirm Entry
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Portfolio;
