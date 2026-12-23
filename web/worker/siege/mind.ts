// The parts of Siege's mind that are not lookups: working out what is really
// asked and how the person feels, knowing where Christians differ, noticing
// what the research is missing, and the five thinkers. Each lights its own
// areas of the brain on the page (web/src/lib/siege/mind.ts) only while it
// really works.
import type { Call, Done } from './threads';
import { runLoop, type AiBinding, type Message } from './model';
import type { Book, ToolContext } from './tools';

/** The areas of the brain, by the codes the page and the app know. */
export type Area =
  | 'think' | 'ask' | 'feel' | 'read' | 'kind' | 'search' | 'topics' | 'people' | 'places' | 'when'
  | 'words' | 'grammar' | 'connect' | 'whole' | 'remember' | 'differ' | 'check' | 'doubt' | 'choose' | 'write'
  | 'setting' | 'languages' | 'bible' | 'pastor' | 'skeptic';

/** The areas each lookup works in: most jobs are spread over more than one. */
export const AREAS_OF: Record<string, Area[]> = {
  get_passage: ['read'],
  study_notes: ['read', 'kind'],
  book_intro: ['kind', 'when'],
  search_bible: ['search'],
  topic: ['topics', 'whole'],
  dictionary: ['topics', 'read'],
  person_place: ['people', 'places'],
  original_words: ['words', 'grammar'],
  word_study: ['words', 'search'],
  cross_references: ['connect', 'whole'],
  remember: ['remember'],
};

// What is really asked --------------------------------------------------------------

const ASKS: [RegExp, string][] = [
  [/\b(compare|difference between|versus|vs\.?)\b/i, 'They want two things compared: set them side by side.'],
  [/\b(how (do|can|should|could|to)|what (should|do|can) (i|we)|should (i|we)|help me)\b/i, 'They want help living this out, not only facts: be practical, with a next step.'],
  [/\b(is it (a )?(sin|wrong|ok|okay)|allowed to|can christians)\b/i, 'They want to know what is right: say what Scripture says plainly first, then where it leaves room.'],
  [/\b(prove|really true|contradict\w*|mistake|evidence)\b/i, 'They have a doubt or an objection: treat it as a fair question and answer it squarely.'],
  [/\bwhy\b/i, 'They are asking for reasons: give the why, not only the what.'],
  [/\b(mean|means|meaning|explain|understand)\b/i, 'They want the meaning: say it in plain words before any detail.'],
];

const FEELS: [RegExp, string][] = [
  [/\b(hurt|hurts|betrayed|abandoned|rejected|abused|heartbroken)\b/i, 'hurt'],
  [/\b(grie(f|ving)|passed away|died|funeral|miss (him|her|them)|lost my)\b/i, 'grieving'],
  [/\b(afraid|scared|fear|anxious|anxiety|worried|worry|panic)\b/i, 'afraid or worried'],
  [/\b(alone|lonely|nobody|no one)\b/i, 'alone'],
  [/\b(ashamed|shame|guilty|guilt|unworthy|not good enough)\b/i, 'ashamed'],
  [/\b(angry|anger|furious|hate|bitter|unfair)\b/i, 'angry'],
  [/\b(tired|exhausted|overwhelmed|burned out|giving up|give up|hopeless|depressed|sad)\b/i, 'worn down'],
  [/\b(doubt|doubting|losing my faith|far from god)\b/i, 'unsure in their faith'],
  [/\b(thankful|grateful|excited|so happy|praise god)\b/i, 'glad'],
];

/** What the question's own words say about what is wanted and how the person may feel. */
export function understand(question: string): { asks: string | null; feels: string | null } {
  // Someone speaking about themselves; "why was Jonah angry" says nothing about the person.
  const own = /\b(i|i'm|i’m|im|me|my|we|our|us)\b/i.test(question);
  return {
    asks: ASKS.find(([p]) => p.test(question))?.[1] ?? null,
    feels: own ? (FEELS.find(([p]) => p.test(question))?.[1] ?? null) : null,
  };
}

// Where Christians differ -------------------------------------------------------------

const DIFFER: [RegExp, string][] = [
  [/\b(baptis\w+|baptiz\w+)\b/i, 'baptism (infants or believers, and what it does)'],
  [/\b(communion|eucharist|lord'?s supper)\b/i, 'the Lord’s Supper'],
  [/\b(once saved|lose (my|your|our|their)? ?salvation|eternal security)\b/i, 'whether salvation can be lost'],
  [/\b(predestin\w+|free will|calvin\w*|armini\w+|elect(ion)?)\b/i, 'election and free will'],
  [/\b(rapture|millennium|end times|tribulation|antichrist)\b/i, 'the order of the end times'],
  [/\b(tongues|prophesy|spiritual gifts?|cessation\w*)\b/i, 'spiritual gifts today'],
  [/\b(women (pastors?|preach\w*|in ministry|elders?)|female pastors?)\b/i, 'women in church office'],
  [/\b(sabbath|saturday|sunday worship)\b/i, 'the Sabbath'],
  [/\b(purgatory|praying? to (the )?saints|virgin mary|immaculate|pope)\b/i, 'teachings held by some churches and not others'],
  [/\b(alcohol|wine|drinking|tattoos?)\b/i, 'matters of conscience'],
  [/\b(divorc\w+|remarr\w+)\b/i, 'divorce and remarriage'],
  [/\b(age of the earth|evolution|six days|young earth)\b/i, 'how to read the days of creation'],
  [/\b(apocrypha|deuterocanon\w*|book of enoch)\b/i, 'which books are Scripture'],
];

/** The subject in a question on which faithful Christians hold different views, if any. */
export const differsOn = (question: string): string | null => DIFFER.find(([p]) => p.test(question))?.[1] ?? null;

// Looking for what is missing ------------------------------------------------------------

/** Words people ask with that the Bible says another way. */
const SAYS: Record<string, string> = {
  rapture: '"caught up"', anxiety: 'anxious', depression: 'downcast', depressed: 'downcast', addiction: 'mastered', addicted: 'mastered', trinity: '"Father and of the Son"',
  abortion: 'womb', suicide: 'despaired', racism: 'partiality', racist: 'partiality', bullying: 'revile', dating: 'yoked', porn: 'lust', pornography: 'lust', gambling: '"love of money"',
  retirement: '"old age"', stress: 'burdens', stressed: 'burdens', burnout: 'weary', trauma: 'brokenhearted', gossip: 'gossip', career: 'labor', job: 'labor', jobs: 'labor', boss: 'masters',
  politics: 'authorities', government: 'authorities', immigration: 'foreigner', immigrants: 'foreigner', debt: 'borrower', tithing: 'tithe', cheating: 'adultery', cheated: 'adultery', betrayal: 'betray', betrayed: 'betray',
};

/**
 * What the research so far leaves open: a key word that appears in nothing
 * that was found, or no passage read at all. Each becomes another lookup.
 */
export function holes(words: string[], done: Done[]): { doubts: Call[]; missing: string[] } {
  const useful = done.filter((d) => !(d.result as { error?: unknown })?.error && (d.result as { found?: unknown })?.found !== false);
  // The questions themselves are not evidence: only what came back.
  const text = useful
    .map((d) => {
      const { query, term, name, ...rest } = (d.result ?? {}) as Record<string, unknown>;
      return JSON.stringify(rest);
    })
    .join(' ')
    .toLowerCase();
  const missing = words.filter((w) => !text.includes(w.length > 5 ? w.slice(0, -2) : w));
  const tried = new Set(done.map((d) => `${d.call.name} ${String(d.call.input.query ?? d.call.input.term ?? '')}`));
  const doubts: Call[] = [];
  for (const w of missing.slice(0, 2)) {
    const stem = SAYS[w] ?? w.replace(/(ness|ment|ing|al|ed|ly|s)$/, '');
    for (const c of [{ name: 'search_bible', input: { query: stem, limit: 6 } }, { name: 'topic', input: { term: stem.replace(/"/g, '') } }] as Call[])
      if (stem.length > 2 && !tried.has(`${c.name} ${stem}`)) doubts.push(c);
  }
  return { doubts, missing };
}

// The five thinkers ------------------------------------------------------------------

export const THINKERS: { area: Area; with: Area[]; name: string; brief: string }[] = [
  { area: 'setting', with: ['places', 'when', 'people', 'kind'], name: 'Setting', brief: 'You study the setting: who wrote it, to whom, when, where, what was happening, what kind of writing it is, and how that changes what the passages mean.' },
  { area: 'languages', with: ['words', 'grammar', 'read'], name: 'Languages', brief: 'You study the Hebrew, Aramaic and Greek: which original words carry the question, what they can and cannot mean here, and where English readers go wrong.' },
  { area: 'bible', with: ['whole', 'connect', 'search'], name: 'Whole Bible', brief: 'You study the whole Bible’s teaching: how this runs from Genesis to Revelation, which passages balance each other, and how it leads to Christ.' },
  { area: 'pastor', with: ['feel', 'ask', 'topics'], name: 'Pastor', brief: 'You think as a wise, gentle pastor: what this person really needs, what could wound them, and what they could do or pray today.' },
  { area: 'skeptic', with: ['doubt', 'check', 'differ'], name: 'Skeptic', brief: 'You look for what is wrong: verses out of context, claims the text does not support, the strongest objection, and where faithful Christians disagree.' },
];

/** The longest any thinker may take, in milliseconds. The answer never waits longer for them. */
const THINKING_TIME = 14_000;

/** Runs the five thinkers at the same time on the same research; one that fails is left out. */
export async function think(o: {
  ai: AiBinding; model: string; question: string; before: string; research: string | null; tools: ToolContext; books: Book[];
  started: (i: number) => void; ended: (i: number) => void;
}): Promise<{ note: string | null; neurons: number; heard: number }> {
  let neurons = 0;
  const said = await Promise.all(
    THINKERS.map(async (t, i) => {
      o.started(i);
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const messages: Message[] = [
          { role: 'system', content: `You are one of five thinkers helping prepare an answer about the Bible. ${t.brief} Work only from Scripture and the research given; never invent a verse, a quotation or a source. Reply with 3 to 5 short notes, at most 130 words in all, naming passages as [[ROM.8.28]]. No greeting and no final answer.` },
          ...(o.research ? [{ role: 'system', content: o.research } as Message] : []),
          { role: 'user', content: `${o.before ? `Earlier in the conversation:\n${o.before.slice(-1500)}\n\n` : ''}The question: ${o.question}` },
        ];
        const run = runLoop({ ai: o.ai, model: o.model, messages, tools: o.tools, books: o.books, rounds: 0, maxTokens: 450, events: { status: () => {}, looked: () => {} } });
        // Counted even when it comes too late to be used.
        void run.then((r) => (neurons += r.neurons)).catch(() => {});
        const r = await Promise.race([run, new Promise<null>((done) => (timer = setTimeout(() => done(null), THINKING_TIME)))]);
        return r?.text.trim() ? `## ${t.name}\n${r.text.trim().slice(0, 1400)}` : null;
      } catch (e) {
        console.error('siege thinker', t.name, String((e as Error)?.message ?? e).slice(0, 200));
        return null;
      } finally {
        if (timer) clearTimeout(timer);
        o.ended(i);
      }
    }),
  );
  const notes = said.filter((s): s is string => !!s);
  return {
    note: notes.length
      ? `NOTES FROM ${notes.length} THINKERS who each studied this question from one side. They are suggestions, not sources: check them against the research and each other, keep what is true, settle what conflicts, and write one answer in your own voice. Never mention the thinkers.\n\n${notes.join('\n\n')}`
      : null,
    neurons,
    heard: notes.length,
  };
}
