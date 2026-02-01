import { StockInvestment, NewsItem } from '../types';
import { db } from './firebase-config';
import { doc, getDoc, setDoc, updateDoc, increment, Timestamp } from 'firebase/firestore';

const ALPHA_VANTAGE_BASE_URL = 'https://www.alphavantage.co/query';
const API_KEY = import.meta.env.VITE_ALPHA_VANTAGE_API_KEY;

/**
 * Checks and updates the global API usage quota in Firestore.
 * Alpha Vantage free tier has a 25 requests/day limit.
 */
export const checkAndDecrementQuota = async (cost: number = 1): Promise<boolean> => {
    if (!API_KEY || API_KEY === 'your api key' || API_KEY === 'your_alpha_vantage_api_key_here') return false;

    try {
        const todayStr = new Date().toISOString().split('T')[0];
        const quotaRef = doc(db, 'system', 'api_usage');
        const quotaSnap = await getDoc(quotaRef);

        let currentUsage = 0;
        let lastDate = '';

        if (quotaSnap.exists()) {
            const data = quotaSnap.data();
            currentUsage = data.usage || 0;
            lastDate = data.date || '';
        }

        // Reset usage if it's a new day
        if (lastDate !== todayStr) {
            await setDoc(quotaRef, { usage: cost, date: todayStr });
            return true;
        }

        // Check if we're exceeding the limit (25)
        if (currentUsage + cost > 25) {
            console.warn('Alpha Vantage Global API Quota Exceeded');
            return false;
        }

        await updateDoc(quotaRef, { usage: increment(cost) });
        return true;
    } catch (error) {
        console.error('Error checking global API quota:', error);
        return false; // Fail safe (don't call API if quota check fails)
    }
};

export const fetchStockPrice = async (symbol: string) => {
    if (!API_KEY || API_KEY === 'your api key') {
        console.warn('Alpha Vantage API key not set, using mock data');
        return null;
    }

    // Check quota before calling the actual API
    const hasQuota = await checkAndDecrementQuota(1);
    if (!hasQuota) return null;

    try {
        const response = await fetch(`${ALPHA_VANTAGE_BASE_URL}?function=GLOBAL_QUOTE&symbol=${symbol}&apikey=${API_KEY}`);
        const data = await response.json();

        if (data['Global Quote']) {
            const quote = data['Global Quote'];
            return {
                price: parseFloat(quote['05. price']),
                changePercent: quote['10. change percent']
            };
        }
        return null;
    } catch (error) {
        console.error(`Error fetching stock price for ${symbol}:`, error);
        return null;
    }
};

export const fetchHistoricalPrices = async (symbol: string, currentPrice: number): Promise<number[]> => {
    if (!API_KEY || API_KEY === 'your api key' || API_KEY === 'your_alpha_vantage_api_key_here') {
        console.warn('Alpha Vantage API key not set, generating interpolated historical data');
        return generateFallbackHistory(currentPrice, symbol);
    }

    // Check quota before calling the actual API (Historical data is expensive)
    const hasQuota = await checkAndDecrementQuota(1);
    if (!hasQuota) {
        console.warn(`Quota limit: Using fallback history for ${symbol}`);
        return generateFallbackHistory(currentPrice, symbol);
    }

    try {
        const response = await fetch(
            `${ALPHA_VANTAGE_BASE_URL}?function=TIME_SERIES_DAILY&symbol=${symbol}&outputsize=compact&apikey=${API_KEY}`
        );
        const data = await response.json();
        // ... (rest of the function remains similar)

        if (data['Time Series (Daily)']) {
            const timeSeries = data['Time Series (Daily)'];
            const dates = Object.keys(timeSeries).sort(); // Sort ascending (oldest first)

            // Get the last 30 days of closing prices
            const last30Dates = dates.slice(-30);
            const prices = last30Dates.map(date => parseFloat(timeSeries[date]['4. close']));

            console.log(`Fetched 30-day history for ${symbol}:`, prices.length, 'data points');
            return prices;
        }

        // Handle API rate limit or other issues
        if (data.Note || data.Information) {
            console.warn('Alpha Vantage API limit or info:', data.Note || data.Information);
            return generateFallbackHistory(currentPrice, symbol);
        }

        return generateFallbackHistory(currentPrice, symbol);
    } catch (error) {
        console.error(`Error fetching historical prices for ${symbol}:`, error);
        return generateFallbackHistory(currentPrice, symbol);
    }
};

/**
 * Generates realistic fallback historical prices when API is unavailable.
 * Uses a deterministic walk-back algorithm based on symbol hash to ensure consistency.
 */
const generateFallbackHistory = (currentPrice: number, symbol: string): number[] => {
    const history: number[] = new Array(30);
    let price = currentPrice;

    // Seed based on symbol for deterministic results
    let hash = 0;
    for (let i = 0; i < symbol.length; i++) {
        hash = ((hash << 5) - hash) + symbol.charCodeAt(i);
        hash = hash & hash;
    }

    // Generate 30 days of prices walking backwards from current
    for (let i = 29; i >= 0; i--) {
        history[i] = parseFloat(price.toFixed(2));

        // Deterministic pseudo-random change based on symbol and day
        const seedValue = Math.sin(hash + i) * 10000;
        const rand = seedValue - Math.floor(seedValue);

        // Small daily volatility (0.5% max) - realistic for most stocks
        const change = (rand - 0.5) * 0.01;
        price = price / (1 + change);
    }

    return history;
};

export const getUserPortfolio = async (userId: string): Promise<{
    stocks: StockInvestment[],
    soldStocks: any[],
    hasDoc: boolean
}> => {
    try {
        const docRef = doc(db, 'portfolios', userId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            const data = docSnap.data();
            return {
                stocks: data.stocks || [],
                soldStocks: data.soldStocks || [],
                hasDoc: true
            };
        }
        return { stocks: [], soldStocks: [], hasDoc: false };
    } catch (error) {
        console.error("Error fetching portfolio from Firestore:", error);
        return { stocks: [], soldStocks: [], hasDoc: false };
    }
};

export const saveUserPortfolio = async (userId: string, stocks: StockInvestment[], soldStocks: any[]) => {
    try {
        const docRef = doc(db, 'portfolios', userId);
        await setDoc(docRef, {
            stocks,
            soldStocks,
            updatedAt: new Date().toISOString()
        }, { merge: true });
    } catch (error) {
        console.error("Error saving portfolio to Firestore:", error);
    }
};

export const searchStocks = async (query: string) => {
    if (!query) return [];

    // Realistic mock data for common queries when API key is missing
    const mockCompanies = [
        { symbol: 'AAPL', name: 'Apple Inc.', type: 'Equity', region: 'United States' },
        { symbol: 'GOOGL', name: 'Alphabet Inc.', type: 'Equity', region: 'United States' },
        { symbol: 'MSFT', name: 'Microsoft Corporation', type: 'Equity', region: 'United States' },
        { symbol: 'AMZN', name: 'Amazon.com, Inc.', type: 'Equity', region: 'United States' },
        { symbol: 'TSLA', name: 'Tesla, Inc.', type: 'Equity', region: 'United States' },
        { symbol: 'META', name: 'Meta Platforms, Inc.', type: 'Equity', region: 'United States' },
        { symbol: 'NVDA', name: 'NVIDIA Corporation', type: 'Equity', region: 'United States' },
        { symbol: 'NFLX', name: 'Netflix, Inc.', type: 'Equity', region: 'United States' },
        { symbol: 'BTC', name: 'Bitcoin', type: 'Digital Currency', region: 'Global' },
        { symbol: 'ETH', name: 'Ethereum', type: 'Digital Currency', region: 'Global' },
    ];

    if (!API_KEY || API_KEY === 'your_alpha_vantage_api_key_here') {
        return mockCompanies.filter(c =>
            c.symbol.toLowerCase().includes(query.toLowerCase()) ||
            c.name.toLowerCase().includes(query.toLowerCase())
        );
    }

    try {
        const response = await fetch(`${ALPHA_VANTAGE_BASE_URL}?function=SYMBOL_SEARCH&keywords=${query}&apikey=${API_KEY}`);
        const data = await response.json();

        if (data.bestMatches) {
            return data.bestMatches.map((match: any) => ({
                symbol: match['1. symbol'],
                name: match['2. name'],
                type: match['3. type'],
                region: match['4. region']
            }));
        }

        // If API limit reached or no results, fallback to filtered mock data
        if (data.Note || data.Information) {
            console.warn('Alpha Vantage API limit reached or info:', data.Note || data.Information);
            return mockCompanies.filter(c =>
                c.symbol.toLowerCase().includes(query.toLowerCase()) ||
                c.name.toLowerCase().includes(query.toLowerCase())
            );
        }

        return [];
    } catch (error) {
        console.error('Error searching stocks:', error);
        return mockCompanies.filter(c =>
            c.symbol.toLowerCase().includes(query.toLowerCase()) ||
            c.name.toLowerCase().includes(query.toLowerCase())
        );
    }
};


export const fetchMarketNews = async (symbols: string[]): Promise<{ items: NewsItem[], error?: string }> => {
    if (!API_KEY || API_KEY === 'your api key') {
        console.warn('Alpha Vantage API key not set, news fetching disabled');
        return { items: [], error: 'API key not configured' };
    }

    try {
        const tickers = symbols.join(',');
        const response = await fetch(`${ALPHA_VANTAGE_BASE_URL}?function=NEWS_SENTIMENT&tickers=${tickers}&apikey=${API_KEY}`);
        const data = await response.json();

        if (data.feed) {
            const items = data.feed.map((item: any) => ({
                id: item.url,
                title: item.title,
                summary: item.summary,
                source: item.source,
                url: item.url,
                timestamp: formatTimestamp(item.time_published),
                sentiment: mapSentiment(item.overall_sentiment_label),
                relatedStocks: item.ticker_sentiment?.map((ts: any) => ts.ticker) || []
            }));
            return { items };
        }

        if (data.Note || data.Information) {
            const msg = data.Note || data.Information;
            console.warn('Alpha Vantage API limit or info:', msg);
            return { items: [], error: msg.includes('rate limit') ? 'Rate limit reached' : msg };
        }

        return { items: [], error: 'Unknown API response format' };
    } catch (error: any) {
        console.error('Error fetching market news:', error);
        return { items: [], error: error.message || 'Network error' };
    }
};

const mapSentiment = (label: string): 'positive' | 'negative' | 'neutral' => {
    const l = label.toLowerCase();
    if (l.includes('bullish')) return 'positive';
    if (l.includes('bearish')) return 'negative';
    return 'neutral';
};

const formatTimestamp = (ts: string): string => {
    try {
        // Format: 20231024T153000 -> 2023-10-24T15:30:00
        const year = ts.substring(0, 4);
        const month = ts.substring(4, 6);
        const day = ts.substring(6, 8);
        const hour = ts.substring(9, 11);
        const minute = ts.substring(11, 13);
        const date = new Date(`${year}-${month}-${day}T${hour}:${minute}:00`);
        return date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    } catch (e) {
        return ts;
    }
};

/**
 * Note: Alpha Vantage has rate limits on free keys (25 requests per day).
 * In a real app, you would implement caching or a proxy server.
 */
