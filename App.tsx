
import React, { useState, useEffect } from 'react';
import { User, StockInvestment } from './types';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import Portfolio from './components/Portfolio';
import News from './components/News';
import AIPredictions from './components/AIPredictions';
import YourStocks from './components/YourStocks';
import Settings from './components/Settings';
import ProfitLoss from './components/ProfitLoss';
import { LayoutDashboard, PieChart, Newspaper, BrainCircuit, LogOut, TrendingUp, Settings as SettingsIcon, LineChart, Landmark } from 'lucide-react';
import { fetchStockPrice, fetchHistoricalPrices, getUserPortfolio, saveUserPortfolio } from './services/stockService';

export type AppTheme = 'dark' | 'green' | 'blue' | 'light';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'portfolio' | 'your-stocks' | 'news' | 'ai' | 'settings' | 'profit-loss'>('dashboard');
  const [portfolio, setPortfolio] = useState<StockInvestment[]>([]);
  const [soldStocks, setSoldStocks] = useState<any[]>([]);
  const [theme, setTheme] = useState<AppTheme>('dark');
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [hasDoc, setHasDoc] = useState(false);

  // Auth and Theme restoration
  useEffect(() => {
    const savedUser = localStorage.getItem('aureos_user');
    if (savedUser) setUser(JSON.parse(savedUser));

    const savedTheme = localStorage.getItem('aureos_theme') as AppTheme;
    if (savedTheme) setTheme(savedTheme);
  }, []);

  // Fetch portfolio from Firestore when user is authenticated
  useEffect(() => {
    if (!user) {
      setPortfolio([]);
      setSoldStocks([]);
      setHasDoc(false);
      return;
    }

    const loadPortfolio = async () => {
      const { stocks, soldStocks: savedSold, hasDoc: docExists } = await getUserPortfolio(user.id);
      setPortfolio(stocks);
      setSoldStocks(savedSold);
      setHasDoc(docExists);

      // Fetch real stock prices and historical data with caching logic
      const updatedPortfolio = await Promise.all(stocks.map(async (stock) => {
        const lastUpdated = (stock as any).lastUpdated ? new Date((stock as any).lastUpdated).getTime() : 0;
        const now = Date.now();

        // 1. Fetch current price (max once every 15 mins)
        let currentPrice = stock.currentPrice;
        if (now - lastUpdated > 15 * 60 * 1000) {
          const realData = await fetchStockPrice(stock.symbol);
          if (realData) currentPrice = realData.price;
        }

        // 2. Fetch historical prices (max once every 24 hours)
        let historicalPrices = stock.historicalPrices;
        const isHistoryStale = !historicalPrices || historicalPrices.length < 30 || (now - lastUpdated > 24 * 60 * 60 * 1000);

        if (isHistoryStale) {
          historicalPrices = await fetchHistoricalPrices(stock.symbol, currentPrice);
        }

        return {
          ...stock,
          currentPrice,
          historicalPrices,
          lastUpdated: now
        };
      }));

      setPortfolio(updatedPortfolio);
      setIsInitialLoad(false);
    };

    loadPortfolio();
  }, [user]);

  // Save portfolio to Firestore (debounced)
  useEffect(() => {
    if (!user || isInitialLoad) return;

    // Only save if there's actual data to save, 
    // or if a document already exists (to allow clearing it)
    if (portfolio.length === 0 && soldStocks.length === 0 && !hasDoc) return;

    const timeoutId = setTimeout(() => {
      saveUserPortfolio(user.id, portfolio, soldStocks);
      if (portfolio.length > 0 || soldStocks.length > 0) setHasDoc(true);
    }, 1000); // Reduced debounce to 1 second

    // Ensure we attempt to save on unload if there are pending changes
    const handleBeforeUnload = () => {
      saveUserPortfolio(user.id, portfolio, soldStocks);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [portfolio, soldStocks, user, isInitialLoad, hasDoc]);

  // Save user and theme to localStorage
  useEffect(() => {
    if (user) {
      localStorage.setItem('aureos_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('aureos_user');
    }
  }, [user]);

  useEffect(() => {
    localStorage.setItem('aureos_theme', theme);
  }, [theme]);

  // Price fluctuation simulation
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => {
      setPortfolio(prevPortfolio => {
        return prevPortfolio.map(stock => {
          const volatility = 0.002;
          const change = (Math.random() * volatility * 2) - volatility;
          return {
            ...stock,
            currentPrice: parseFloat((stock.currentPrice * (1 + change)).toFixed(2))
          };
        });
      });
      setLastUpdate(new Date());
    }, 5000);
    return () => clearInterval(interval);
  }, [user]);

  const handleLogin = (u: User) => {
    setUser(u);
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('aureos_user');
  };

  if (!user) return <Auth onAuthSuccess={handleLogin} />;

  const themeClasses = {
    dark: 'bg-slate-950 text-slate-100',
    green: 'bg-emerald-950 text-emerald-50',
    blue: 'bg-blue-950 text-blue-50',
    light: 'bg-slate-50 text-slate-900'
  };

  const navItemClass = (tab: string) => {
    const isActive = activeTab === tab;
    const base = "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium";
    if (theme === 'light') {
      return isActive ? `${base} bg-amber-600 text-white shadow-md` : `${base} text-slate-600 hover:bg-slate-200`;
    }
    const activeColors = {
      dark: 'bg-amber-500/10 text-amber-500 border border-amber-500/20',
      green: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
      blue: 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
    };
    const inactiveColors = {
      dark: 'text-slate-400 hover:text-slate-200 hover:bg-slate-800',
      green: 'text-emerald-300/60 hover:text-emerald-100 hover:bg-emerald-900',
      blue: 'text-blue-300/60 hover:text-blue-100 hover:bg-blue-900',
    };
    return isActive
      ? `${base} ${activeColors[theme]}`
      : `${base} ${inactiveColors[theme]}`;
  };

  const sidebarBg = {
    dark: 'bg-slate-900/50 border-slate-800',
    green: 'bg-emerald-900/50 border-emerald-800',
    blue: 'bg-blue-900/50 border-blue-800',
    light: 'bg-white border-slate-200 shadow-xl'
  };

  return (
    <div className={`min-h-screen flex flex-col md:flex-row transition-colors duration-500 ${themeClasses[theme]}`}>
      <nav className={`w-full md:w-64 border-r p-4 flex flex-col justify-between h-screen sticky top-0 overflow-y-auto ${sidebarBg[theme]}`}>
        <div>
          <div className="flex items-center gap-2 mb-8 px-2">
            <TrendingUp className={`${theme === 'light' ? 'text-amber-600' : 'text-amber-500'} w-8 h-8`} />
            <h1 className="heading-font text-xl font-bold tracking-tight bg-gradient-to-r from-amber-400 to-amber-600 bg-clip-text text-transparent">
              AUREOS QUANT
            </h1>
          </div>
          <div className="space-y-2">
            <button onClick={() => setActiveTab('dashboard')} className={navItemClass('dashboard')}>
              <LayoutDashboard size={20} /><span>Dashboard</span>
            </button>
            <button onClick={() => setActiveTab('portfolio')} className={navItemClass('portfolio')}>
              <PieChart size={20} /><span>Portfolio</span>
            </button>
            <button onClick={() => setActiveTab('your-stocks')} className={navItemClass('your-stocks')}>
              <LineChart size={20} /><span>Your Stocks</span>
            </button>
            <button onClick={() => setActiveTab('profit-loss')} className={navItemClass('profit-loss')}>
              <Landmark size={20} /><span>Profit/Loss</span>
            </button>
            <button onClick={() => setActiveTab('news')} className={navItemClass('news')}>
              <Newspaper size={20} /><span>Market News</span>
            </button>
            <button onClick={() => setActiveTab('ai')} className={navItemClass('ai')}>
              <BrainCircuit size={20} /><span>AI Insights</span>
            </button>
          </div>
        </div>
        <div className="pt-4 border-t border-slate-800 mt-auto space-y-2">
          <div className="px-4 py-2">
            <p className={`text-[10px] uppercase font-bold tracking-widest ${theme === 'light' ? 'text-slate-400' : 'text-slate-500'}`}>Logged in as</p>
            <p className={`text-sm font-medium truncate ${theme === 'light' ? 'text-slate-700' : 'text-slate-300'}`}>{user.name}</p>
          </div>
          <button onClick={() => setActiveTab('settings')} className={navItemClass('settings')}>
            <SettingsIcon size={20} /><span>Settings</span>
          </button>
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-500 hover:bg-red-500/10 transition-all font-medium">
            <LogOut size={20} /><span>Logout</span>
          </button>
        </div>
      </nav>
      <main className="flex-1 overflow-y-auto p-4 md:p-8">
        <header className="mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className={`text-2xl font-bold ${theme === 'light' ? 'text-slate-900' : 'text-white'}`}>
              {activeTab === 'your-stocks' ? 'Your Stocks' : activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}
            </h2>
            <p className={`${theme === 'light' ? 'text-slate-500' : 'text-slate-400'} text-xs sm:text-sm`}>
              Updated at {lastUpdate.toLocaleTimeString()} • Welcome back, {user.name.split(' ')[0]}
            </p>
          </div>
          <div className={`rounded-full px-4 py-2 flex items-center gap-2 border ${theme === 'light' ? 'bg-slate-100 border-slate-200 text-slate-600' : 'bg-slate-900 border-slate-800 text-slate-300'}`}>
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider">LIVE MARKET FEED</span>
          </div>
        </header>
        {activeTab === 'dashboard' && <Dashboard portfolio={portfolio} theme={theme} />}
        {activeTab === 'portfolio' && <Portfolio portfolio={portfolio} setPortfolio={setPortfolio} soldStocks={soldStocks} setSoldStocks={setSoldStocks} theme={theme} />}
        {activeTab === 'your-stocks' && <YourStocks portfolio={portfolio} theme={theme} />}
        {activeTab === 'news' && <News portfolio={portfolio} user={user} theme={theme} />}
        {activeTab === 'ai' && <AIPredictions portfolio={portfolio} user={user} theme={theme} />}
        {activeTab === 'profit-loss' && <ProfitLoss soldStocks={soldStocks} setSoldStocks={setSoldStocks} theme={theme} />}
        {activeTab === 'settings' && <Settings user={user} onUpdateUser={setUser} theme={theme} onUpdateTheme={setTheme} />}
      </main>
    </div>
  );
};

export default App;
