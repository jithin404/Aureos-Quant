
export type TimeRange = '1H' | '1D' | '5D' | '1M' | '1Y' | 'MAX';

export interface ChartDataPoint {
    ts: string;
    value: number;
}

/**
 * Generates a deterministic pseudo-random number based on a seed string.
 */
const seededRandom = (seed: string) => {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
        const char = seed.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32bit integer
    }
    const x = Math.sin(hash) * 10000;
    return x - Math.floor(x);
};

/**
 * Generates deterministic historical price data walk-back.
 * This ensures that for a given symbol and current price, the historical path 
 * remains the same every time it's computed.
 */
export const generateDeterministicHistory = (symbol: string, currentPrice: number, iterations: number = 30): number[] => {
    const history: number[] = new Array(iterations);
    let price = currentPrice;

    // We walk backwards from the current price
    // We use the symbol as a seed to keep the "path" stable
    for (let i = iterations - 1; i >= 0; i--) {
        history[i] = parseFloat(price.toFixed(2));

        // Use a deterministic "random" change based on symbol + day index
        const seedValue = `${symbol}-${i}`;
        const rand = seededRandom(seedValue);

        // 1.5% max daily volatility, slightly biased towards mean to prevent runaway values
        const change = (rand - 0.48) * 0.015;
        price = price / (1 + change);
    }

    return history;
};

export const generateHistoricalData = (basePrice: number, range: TimeRange): ChartDataPoint[] => {
    const points: ChartDataPoint[] = [];
    const now = new Date();

    // Legacy fallback for Dashboard.tsx until it's fully refactored to use generateDeterministicHistory
    // But we'll make it use a fixed seed to prevent the "refresh spikes" in the short term.
    let iterations = 30;
    let intervalMs = 3600000 * 24;

    for (let i = 0; i < iterations; i++) {
        const time = new Date(now.getTime() - (iterations - i) * intervalMs);
        const ts = time.toLocaleDateString([], { month: 'short', day: 'numeric' });

        // Use a fixed calculation instead of Math.random
        const trend = Math.sin(i * 0.5) * 0.05;
        const val = basePrice * (1 + trend);

        points.push({
            ts,
            value: parseFloat(val.toFixed(2))
        });
    }
    return points;
};
