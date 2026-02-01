import React, { useMemo, useState } from 'react';
import { SoldStock } from '../types';
import { AppTheme } from '../App';
import { TrendingUp, TrendingDown, Target, Clock, ArrowDownRight, ArrowUpRight, History, Pencil, Trash2, X, DollarSign, Check } from 'lucide-react';

interface ProfitLossProps {
    soldStocks: SoldStock[];
    setSoldStocks: React.Dispatch<React.SetStateAction<SoldStock[]>>;
    theme: AppTheme;
}

const ProfitLoss: React.FC<ProfitLossProps> = ({ soldStocks, setSoldStocks, theme }) => {
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [editFormData, setEditFormData] = useState<SoldStock | null>(null);

    const stats = useMemo(() => {
        let totalPnl = 0;
        let winCount = 0;

        soldStocks.forEach(s => {
            totalPnl += s.totalProfit;
            if (s.totalProfit >= 0) winCount++;
        });

        return {
            totalPnl,
            winRate: soldStocks.length > 0 ? (winCount / soldStocks.length) * 100 : 0,
            tradesCount: soldStocks.length
        };
    }, [soldStocks]);

    const cardClass = theme === 'light' ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-900 border-slate-800 shadow-xl';
    const tableHeaderClass = theme === 'light' ? 'bg-slate-50 text-slate-500' : 'bg-slate-950/50 text-slate-500';

    const handleOpenEdit = (idx: number) => {
        setEditingIndex(idx);
        setEditFormData({ ...soldStocks[idx] });
        setIsEditModalOpen(true);
    };

    const handleEditConfirm = () => {
        if (editingIndex === null || !editFormData) return;

        const updated = [...soldStocks];
        // Recalculate profit based on new inputs
        const profit = (editFormData.soldPrice - editFormData.buyPrice) * editFormData.shares;
        updated[editingIndex] = { ...editFormData, totalProfit: profit };

        setSoldStocks(updated);
        setIsEditModalOpen(false);
    };

    const handleDelete = (idx: number) => {
        if (confirm("Permanently delete this trade from history? This action cannot be undone.")) {
            setSoldStocks(prev => prev.filter((_, i) => i !== idx));
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className={`${cardClass} p-8 rounded-[2.5rem] border-2 relative overflow-hidden group`}>
                    <div className="flex justify-between items-start mb-4 relative z-10">
                        <div className="p-3 bg-emerald-500/10 rounded-2xl"><TrendingUp className="text-emerald-500" size={24} /></div>
                    </div>
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-1">Realized P&L</p>
                    <h3 className={`text-4xl font-black tabular-nums tracking-tighter ${stats.totalPnl >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                        {stats.totalPnl >= 0 ? '+' : ''}${Math.abs(stats.totalPnl).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </h3>
                </div>

                <div className={`${cardClass} p-8 rounded-[2.5rem] border-2 relative overflow-hidden group`}>
                    <div className="flex justify-between items-start mb-4 relative z-10">
                        <div className="p-3 bg-blue-500/10 rounded-2xl"><Target className="text-blue-500" size={24} /></div>
                    </div>
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-1">Win Rate</p>
                    <h3 className={`text-4xl font-black tabular-nums tracking-tighter ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>
                        {stats.winRate.toFixed(1)}%
                    </h3>
                </div>

                <div className={`${cardClass} p-8 rounded-[2.5rem] border-2 relative overflow-hidden group`}>
                    <div className="flex justify-between items-start mb-4 relative z-10">
                        <div className="p-3 bg-amber-500/10 rounded-2xl"><History className="text-amber-500" size={24} /></div>
                    </div>
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-1">Closed Orders</p>
                    <h3 className={`text-4xl font-black tabular-nums tracking-tighter ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>
                        {stats.tradesCount}
                    </h3>
                </div>
            </div>

            <div className={`${cardClass} border-2 rounded-[3rem] overflow-hidden`}>
                <div className="p-8 border-b border-slate-800/20 flex justify-between items-center">
                    <div>
                        <h4 className={`text-xl font-black uppercase tracking-tighter ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>Trade Ledger</h4>
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mt-1">Audit-Ready Historical Execution</p>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className={`${tableHeaderClass} text-[10px] font-black uppercase tracking-widest`}>
                                <th className="px-8 py-5">Asset</th>
                                <th className="px-8 py-5">Position</th>
                                <th className="px-8 py-5">Entry Price</th>
                                <th className="px-8 py-5">Exit Price</th>
                                <th className="px-8 py-5">Realized P&L</th>
                                <th className="px-8 py-5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/10">
                            {soldStocks.length > 0 ? (
                                soldStocks.map((s, idx) => {
                                    const pnlPct = ((s.soldPrice - s.buyPrice) / s.buyPrice) * 100;
                                    return (
                                        <tr key={idx} className="hover:bg-slate-800/5 transition-colors group">
                                            <td className="px-8 py-6">
                                                <div className={`font-black tracking-tighter text-lg ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>{s.symbol}</div>
                                                <div className="text-[10px] text-slate-500 font-bold truncate max-w-[150px]">{s.companyName}</div>
                                            </td>
                                            <td className="px-8 py-6">
                                                <div className={`font-bold ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>{s.shares} Sh.</div>
                                            </td>
                                            <td className="px-8 py-6">
                                                <div className={`font-bold tabular-nums ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>${s.buyPrice.toFixed(2)}</div>
                                            </td>
                                            <td className="px-8 py-6">
                                                <div className={`font-bold tabular-nums ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>${s.soldPrice.toFixed(2)}</div>
                                            </td>
                                            <td className="px-8 py-6">
                                                <div className={`flex items-center gap-2 font-black tabular-nums ${s.totalProfit >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                                                    {s.totalProfit >= 0 ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                                                    <div>
                                                        <div>{s.totalProfit >= 0 ? '+' : ''}${Math.abs(s.totalProfit).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                                                        <div className="text-[10px] opacity-70">{pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-8 py-6 text-right">
                                                <div className="flex justify-end gap-2 opacity-20 group-hover:opacity-100 transition-opacity">
                                                    <button onClick={() => handleOpenEdit(idx)} className="p-2 hover:bg-blue-500/10 hover:text-blue-500 rounded-lg transition-all" title="Edit Entry"><Pencil size={14} /></button>
                                                    <button onClick={() => handleDelete(idx)} className="p-2 hover:bg-red-500/10 hover:text-red-500 rounded-lg transition-all" title="Delete Entry"><Trash2 size={14} /></button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={6} className="px-8 py-20 text-center">
                                        <div className="flex flex-col items-center justify-center opacity-20">
                                            <History size={64} className="mb-4" />
                                            <p className="text-sm font-black uppercase tracking-[0.2em]">No realized positions recorded</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Edit Modal */}
            {isEditModalOpen && editFormData && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className={`${cardClass} w-full max-w-md rounded-[2.5rem] border-2 shadow-2xl p-8 animate-in zoom-in duration-300`}>
                        <div className="flex justify-between items-center mb-6">
                            <div>
                                <h3 className={`text-2xl font-black tracking-tighter ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>AUDIT TRADE</h3>
                                <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest mt-1">Manual Ledger Adjustment</p>
                            </div>
                            <button onClick={() => setIsEditModalOpen(false)} className="p-2 hover:bg-slate-800/10 rounded-full transition-colors">
                                <X size={24} className="text-slate-500" />
                            </button>
                        </div>

                        <div className="space-y-6">
                            <div className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Shares</label>
                                    <input
                                        type="number"
                                        value={editFormData.shares}
                                        onChange={(e) => setEditFormData({ ...editFormData, shares: parseFloat(e.target.value) || 0 })}
                                        className={`w-full border rounded-2xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all ${theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-slate-950 border-slate-800 text-white'}`}
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Buy Price</label>
                                        <div className="relative">
                                            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={12} />
                                            <input
                                                type="number"
                                                value={editFormData.buyPrice}
                                                onChange={(e) => setEditFormData({ ...editFormData, buyPrice: parseFloat(e.target.value) || 0 })}
                                                className={`w-full border rounded-2xl pl-8 pr-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all ${theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-slate-950 border-slate-800 text-white'}`}
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Sold Price</label>
                                        <div className="relative">
                                            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-500" size={12} />
                                            <input
                                                type="number"
                                                value={editFormData.soldPrice}
                                                onChange={(e) => setEditFormData({ ...editFormData, soldPrice: parseFloat(e.target.value) || 0 })}
                                                className={`w-full border rounded-2xl pl-8 pr-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all ${theme === 'light' ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-slate-950 border-slate-800 text-white'}`}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="p-5 rounded-3xl bg-amber-500/5 border border-amber-500/10 flex justify-between items-center">
                                <span className="text-[10px] font-black text-amber-500 uppercase">Recalculated P&L</span>
                                <span className={`text-xl font-black ${(editFormData.soldPrice - editFormData.buyPrice) >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                                    {((editFormData.soldPrice - editFormData.buyPrice) * editFormData.shares) >= 0 ? '+' : '-'}
                                    ${Math.abs((editFormData.soldPrice - editFormData.buyPrice) * editFormData.shares).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </span>
                            </div>

                            <button
                                onClick={handleEditConfirm}
                                className="w-full py-4 rounded-2xl text-xs font-black uppercase tracking-widest bg-amber-500 text-slate-950 hover:bg-amber-400 transition-all shadow-xl shadow-amber-500/20 flex items-center justify-center gap-2"
                            >
                                <Check size={16} /> Update Ledger Entry
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ProfitLoss;
