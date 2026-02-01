import { db } from './firebase-config';
import { doc, getDoc, setDoc, Timestamp, onSnapshot } from 'firebase/firestore';
import { StockInvestment, NewsItem, AIPrediction } from '../types';
import { getAIPredictions } from './geminiService';
import { onNewsUpdate } from './newsService';

const AI_INSIGHT_COLLECTION = 'ai_insights_v3';

// Scheduled refresh times (same as news for consistency)
const SCHEDULED_REFRESH_TIMES = [
    { hour: 9, minute: 15, label: 'Market Open' },
    { hour: 12, minute: 30, label: 'Midday' },
    { hour: 15, minute: 0, label: 'Afternoon' },
    { hour: 15, minute: 30, label: 'Market Close' },
    { hour: 17, minute: 30, label: 'Post-Market' },
    { hour: 21, minute: 0, label: 'Evening Digest' }
];

// Rate limiting - generous limit, rely on API's own rate limiting
const MAX_AI_CALLS_PER_DAY = 50;
const CACHE_VALIDITY_MINUTES = 30;
const VALIDITY_PERIOD_MS = CACHE_VALIDITY_MINUTES * 60 * 1000;

export interface AIInsightsData {
    summary: string;
    predictions: AIPrediction[];
    opportunities: AIPrediction[];
    confidence: string;
    lastUpdated: number;
    nextRefresh?: Date;
}

interface AIInsightsCache {
    date: string;
    summary: string;
    confidence: string;
    predictions: AIPrediction[];
    opportunities: AIPrediction[];
    generatedAt: Timestamp;
    expiresAt: Timestamp;
    newsFingerprint: string;
    dailyApiCalls: number;
    lastRefreshSlot: string;
}

/**
 * Gets the next scheduled refresh time
 */
const getNextScheduledRefresh = (): Date => {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    for (const slot of SCHEDULED_REFRESH_TIMES) {
        const slotMinutes = slot.hour * 60 + slot.minute;
        if (slotMinutes > currentMinutes) {
            const next = new Date(now);
            next.setHours(slot.hour, slot.minute, 0, 0);
            return next;
        }
    }

    // All slots passed, next is first slot tomorrow
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(SCHEDULED_REFRESH_TIMES[0].hour, SCHEDULED_REFRESH_TIMES[0].minute, 0, 0);
    return tomorrow;
};

/**
 * Gets the current refresh slot label if within window
 */
const getCurrentRefreshSlot = (): string | null => {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const windowSize = 15;

    for (const slot of SCHEDULED_REFRESH_TIMES) {
        const slotMinutes = slot.hour * 60 + slot.minute;
        if (Math.abs(currentMinutes - slotMinutes) <= windowSize) {
            return slot.label;
        }
    }
    return null;
};

/**
 * Creates historical data record from real portfolio data
 */
const getHistoricalDataFromPortfolio = (portfolio: StockInvestment[]) => {
    const historicalData: Record<string, number[]> = {};
    portfolio.forEach(stock => {
        if (stock.historicalPrices && stock.historicalPrices.length > 0) {
            // Use real historical prices (last 10 for AI context)
            historicalData[stock.symbol] = stock.historicalPrices.slice(-10);
        } else {
            // Fallback: generate deterministic data
            const history = [];
            const seed = stock.symbol.charCodeAt(0) + (stock.symbol.charCodeAt(1) || 0);
            let val = stock.currentPrice;
            for (let i = 0; i < 10; i++) {
                const pseudoRand = (Math.sin(seed + i) + 1) / 2;
                val = val * (0.98 + (pseudoRand * 0.04));
                history.push(parseFloat(val.toFixed(2)));
            }
            historicalData[stock.symbol] = history;
        }
    });
    return historicalData;
};

export const getCachedAIInsights = async (
    portfolio: StockInvestment[],
    newsContext: NewsItem[],
    forceRefresh: boolean = false,
    userId?: string
): Promise<{
    summary: string;
    predictions: AIPrediction[];
    opportunities: AIPrediction[];
    confidence?: string;
    error?: string;
    lastUpdated?: Date;
    nextRefresh?: Date;
}> => {
    if (portfolio.length === 0) {
        return { summary: '', predictions: [], opportunities: [], nextRefresh: getNextScheduledRefresh() };
    }

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const newsFingerprint = newsContext.map(n => n.id).sort().join('|');
    const currentSlot = getCurrentRefreshSlot();

    const cacheId = userId || 'anonymous';
    const docRef = doc(db, AI_INSIGHT_COLLECTION, cacheId);

    try {
        const docSnap = await getDoc(docRef);

        let cached: AIInsightsCache | null = docSnap.exists()
            ? docSnap.data() as AIInsightsCache
            : null;

        // Check if we should serve from cache
        const isDifferentDay = !cached || cached.date !== todayStr;
        const cacheAge = cached?.generatedAt
            ? now.getTime() - cached.generatedAt.toMillis()
            : Infinity;
        const isCacheValid = cacheAge < VALIDITY_PERIOD_MS;
        const sameNews = cached?.newsFingerprint === newsFingerprint;
        const sameSlot = cached?.lastRefreshSlot === currentSlot;

        // Reset daily count if new day
        let dailyApiCalls = isDifferentDay ? 0 : (cached?.dailyApiCalls || 0);

        // Return cache if: valid, same news, and either same slot or no current slot
        if (!forceRefresh && cached && isCacheValid && sameNews && (sameSlot || !currentSlot)) {
            console.log("DEBUG: Serving AI Insights from cache");
            return {
                summary: cached.summary,
                predictions: cached.predictions,
                opportunities: cached.opportunities || [],
                confidence: cached.confidence,
                lastUpdated: cached.generatedAt?.toDate(),
                nextRefresh: getNextScheduledRefresh()
            };
        }

        // Check rate limits
        if (dailyApiCalls >= MAX_AI_CALLS_PER_DAY) {
            console.log("DEBUG: Daily AI API limit reached, serving cache");
            return {
                summary: cached?.summary || 'Daily AI analysis limit reached. Try again tomorrow.',
                predictions: cached?.predictions || [],
                opportunities: cached?.opportunities || [],
                confidence: cached?.confidence || '0%',
                error: 'Daily limit reached',
                lastUpdated: cached?.generatedAt?.toDate(),
                nextRefresh: getNextScheduledRefresh()
            };
        }

        // Not in refresh window and have valid cache? Return cache
        if (!currentSlot && !forceRefresh && cached && cached.predictions.length > 0) {
            console.log("DEBUG: Not in refresh window, serving cached AI insights");
            return {
                summary: cached.summary,
                predictions: cached.predictions,
                opportunities: cached.opportunities || [],
                confidence: cached.confidence,
                lastUpdated: cached.generatedAt?.toDate(),
                nextRefresh: getNextScheduledRefresh()
            };
        }

        // GENERATE FRESH AI INSIGHTS
        console.log(`DEBUG: Generating fresh AI Insights (${currentSlot || 'Manual refresh'})`);

        const historicalData = getHistoricalDataFromPortfolio(portfolio);
        const freshAI = await getAIPredictions(portfolio, newsContext, historicalData);

        // Handle quota errors
        if (freshAI.predictions.length === 0 && (freshAI.summary.toLowerCase().includes('quota') || freshAI.summary.toLowerCase().includes('limit'))) {
            if (cached) {
                return {
                    summary: cached.summary,
                    predictions: cached.predictions,
                    opportunities: cached.opportunities || [],
                    confidence: cached.confidence,
                    error: freshAI.summary || 'AI quota hit, serving cached insights',
                    lastUpdated: cached.generatedAt?.toDate(),
                    nextRefresh: getNextScheduledRefresh()
                };
            }
            return {
                summary: freshAI.summary || 'AI service temporarily unavailable (Quota reached).',
                predictions: [],
                opportunities: [],
                confidence: '0%',
                nextRefresh: getNextScheduledRefresh()
            };
        }

        // Save to Firestore ONLY if it's a valid analysis
        // Prevent caching of error messages
        const isError = freshAI.summary.startsWith('System error') ||
            freshAI.summary.includes('quota') ||
            freshAI.summary.includes('unavailable');

        if (!isError) {
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + 10);

            const newCache: AIInsightsCache = {
                date: todayStr,
                summary: freshAI.summary,
                confidence: freshAI.predictions.length > 0
                    ? `${(Math.max(...freshAI.predictions.map(p => p.confidence)) * 100).toFixed(0)}%`
                    : "N/A",
                predictions: freshAI.predictions,
                opportunities: freshAI.opportunities || [],
                generatedAt: Timestamp.now(),
                expiresAt: Timestamp.fromDate(expiresAt),
                newsFingerprint,
                dailyApiCalls: dailyApiCalls + 1,
                lastRefreshSlot: currentSlot || 'manual'
            };

            await setDoc(docRef, newCache);

            return {
                ...freshAI,
                confidence: newCache.confidence,
                lastUpdated: new Date(),
                nextRefresh: getNextScheduledRefresh()
            };
        } else {
            // Return result but don't cache it
            return {
                ...freshAI,
                confidence: '0%',
                lastUpdated: new Date(),
                nextRefresh: getNextScheduledRefresh()
            };
        }

    } catch (error: any) {
        console.error("Error in getCachedAIInsights:", error);

        // Fallback to cache
        try {
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                const cached = docSnap.data() as AIInsightsCache;
                return {
                    summary: cached.summary,
                    predictions: cached.predictions,
                    opportunities: cached.opportunities || [],
                    confidence: cached.confidence,
                    error: error.message,
                    lastUpdated: cached.generatedAt?.toDate(),
                    nextRefresh: getNextScheduledRefresh()
                };
            }
        } catch (e) {
            // Ignore cache read error
        }

        return {
            summary: 'System error. Serving offline mode.',
            predictions: [],
            opportunities: [],
            confidence: '0%',
            nextRefresh: getNextScheduledRefresh()
        };
    }
};

/**
 * Reactive subscription for UI components
 */
export const subscribeToAIInsights = (callback: (data: AIInsightsData & { isEmpty?: boolean }) => void) => {
    const savedUser = localStorage.getItem('aureos_user');
    const userId = savedUser ? (JSON.parse(savedUser) as any).id : 'anonymous';

    const docRef = doc(db, AI_INSIGHT_COLLECTION, userId);
    return onSnapshot(docRef, (snapshot) => {
        if (snapshot.exists()) {
            const data = snapshot.data() as AIInsightsCache;
            callback({
                summary: data.summary,
                predictions: data.predictions,
                opportunities: data.opportunities || [],
                confidence: data.confidence,
                lastUpdated: data.generatedAt.toMillis(),
                nextRefresh: getNextScheduledRefresh(),
                isEmpty: false
            });
        } else {
            // Document doesn't exist yet - signal to component to trigger initial fetch
            callback({
                summary: '',
                predictions: [],
                opportunities: [],
                confidence: '0%',
                lastUpdated: Date.now(),
                nextRefresh: getNextScheduledRefresh(),
                isEmpty: true
            });
        }
    });
};

/**
 * Orchestrator function called by newsService
 */
const triggerAIUpdate = async (
    portfolio: StockInvestment[],
    newsContext: NewsItem[],
    userId?: string
) => {
    console.log("DEBUG: triggerAIUpdate executing...");
    return getCachedAIInsights(portfolio, newsContext, false, userId);
};

// Auto-register with news service on module load
onNewsUpdate((news, portfolio, userId) => {
    console.log("AI SERVICE: News update detected, queuing AI refresh...");
    triggerAIUpdate(portfolio, news, userId);
});

/**
 * Get scheduled refresh times for display
 */
export const getAIScheduledRefreshTimes = () => SCHEDULED_REFRESH_TIMES;
