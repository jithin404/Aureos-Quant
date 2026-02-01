
export interface User {
  id: string;
  name: string;
  email: string;
}

export interface StockInvestment {
  symbol: string;
  companyName: string;
  shares: number;
  buyPrice: number;
  currentPrice: number;
  sector: string;
  historicalPrices: number[]; // Array of exactly 30 points for the last 30 days
}

export interface PortfolioStats {
  totalCost: number;
  currentValue: number;
  totalProfit: number;
  profitPercentage: number;
  topPerformer?: StockInvestment;
  worstPerformer?: StockInvestment;
}

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  url: string;
  timestamp: string;
  sentiment: 'positive' | 'negative' | 'neutral';
  relatedStocks: string[];
}

export interface AIPrediction {
  symbol: string;
  recommendation: 'BUY' | 'SELL' | 'HOLD';
  reasoning: string;
  targetPrice: number;
  confidence: number;
  shortTermTrend: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  longTermTrend: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  indicators: {
    rsi: number;
    sma50: number;
    sma200: number;
  };
}

export interface SoldStock {
  symbol: string;
  companyName: string;
  shares: number;
  buyPrice: number;
  soldPrice: number;
  totalProfit: number;
  soldAt: string;
}
