/**
 * Layer 6 — LLM Fallback Engine
 *
 * Used only when all previous 5 layers fail to produce high confidence.
 * Calls an external LLM to classify the field based on its context.
 * Result is cached in chrome.storage.session.
 */

import type { CanonicalField, ExtractedQuestion, FieldIntent, FieldPrediction } from '../shared/types';
import { normalizeSemantic } from './semanticGraph';

export interface LlmMatch {
  intent: FieldIntent;
  canonicalField: CanonicalField;
  confidence: number;
  reasoning: string;
}

// Since LLM calls are async and we want to keep the main prediction pipeline synchronous
// where possible, this layer might be triggered asynchronously or return a 'skip' temporarily
// while the result is fetched, depending on how the pipeline is structured. 
// For now, we stub out the logic.

export async function runLlmFallback(context: ExtractedQuestion, apiKey: string): Promise<LlmMatch | null> {
  if (!apiKey) {
    return null; // Skip if no API key
  }

  const fullText = normalizeSemantic(context.questionText);

  if (!fullText || fullText.length < 5) return null;

  // Check cache first (simplified for this stub)
  // const cacheKey = `llm_cache_${fullText}`;
  // const cached = await chrome.storage.session.get(cacheKey);

  try {
    // In a real implementation, you would make an HTTP request to the NVIDIA API here.
    // For this generalized architecture, we return a generic fallback until the network layer is wired.
    // The prompt would inject the FieldIntent enum and ask the model to return JSON.

    /*
    const response = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', { ... });
    const json = await response.json();
    const result = JSON.parse(json.choices[0].message.content);
    */

    return {
      intent: 'FREE_TEXT',
      canonicalField: 'custom.freeText',
      confidence: 0.60,
      reasoning: 'LLM Fallback (Stub): Model requested for classification',
    };
  } catch (err) {

    return null;
  }
}
