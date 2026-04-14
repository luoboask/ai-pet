/**
 * Generate coherent animation sprite sheets for adoption pets.
 * Each sheet: 6 columns × 4 rows = 24 frames.
 * Each row is one smooth animation cycle (6 sequential frames).
 *
 * Row 0: Idle breathing cycle
 * Row 1: Walk cycle
 * Row 2: Happy/excited cycle
 * Row 3: Sleep/rest cycle
 *
 * Run: npx tsx scripts/gen-adopt-anim.ts
 */

import * as fs from 'fs';
import * as path from 'path';

const BASE_URL = process.env.IMAGE_GEN_BASE_URL ?? 'https://pre-jptao-ai.alibaba-inc.com';
const GENERATE_PATH = '/internal/gen/image/generate';
const TASK_PATH = '/internal/gen/image/task';
const OUT_DIR = path.join(process.cwd(), 'public', 'sprites', 'adopt');

const ANIM_STYLE = `high quality digital art, cute chibi character, game sprite sheet, white clean background, 6 columns 4 rows grid, 24 total cells, each cell contains one animation frame, smooth frame-by-frame animation, consistent character in every cell, same size and position in each cell, no text, no labels, no numbers, no watermarks, professional game asset`;

const ANIM_ROWS = `
Row 1 (idle breathing loop, 6 frames left to right): frame1 standing relaxed, frame2 slight inhale body rises a tiny bit, frame3 body at peak of breath, frame4 starting to exhale body lowers, frame5 fully exhaled body slightly compressed, frame6 returning to relaxed standing. Subtle gentle movement only.
Row 2 (walk cycle loop, 6 frames left to right): frame1 standing neutral, frame2 right foot forward leaning right, frame3 mid-stride both feet close, frame4 left foot forward leaning left, frame5 mid-stride returning, frame6 back to neutral. Smooth walking motion.
Row 3 (happy celebration loop, 6 frames left to right): frame1 standing happy, frame2 crouching preparing to jump, frame3 jumping up arms raised, frame4 at peak of jump with sparkle effects, frame5 coming back down, frame6 landing happily. Joyful bouncing motion.
Row 4 (sleeping loop, 6 frames left to right): frame1 curled up sleeping peacefully, frame2 same position tiny breath in, frame3 slight body expansion from breathing, frame4 tiny breath out, frame5 body settling back, frame6 small Zzz appears. Minimal calm movement.
`.trim();

const TEMPLATES: { id: string; charDesc: string }[] = [
  {
    id: 'adopt-cat-orange',
    charDesc: 'a cute round orange tabby kitten, warm orange fur, lighter belly, pointed ears with pink insides, fluffy tail, big round sparkling eyes, thin whiskers, chubby cheeks',
  },
  {
    id: 'adopt-cat-black',
    charDesc: 'an elegant black cat, dark charcoal fur with subtle silver stripes, pointed ears, thin tail, narrow sharp silver eyes, sleek and slender body',
  },
  {
    id: 'adopt-cat-white',
    charDesc: 'a fluffy pure white long-hair kitten, snow white cotton-like fur, round ears, big fluffy tail, huge sparkly blue eyes, very soft and round',
  },
  {
    id: 'adopt-dog-golden',
    charDesc: 'a cute golden-brown puppy, warm golden fur with cream belly, floppy ears, short wagging tail, round sparkling brown eyes, always happy expression',
  },
  {
    id: 'adopt-dog-cream',
    charDesc: 'a tiny cream colored puppy, soft cream fur with brown spots, round ears, curly tail, huge sparkly eyes, small and adorable pomeranian-like',
  },
  {
    id: 'adopt-dog-gray',
    charDesc: 'a large fluffy dark gray dog, thick charcoal fur like a bear, floppy ears, big fluffy tail, sleepy half-closed eyes, gentle giant very round',
  },
  {
    id: 'adopt-ai-star',
    charDesc: 'a mystical fox-like spirit creature, soft lavender fur with golden accents, long pointed ears, fluffy tail with glowing star at tip, big sparkly eyes, ethereal glow',
  },
  {
    id: 'adopt-ai-bubble',
    charDesc: 'a tiny mint green baby dragon, round body, mint green scales with yellow accents, small round ears, flame-tipped tail, tiny translucent wings, big sparkly eyes',
  },
  {
    id: 'adopt-ai-cloud',
    charDesc: 'a pink cloud-like bunny creature, soft pink fluffy body like cotton candy, long floppy ears, round innocent eyes, tiny angel wings, floating slightly',
  },
  {
    id: 'adopt-ai-ink',
    charDesc: 'a slender ink-spirit creature, dark charcoal body with flowing ink textures, small horns, thin whip-like tail, narrow intelligent purple eyes, glowing purple stripe accents',
  },
];

async function createTask(prompt: string): Promise<string> {
  const res = await fetch(`${BASE_URL}${GENERATE_PATH}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ promptText: prompt, aspectRatio: '3:2' }),
  });
  const body = await res.json();
  if (!body.success || !body.data?.taskId) {
    throw new Error(`Create failed: ${body.errorMsg ?? JSON.stringify(body)}`);
  }
  return String(body.data.taskId);
}

async function queryTask(taskId: string) {
  const res = await fetch(`${BASE_URL}${TASK_PATH}/${taskId}`);
  const body = await res.json();
  if (!body.success || !body.data) throw new Error(`Query failed: ${body.errorMsg}`);
  return body.data as { status: string; imageUrls?: string[]; failReason?: string };
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

interface TaskEntry {
  id: string;
  taskId?: string;
  status: string;
  imageUrls?: string[];
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  console.log(`\n🎬 Generating coherent animation sheets for ${TEMPLATES.length} pets\n`);
  console.log('Layout: 6 columns × 4 rows (idle / walk / happy / sleep)\n');

  const entries: TaskEntry[] = [];

  for (const tmpl of TEMPLATES) {
    const prompt = `${tmpl.charDesc}. ${ANIM_STYLE}. ${ANIM_ROWS}`;
    try {
      const taskId = await createTask(prompt);
      console.log(`✅ [${tmpl.id}] task: ${taskId}`);
      entries.push({ id: tmpl.id, taskId, status: 'PENDING' });
    } catch (err) {
      console.error(`❌ [${tmpl.id}] Failed:`, (err as Error).message);
      entries.push({ id: tmpl.id, status: 'CREATE_FAILED' });
    }
    await sleep(800);
  }

  const pending = () => entries.filter(e => e.taskId && !['FINISHED', 'FAIL', 'CREATE_FAILED'].includes(e.status));
  let round = 0;

  while (pending().length > 0) {
    round++;
    const waitMs = round <= 3 ? 15000 : 30000;
    console.log(`\n⏳ Round ${round} — ${pending().length} remaining, wait ${waitMs / 1000}s...`);
    await sleep(waitMs);

    for (const entry of pending()) {
      try {
        const result = await queryTask(entry.taskId!);
        entry.status = result.status;
        if (result.status === 'FINISHED' && result.imageUrls) {
          entry.imageUrls = result.imageUrls;
          console.log(`✅ [${entry.id}] FINISHED — ${result.imageUrls.length} image(s)`);
        } else if (result.status === 'FAIL') {
          console.error(`❌ [${entry.id}] FAILED: ${result.failReason}`);
        } else {
          console.log(`   [${entry.id}] ${result.status}`);
        }
      } catch (err) {
        console.error(`   [${entry.id}] Poll error: ${(err as Error).message}`);
      }
    }
  }

  // Download
  console.log('\n📥 Downloading...\n');

  for (const entry of entries) {
    if (entry.status !== 'FINISHED' || !entry.imageUrls?.length) {
      console.log(`⏭️  [${entry.id}] skipped (${entry.status})`);
      continue;
    }
    const url = entry.imageUrls[0];
    const filename = `${entry.id}-anim.png`;
    const filepath = path.join(OUT_DIR, filename);
    try {
      const res = await fetch(url);
      const buffer = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(filepath, buffer);
      console.log(`💾 [${entry.id}] → ${filename} (${(buffer.length / 1024).toFixed(0)}KB)`);
    } catch (err) {
      console.error(`❌ [${entry.id}] Download failed:`, (err as Error).message);
    }
  }

  console.log('\n' + '═'.repeat(60));
  console.log('📋 Summary\n');
  for (const e of entries) {
    console.log(`${e.status === 'FINISHED' ? '✅' : '❌'} ${e.id} — ${e.status}`);
  }
  console.log('\n🎬 Done! Run process script next to remove backgrounds.\n');
}

main().catch(console.error);
