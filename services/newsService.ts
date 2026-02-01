import { db } from './firebase-config';
import { doc, getDoc, setDoc, Timestamp, deleteDoc } from 'firebase/firestore';
import { NewsItem, StockInvestment } from '../types';
import { fetchMarketNews, checkAndDecrementQuota } from './stockService';
import { getEmergencyMockNews } from './geminiService';

// Cache configuration
const NEWS_CACHE_COLLECTION = 'news_cache';

// Scheduled refresh times (IST - Indian Standard Time)
const SCHEDULED_REFRESH_TIMES = [
    { hour: 9, minute: 15, label: 'Market Open' },
    { hour: 12, minute: 30, label: 'Midday' },
    { hour: 15, minute: 0, label: 'Afternoon' },
    { hour: 15, minute: 30, label: 'Market Close' },
    { hour: 17, minute: 30, label: 'Post-Market' },
    { hour: 21, minute: 0, label: 'Evening Digest' }
];

// Rate limiting
const MAX_API_CALLS_PER_DAY = 6;
const CACHE_VALIDITY_MINUTES = 30;
const VALIDITY_PERIOD_MS = CACHE_VALIDITY_MINUTES * 60 * 1000;
const NEWS_RETENTION_DAYS = 10;

interface UserNewsCacheDoc {
    userId: string;
    symbols: string[];
    symbolFingerprint: string;
    lastFetchedAt: Timestamp | null;
    nextScheduledRefresh: Timestamp | null;
    articles: NewsItem[];
    dailyApiCalls: number;
    date: string;
    expiresAt: Timestamp;
    lastQuotaErrorAt?: Timestamp;
}

type NewsUpdateCallback = (news: NewsItem[], portfolio: StockInvestment[], userId?: string) => void;
const subscribers: NewsUpdateCallback[] = [];

export const onNewsUpdate = (cb: NewsUpdateCallback) => {
    subscribers.push(cb);
};

const notifySubscribers = (news: NewsItem[], portfolio: StockInvestment[], userId?: string) => {
    subscribers.forEach(cb => cb(news, portfolio, userId));
};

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

    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(SCHEDULED_REFRESH_TIMES[0].hour, SCHEDULED_REFRESH_TIMES[0].minute, 0, 0);
    return tomorrow;
};

/**
 * Checks if within refresh window
 */
const isWithinRefreshWindow = (): { inWindow: boolean; slotLabel: string } => {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const windowSize = 15;

    for (const slot of SCHEDULED_REFRESH_TIMES) {
        const slotMinutes = slot.hour * 60 + slot.minute;
        if (Math.abs(currentMinutes - slotMinutes) <= windowSize) {
            return { inWindow: true, slotLabel: slot.label };
        }
    }
    return { inWindow: false, slotLabel: '' };
};

const createSymbolFingerprint = (symbols: string[]): string => {
    return symbols.slice().sort().join('|');
};

export const cleanupOldNews = async (userId: string): Promise<void> => {
    try {
        const cacheRef = doc(db, NEWS_CACHE_COLLECTION, userId);
        const cacheSnap = await getDoc(cacheRef);
        if (cacheSnap.exists()) {
            const data = cacheSnap.data() as UserNewsCacheDoc;
            if (data.expiresAt && data.expiresAt.toMillis() < Date.now()) {
                await deleteDoc(cacheRef);
            }
        }
    } catch (error) {
        console.error('Error cleaning up old news:', error);
    }
};

export const getSharedNews = async (
    portfolio: StockInvestment[],
    userId?: string
): Promise<{
    items: NewsItem[];
    sourceType: 'verified' | 'ai' | 'none';
    error?: string;
    lastUpdated?: Date;
    nextRefresh?: Date;
}> => {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const symbols = portfolio.map(s => s.symbol);

    if (symbols.length === 0) {
        return { items: [], sourceType: 'none' };
    }

    const symbolFingerprint = createSymbolFingerprint(symbols);
    const cacheId = userId || 'anonymous';
    const cacheRef = doc(db, NEWS_CACHE_COLLECTION, cacheId);

    try {
        const cacheSnap = await getDoc(cacheRef);
        let cache: UserNewsCacheDoc | null = cacheSnap.exists()
            ? (cacheSnap.data() as UserNewsCacheDoc)
            : null;

        const cacheAge = cache?.lastFetchedAt ? now.getTime() - cache.lastFetchedAt.toMillis() : Infinity;
        const isCacheValid = cacheAge < VALIDITY_PERIOD_MS;
        const isSameSymbols = cache?.symbolFingerprint === symbolFingerprint;
        const isDifferentDay = cache?.date !== todayStr;

        // Reset and check daily limits
        let dailyApiCalls = isDifferentDay ? 0 : (cache?.dailyApiCalls || 0);

        if (dailyApiCalls >= MAX_API_CALLS_PER_DAY) {
            return {
                items: cache?.articles || [],
                sourceType: cache?.articles?.length ? 'verified' : 'none',
                error: 'Daily refresh limit reached',
                lastUpdated: cache?.lastFetchedAt?.toDate(),
                nextRefresh: getNextScheduledRefresh()
            };
        }

        // Return cache if valid
        if (cache && isCacheValid && isSameSymbols && cache.articles.length > 0) {
            return {
                items: cache.articles,
                sourceType: 'verified',
                lastUpdated: cache.lastFetchedAt?.toDate(),
                nextRefresh: getNextScheduledRefresh()
            };
        }

        const { inWindow, slotLabel } = isWithinRefreshWindow();

        // If not in refresh window and have cache, return cache
        if (!inWindow && cache && cache.articles.length > 0 && isSameSymbols) {
            return {
                items: cache.articles,
                sourceType: 'verified',
                lastUpdated: cache.lastFetchedAt?.toDate(),
                nextRefresh: getNextScheduledRefresh()
            };
        }

        // PERFORM API FETCH - Check global quota first
        const hasQuota = await checkAndDecrementQuota(1);
        if (!hasQuota) {
            return {
                items: cache?.articles || getEmergencyMockNews(symbols),
                sourceType: cache?.articles?.length ? 'verified' : 'ai',
                error: 'Global API quota reached',
                lastUpdated: cache?.lastFetchedAt?.toDate() || now,
                nextRefresh: getNextScheduledRefresh()
            };
        }

        console.log(`Fetching fresh news for: ${symbols.join(', ')}`);
        const apiResult = await fetchMarketNews(symbols);

        if (apiResult.items && apiResult.items.length > 0) {
            const articles = apiResult.items.slice(0, 10);
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + NEWS_RETENTION_DAYS);

            const newCache: UserNewsCacheDoc = {
                userId: cacheId,
                symbols,
                symbolFingerprint,
                lastFetchedAt: Timestamp.now(),
                nextScheduledRefresh: Timestamp.fromDate(getNextScheduledRefresh()),
                articles,
                dailyApiCalls: dailyApiCalls + 1,
                date: todayStr,
                expiresAt: Timestamp.fromDate(expiresAt)
            };

            await setDoc(cacheRef, newCache);
            notifySubscribers(articles, portfolio, cacheId);

            return {
                items: articles,
                sourceType: 'verified',
                lastUpdated: now,
                nextRefresh: getNextScheduledRefresh()
            };
        } else {
            // API failed or no results, fallback to cache or emergency mock
            const fallbackArticles = (cache?.articles && cache.articles.length > 0) ? cache.articles : getEmergencyMockNews(symbols);
            return {
                items: fallbackArticles,
                sourceType: (cache?.articles && cache.articles.length > 0) ? 'verified' : 'ai',
                error: apiResult.error || 'Using market-based news',
                lastUpdated: cache?.lastFetchedAt?.toDate() || now,
                nextRefresh: getNextScheduledRefresh()
            };
        }

    } catch (error: any) {
        console.error('Error in getSharedNews:', error);
        return {
            items: getEmergencyMockNews(symbols),
            sourceType: 'ai',
            error: error.message,
            nextRefresh: getNextScheduledRefresh()
        };
    }
};

export const getScheduledRefreshTimes = () => SCHEDULED_REFRESH_TIMES;
