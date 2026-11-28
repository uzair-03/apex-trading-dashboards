import { useEffect, useRef, useState } from 'react';
import { GoogleGenAI, Type } from '@google/genai';
import { SystemState } from './simulator';

// AI Studio injects the free tier key into the environment
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export function useGeminiBot(
  state: SystemState, 
  executeTrade: (direction: 'LONG' | 'SHORT') => void,
  isActive: boolean
) {
  const [isThinking, setIsThinking] = useState(false);
  const [signal, setSignal] = useState<'HOLD' | 'LONG' | 'SHORT'>('HOLD');
  const [reasoning, setReasoning] = useState<string>('Awaiting market data...');
  
  const lastCallRef = useRef<number>(0);

  useEffect(() => {
    if (!isActive || state.inTrade) return;

    const checkMarket = async () => {
      const now = Date.now();
      if (now - lastCallRef.current < 5000) return; // Wait at least 5s between calls to avoid rate limits
      if (isThinking) return;

      lastCallRef.current = now;
      setIsThinking(true);

      const prompt = `You are a high-frequency trading bot designed to trade coinvection/arbitrage pairs.
Current Market Data for ${state.pair}:
- Lead Asset Price: $${state.leadPrice.toFixed(4)}
- Lag Asset Price: $${state.lagPrice.toFixed(4)}
- Spread: ${state.spread.toFixed(4)}
- Z-Score: ${state.zScore.toFixed(2)} (Over 3.0 means highly divergent, under -3.0 also divergent)
- Hurst Exponent: ${state.hurst.toFixed(2)} (Below 0.45 indicates strong mean reversion)

Make a split-second trading decision based on this tick. 
- If Z-Score is < -2.0, consider LONG (Lead went down, Lag will follow/revert).
- If Z-Score > +2.0, consider SHORT (Lead went up, Lag will follow/revert).
- If Hurst > 0.45 or Z-Score is around 0, HOLD.

Return JSON EXACTLY matching this schema:
{ "decision": "HOLD" | "LONG" | "SHORT", "reason": "Short explanation" }`;

      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                decision: {
                  type: Type.STRING,
                  enum: ['HOLD', 'LONG', 'SHORT'],
                },
                reason: {
                  type: Type.STRING,
                }
              },
              required: ['decision', 'reason']
            }
          }
        });

        const text = response.text;
        if (text) {
           const result = JSON.parse(text);
           setSignal(result.decision);
           setReasoning(result.reason);

           if (result.decision === 'LONG') {
             executeTrade('LONG');
           } else if (result.decision === 'SHORT') {
             executeTrade('SHORT');
           }
        }
      } catch (e) {
        console.error("Gemini AI API Error:", e);
        setReasoning("API Error. Rate limited or offline.");
      } finally {
        setIsThinking(false);
      }
    };

    const interval = setInterval(checkMarket, 1000);
    return () => clearInterval(interval);

  }, [isActive, state, executeTrade, isThinking]);

  return { isThinking, signal, reasoning };
}
