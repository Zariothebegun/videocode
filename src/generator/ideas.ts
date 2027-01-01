import { generateText, parseJsonLoose } from './api';

// One idea for the next episode: a short title and a line that says how it continues this episode.
export type EpisodeIdea = { title: string; note: string };

// Ask the AI for three ideas for episode 2, based on the episode that is open.
export async function makeNextEpisodeIdeas(opts: {
  prompt: string;
  title: string;
  cues: string[];
  styleTitle: string;
  signal?: AbortSignal;
}): Promise<EpisodeIdea[]> {
  const system = [
    'You plan the next episode of a short explainer video series.',
    'Use the full topic of episode 1 and its narration to propose three different directions for episode 2.',
    'Return ONLY one valid JSON object with real content, no markdown fences, no text around it.',
    'Shape: {"ideas":[{"title":"<3 to 6 word title>","note":"<4 to 8 words on how it continues episode 1>"}]}',
    'Rules: exactly 3 ideas. Every idea must come from the real episode 1 topic and narration above: never reuse example titles from other topics. title: 3 to 6 words, Title Case, no final period. Each idea takes a different angle. note: 4 to 8 words, starts with a capital letter, no final period, and says how the idea continues episode 1. Write in English.',
  ].join('\n');
  const lines = opts.cues.filter((line) => line.trim().length > 0).slice(0, 14);
  const user = [
    `Episode 1 title: ${opts.title}`,
    `Episode 1 topic: ${opts.prompt}`,
    `Style: ${opts.styleTitle}`,
    lines.length > 0 ? `Narration in episode 1:\n${lines.map((line) => `- ${line}`).join('\n')}` : '',
    'Write 3 ideas for episode 2.',
  ]
    .filter(Boolean)
    .join('\n\n');

  let lastError: unknown = null;
  // The free models sometimes answer with broken JSON: ask once more.
  for (let attempt = 0; attempt < 2; attempt++) {
    if (opts.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    try {
      const res = await generateText({
        system,
        user,
        temperature: attempt === 0 ? 0.9 : 0.6,
        maxOutputTokens: 700,
        signal: opts.signal,
      });
      const data = parseJsonLoose(res.text);
      const raw = Array.isArray(data?.ideas) ? data.ideas : Array.isArray(data) ? data : [];
      const ideas: EpisodeIdea[] = [];
      for (const item of raw) {
        const title = String(item?.title ?? '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 70);
        const note = String(item?.note ?? item?.subtitle ?? item?.why ?? '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 90);
        if (title) ideas.push({ title, note });
        if (ideas.length === 3) break;
      }
      if (ideas.length === 3) return ideas;
      lastError = new Error('The AI did not send 3 ideas.');
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') throw err;
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Could not get ideas for the next episode.');
}
