import { EXPERIMENTS_CATALOG } from '../../frontend/src/data/experimentsCatalog.js';
import type { ExperimentBlueprint } from '../../frontend/src/types/experiment.js';
import { env } from '../config/env.js';

export interface ArchitectResult {
  source: 'catalog-match' | 'gemini-architect' | 'deterministic-architect';
  matchedScore: number;
  blueprint: ExperimentBlueprint;
  relatedExperiments: Array<{ id: string; number: number; title: string; category: string }>;
}

// Simulation Architect following the exact 6-section schema in Searching system.txt:
// 1. Metadata, 2. Physics Engine & Mathematics, 3. Interactive UI Controls,
// 4. Real-Time Animation & Rendering Sequence, 5. Live Data Plotting, 6. Verification / Success State.
export async function generateSimulationBlueprint(query: string): Promise<ArchitectResult> {
  const q = query.trim().toLowerCase();
  const tokens = q.split(/\s+/).filter((t) => t.length >= 2);

  // Score existing 100-experiment catalog first to pair exact visual/physics kernels
  const scored = EXPERIMENTS_CATALOG.map((exp) => {
    const haystack =
      `${exp.title} ${exp.category} ${exp.objective} ${exp.equations.join(' ')} ${exp.tags.join(' ')}`.toLowerCase();
    let score = 0;
    if (exp.title.toLowerCase().includes(q)) score += 12;
    for (const token of tokens) {
      if (exp.title.toLowerCase().includes(token)) score += 5;
      else if (haystack.includes(token)) score += 2;
    }
    return { exp, score };
  }).sort((a, b) => b.score - a.score);

  const top = scored[0];
  const relatedExperiments = scored.slice(0, 4).map(({ exp }) => ({
    id: exp.id,
    number: exp.number,
    title: exp.title,
    category: exp.category,
  }));

  if (top && top.score >= 5) {
    return {
      source: 'catalog-match',
      matchedScore: top.score,
      blueprint: top.exp,
      relatedExperiments,
    };
  }

  // Optional Gemini API integration when GEMINI_API_KEY is configured in .env
  if (env.GEMINI_API_KEY) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `You are the Simulation Architect for an interactive 3D physics lab. Return ONLY valid JSON with fields { "title": string, "objective": string, "equations": string[], "verificationCondition": string } for the physics experiment query: "${query}".`,
                  },
                ],
              },
            ],
          }),
        },
      );
      if (response.ok) {
        const json = (await response.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        const cleaned = rawText.replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(cleaned) as Partial<ExperimentBlueprint>;
        const base = top?.exp ?? EXPERIMENTS_CATALOG[0];
        return {
          source: 'gemini-architect',
          matchedScore: top?.score ?? 1,
          blueprint: {
            ...base,
            title: parsed.title || base.title,
            objective: parsed.objective || base.objective,
            equations:
              Array.isArray(parsed.equations) && parsed.equations.length > 0
                ? parsed.equations
                : base.equations,
            verificationCondition: parsed.verificationCondition || base.verificationCondition,
          },
          relatedExperiments,
        };
      }
    } catch {
      // Gracefully fall back to deterministic Simulation Architect
    }
  }

  const base = top?.exp ?? EXPERIMENTS_CATALOG[0];
  return {
    source: 'deterministic-architect',
    matchedScore: top?.score ?? 0,
    blueprint: {
      ...base,
      title: `${base.title} (Custom Query: "${query.trim()}")`,
      objective: `Synthesized 3D physics blueprint mapped to ${base.category} kernel (${base.kernel}) for query "${query.trim()}". ${base.objective}`,
    },
    relatedExperiments,
  };
}
