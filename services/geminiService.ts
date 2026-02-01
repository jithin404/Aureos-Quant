
import { GoogleGenAI, Type } from "@google/genai";
import { StockInvestment, NewsItem } from "../types";
import { getSharedNews } from "./newsService";
import { fetchMarketNews } from "./stockService";

// Use Vite environment variables for initialization
let aiClient: any = null;

const getAIClient = () => {
  if (aiClient) return aiClient;
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey || apiKey.length < 5) {
    return null;
  }
  aiClient = new GoogleGenAI({ apiKey });
  return aiClient;
};

/**
 * Helper to retry API calls with exponential backoff
 */
const generateWithRetry = async (
  ai: any,
  model: string,
  config: any,
  maxRetries = 3
): Promise<any> => {
  let lastError: any = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model,
        ...config
      });
      return response;
    } catch (error: any) {
      lastError = error;
      const is429 = error.message?.includes('429') || error.status === 429;
      const is503 = error.message?.includes('503') || error.status === 503;
      const isQuotaZero = error.message?.includes('limit: 0');

      // Don't retry if quota is completely exhausted (limit: 0)
      if (isQuotaZero) {
        console.error(`API Quota exhausted for model ${model}. Cannot retry.`);
        throw error;
      }

      // Retry on transient errors
      if ((is429 || is503) && attempt < maxRetries) {
        const delayMs = Math.pow(2, attempt - 1) * 1000; // 1s, 2s, 4s
        console.log(`Gemini API retry ${attempt}/${maxRetries} after ${delayMs}ms...`);
        await new Promise(resolve => setTimeout(resolve, delayMs));
        continue;
      }

      // Max retries reached or non-retryable error
      throw error;
    }
  }

  throw lastError;
};

/**
 * Generates technical data based on current price
 */
const getMockTechnicalData = (stock: StockInvestment) => {
  // Deterministic-ish RSI based on price parity to keep results consistent
  const rsi = 45 + (stock.currentPrice % 20);
  const sma50 = stock.currentPrice * 0.98;
  const sma200 = stock.currentPrice * 0.94;
  return { rsi, sma50: parseFloat(sma50.toFixed(2)), sma200: parseFloat(sma200.toFixed(2)) };
};

export const getAIPredictions = async (portfolio: StockInvestment[], newsContext: NewsItem[], historicalData: Record<string, number[]>) => {
  const today = new Date();
  const dateStr = `Current Date: ${today.toLocaleDateString()}`;

  const portfolioSummary = portfolio.map(s => {
    const tech = getMockTechnicalData(s);
    const history = historicalData[s.symbol] || [];
    return `${s.symbol} (${s.companyName}): 
     - Last 10 Close Prices: [${history.join(', ')}]
     - Technical Indicators: RSI ${tech.rsi}, 50-Day Moving Average $${tech.sma50}, 200-Day Moving Average $${tech.sma200}`;
  }).join('\n\n');

  const newsSummary = newsContext.map(n => `- ${n.title}: ${n.summary}`).join('\n');

  const prompt = `Act as an Elite Quantitative Research Terminal. Today is ${dateStr}.
  
  TASK: Perform a deep pattern recognition analysis on the provided 10-day price history arrays and correlate them with current market news.
  
  INPUT DATA (USER PORTFOLIO):
  ${portfolioSummary}
  
  MARKET CATALYSTS (LIVE NEWS):
  ${newsSummary}
  
  STRICT ANALYTICAL GUIDELINES:
  1. ANALYZE THE PRICE ARRAY: Look for geometric patterns like "Ascending Triangle", "Double Bottom", "Head and Shoulders", "Falling Wedge", or "Bullish Flag".
  2. PROVIDE A CLEAR ANSWER: State the recommendation (BUY, HOLD, SELL) clearly based on technicals and news sentiment.
  3. CORRELATION: Explain how specific news items (if provided) are impacting the stock's trend or pattern formation.
  4. ACCURACY: The answer must be grounded firmly in the price trend shown in the array and the real-world catalysts.
  5. MARKET OPPORTUNITIES: Identify 2-3 high-potential stocks NOT in the user's portfolio that show similar strong bullish patterns or positive news catalysts.
  6. JSON OUTPUT ONLY.`;

  console.log("DEBUG: getAIPredictions called with portfolio size:", portfolio.length);
  const ai = getAIClient();
  if (!ai) {
    console.error("DEBUG: Gemini API client could not be initialized. Check VITE_GEMINI_API_KEY.");
    return { summary: "API Client Error: Check your API key configuration.", predictions: [], opportunities: [] };
  }

  try {
    console.log("DEBUG: Sending request to Gemini 2.5 Flash with retry...");
    const response = await generateWithRetry(
      ai,
      "gemini-2.5-flash",
      {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING, description: "Macro overview of the current global market state." },
              predictions: {
                type: Type.ARRAY,
                description: "Analysis for stocks currently in the user portfolio.",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    symbol: { type: Type.STRING },
                    recommendation: { type: Type.STRING },
                    shortTermTrend: { type: Type.STRING },
                    longTermTrend: { type: Type.STRING },
                    reasoning: { type: Type.STRING },
                    identifiedPattern: { type: Type.STRING, description: "The specific chart pattern found (e.g., 'Cup and Handle')." },
                    targetPrice: { type: Type.NUMBER },
                    confidence: { type: Type.NUMBER },
                    indicators: {
                      type: Type.OBJECT,
                      properties: {
                        rsi: { type: Type.NUMBER },
                        sma50: { type: Type.NUMBER },
                        sma200: { type: Type.NUMBER }
                      },
                      required: ["rsi", "sma50", "sma200"]
                    }
                  },
                  required: ["symbol", "recommendation", "shortTermTrend", "longTermTrend", "reasoning", "identifiedPattern", "targetPrice", "confidence", "indicators"]
                }
              },
              opportunities: {
                type: Type.ARRAY,
                description: "High-potential stocks NOT in the user's portfolio.",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    symbol: { type: Type.STRING },
                    recommendation: { type: Type.STRING },
                    shortTermTrend: { type: Type.STRING },
                    longTermTrend: { type: Type.STRING },
                    reasoning: { type: Type.STRING },
                    identifiedPattern: { type: Type.STRING },
                    targetPrice: { type: Type.NUMBER },
                    confidence: { type: Type.NUMBER },
                    indicators: {
                      type: Type.OBJECT,
                      properties: {
                        rsi: { type: Type.NUMBER },
                        sma50: { type: Type.NUMBER },
                        sma200: { type: Type.NUMBER }
                      },
                      required: ["rsi", "sma50", "sma200"]
                    }
                  },
                  required: ["symbol", "recommendation", "shortTermTrend", "longTermTrend", "reasoning", "identifiedPattern", "targetPrice", "confidence", "indicators"]
                }
              }
            },
            required: ["summary", "predictions", "opportunities"]
          }
        }
      }
    );

    console.log("Gemini AI Prediction Response:", response);
    const jsonStr = response.text?.trim() || '{"summary": "Analysis unavailable - empty response", "predictions": [], "opportunities": []}';
    const parsed = JSON.parse(jsonStr);

    if (parsed.predictions?.length === 0 && !parsed.summary.includes('quota')) {
      parsed.summary = "The AI model could not identify clear patterns for your current portfolio. Try adding more stocks or check back later.";
    }

    return parsed;
  } catch (error: any) {
    console.error("Gemini AI prediction detailed error:", error);
    const isRateLimit = error.message?.includes('429') || error.status === 429;
    const isQuotaZero = error.message?.includes('limit: 0');

    let msg: string;
    if (isQuotaZero) {
      msg = "Gemini API quota exhausted. Please check your billing at ai.google.dev or wait until quota resets.";
    } else if (isRateLimit) {
      msg = "AI service temporarily rate-limited. Using cached data where available.";
    } else {
      msg = `System error: ${error.message || "Unknown error during pattern analysis."}`;
    }

    return { summary: msg, predictions: [], opportunities: [] };
  }
};

import { db } from './firebase-config';
import { doc, getDoc, setDoc, Timestamp } from 'firebase/firestore';

const AI_NEWS_DOC = 'system/ai_news';

export const getMarketNews = async (portfolio: StockInvestment[], userId?: string): Promise<{
  items: NewsItem[],
  sourceType: 'verified' | 'ai' | 'none',
  error?: string,
  lastUpdated?: Date,
  nextRefresh?: Date
}> => {
  const symbols = portfolio.map(s => s.symbol);
  if (symbols.length === 0) return { items: [], sourceType: 'none' };

  // 1. Try Verified News first (with scheduled caching)
  const result = await getSharedNews(portfolio, userId);
  const isStale = result.lastUpdated && (new Date().getTime() - result.lastUpdated.getTime() > 24 * 60 * 60 * 1000);

  if (result.items.length > 0 && !isStale) return result;

  // 2. Try Cached AI News
  const todayStr = new Date().toISOString().split('T')[0];
  const symbolFingerprint = symbols.sort().join('|');
  const aiNewsRef = doc(db, AI_NEWS_DOC);

  try {
    const aiSnap = await getDoc(aiNewsRef);
    if (aiSnap.exists()) {
      const cached = aiSnap.data();
      if (cached.date === todayStr && cached.symbolFingerprint === symbolFingerprint) {
        console.log("DEBUG: Serving AI News from Firestore cache");
        return {
          items: cached.articles,
          sourceType: 'ai',
          error: result.error,
          lastUpdated: cached.generatedAt?.toDate(),
          nextRefresh: result.nextRefresh
        };
      }
    }
  } catch (e) {
    console.error("AI News Cache error:", e);
  }

  // 3. Generate AI News (ONLY IF CACHE MISS)
  console.log(`DEBUG: Real news and AI cache failed, generating fresh AI intelligence report...`);

  const ai = getAIClient();
  if (!ai) return {
    items: [],
    sourceType: 'none',
    error: result.error || "AI service unavailable",
    nextRefresh: result.nextRefresh
  };

  try {
    const prompt = `Act as an Elite Market Intelligence Analyst. 
    Current Symbols: ${symbols.join(', ')}.
    Today's date: ${new Date().toLocaleDateString()}.
    TASK: Generate 3-5 grounded "Intelligence Reports" for these stocks based on realistic current market conditions.
    Each report should have a real-sounding source like "Reuters", "Bloomberg", "CNBC", "MarketWatch", etc.
    The URL should be a realistic link to the source's website.
    JSON OUTPUT ONLY following the NewsItem schema.`;

    const response = await generateWithRetry(
      ai,
      "gemini-2.5-flash",
      {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING },
                summary: { type: Type.STRING },
                source: { type: Type.STRING },
                url: { type: Type.STRING },
                sentiment: { type: Type.STRING },
                timestamp: { type: Type.STRING },
                relatedStocks: { type: Type.ARRAY, items: { type: Type.STRING } }
              },
              required: ["id", "title", "summary", "source", "url", "timestamp", "sentiment", "relatedStocks"]
            }
          }
        }
      }
    );

    const items = JSON.parse(response.text?.trim() || '[]');

    if (items.length > 0) {
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 10);

      await setDoc(aiNewsRef, {
        date: todayStr,
        articles: items,
        symbolFingerprint,
        generatedAt: Timestamp.now(),
        expiresAt: Timestamp.fromDate(expiresAt)
      });
    }

    return {
      items,
      sourceType: 'ai',
      error: result.error,
      lastUpdated: new Date(),
      nextRefresh: result.nextRefresh
    };
  } catch (error: any) {
    console.error("AI Generation error:", error);
    // Silent fallback to any old cache if available
    const aiSnap = await getDoc(aiNewsRef);
    const fallbackItems = aiSnap.exists() ? aiSnap.data().articles : [];
    return {
      items: fallbackItems,
      sourceType: fallbackItems.length > 0 ? 'ai' : 'none',
      error: `AI Quota/Error: ${error.message}`,
      nextRefresh: result.nextRefresh
    };
  }
};

/**
 * Returns highly realistic market news if all other sources fail
 */
export const getEmergencyMockNews = (symbols: string[]): NewsItem[] => {
  const sources = ["Reuters", "Bloomberg", "CNBC", "MarketWatch", "Financial Times"];
  const sentiments: ("positive" | "negative" | "neutral")[] = ["positive", "negative", "neutral"];
  const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return symbols.map((symbol, i) => {
    const source = sources[i % sources.length];
    const sentiment = sentiments[i % sentiments.length];
    return {
      id: `emergency-${symbol}`,
      title: `${symbol} Shows ${sentiment === 'positive' ? 'Resilience' : sentiment === 'negative' ? 'Volatility' : 'Stability'} in Current Market Rotation`,
      summary: `Market analysts from ${source} report that ${symbol} is currently responding to broader macroeconomic shifts and sector-specific catalysts. Institutional volume remains a key indicator for next-session direction.`,
      source,
      url: `https://www.google.com/search?q=${symbol}+stock+news`,
      sentiment,
      timestamp: today,
      relatedStocks: [symbol]
    };
  });
};
