/**
 * Extended pose generation — Emotions, Interactions, Health & Activities.
 * Run: npx tsx scripts/batch-gen-extended.ts
 */

const BASE_URL = process.env.IMAGE_GEN_BASE_URL ?? 'https://pre-jptao-ai.alibaba-inc.com';
const GENERATE_PATH = '/internal/gen/image/generate';
const TASK_PATH = '/internal/gen/image/task';

interface TaskEntry {
  name: string;
  taskId?: string;
  status: string;
  imageUrls?: string[];
  prompt: string;
  aspectRatio: string;
}

const SPRITE_STYLE = `pixel art style, chibi cute character, white background, game sprite sheet, 5x5 grid layout, 25 poses total, consistent character design across all frames, each cell shows one pose, clean pixel art edges, no text labels, no watermark`;

// ─── Character descriptions (must match first batch for consistency) ──────
const CHARS: Record<string, string> = {
  cat: `teal/mint green cute kitten, mint green fur with pale yellow belly, pointed ears with pink insides, fluffy tail, round sparkling black eyes, thin whiskers`,
  dog: `cute golden-brown puppy, warm golden fur with cream belly, floppy ears, short wagging tail, round sparkling eyes`,
  ai: `cute digital AI spirit creature, lavender purple body with glowing cyan accents, crystal-like ears, pixel-trail sparkle tail, big luminous cyan eyes, small holographic wings`,
};

// ─── Sheet 2: Emotions & Expressions (25 poses) ─────────────────────────
const EMOTION_POSES = `Row 1: crying with tears, angry puffed up, love hearts floating, confused head-tilt with question mark, embarrassed blushing. Row 2: scared shaking, bored yawning, thinking with thought bubble, singing with music notes, proud posing. Row 3: nervous sweating, lonely looking down, jealous side-eye, grateful bowing, mischievous grin. Row 4: dreamy starry eyes, determined fist pump, relieved sighing, nostalgic looking up, frustrated stomping. Row 5: laughing hard, winking, smirking, pleading puppy eyes, shocked jaw drop.`;

// ─── Sheet 3: Interactions & Social (25 poses) ──────────────────────────
const INTERACT_POSES = `Row 1: being head-patted happy, belly rub enjoying, nuzzling against hand, waving hello, begging for food. Row 2: refusing food turning away, giving a gift, receiving a gift happily, playing with ball, playing fetch. Row 3: being picked up, cuddling, licking hand, pawing at screen, high-five. Row 4: following owner walking, pulling on leash, hiding behind object, peeking curiously, sniffing ground. Row 5: greeting happily at door, saying goodbye sadly, jealous of rival, sharing food, group huddle.`;

// ─── Sheet 4: Health & Activities (25 poses) ────────────────────────────
const HEALTH_POSES = `Row 1: sick with thermometer, taking medicine, sneezing, bandaged injured, recovering stretching. Row 2: bathing in bubbles, grooming self-cleaning, pooping squatting, sweeping cleaning, exercising jumping. Row 3: doing yoga stretching, meditating peacefully, spinning dizzy with stars, fainting dramatic, evolving glowing brightly. Row 4: celebrating with party hat, dancing happily, wearing costume, gardening with plant, cooking with apron. Row 5: reading a book, painting on canvas, stargazing looking up, fishing with rod, building with blocks.`;

const TASKS: Omit<TaskEntry, 'taskId' | 'status' | 'imageUrls'>[] = [];

for (const [species, desc] of Object.entries(CHARS)) {
  TASKS.push({
    name: `${species}-emotions`,
    prompt: `A ${desc}, ${SPRITE_STYLE}. Emotional expressions sheet: ${EMOTION_POSES}`,
    aspectRatio: '1:1',
  });
  TASKS.push({
    name: `${species}-interactions`,
    prompt: `A ${desc}, ${SPRITE_STYLE}. Social interactions sheet: ${INTERACT_POSES}`,
    aspectRatio: '1:1',
  });
  TASKS.push({
    name: `${species}-health`,
    prompt: `A ${desc}, ${SPRITE_STYLE}. Health and activities sheet: ${HEALTH_POSES}`,
    aspectRatio: '1:1',
  });
}

async function createTask(prompt: string, aspectRatio: string): Promise<string> {
  const res = await fetch(`${BASE_URL}${GENERATE_PATH}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ promptText: prompt, aspectRatio }),
  });
  const body = await res.json();
  if (!body.success || !body.data?.taskId) throw new Error(`Create failed: ${body.errorMsg ?? JSON.stringify(body)}`);
  return String(body.data.taskId);
}

async function queryTask(taskId: string) {
  const res = await fetch(`${BASE_URL}${TASK_PATH}/${taskId}`);
  const body = await res.json();
  if (!body.success || !body.data) throw new Error(`Query failed: ${body.errorMsg}`);
  return body.data as { status: string; imageUrls?: string[]; failReason?: string };
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

async function main() {
  console.log(`\n🎨 Extended pose generation — ${TASKS.length} tasks (3 species × 3 sheets)\n`);

  const entries: TaskEntry[] = [];

  for (const task of TASKS) {
    try {
      const taskId = await createTask(task.prompt, task.aspectRatio);
      console.log(`✅ [${task.name}] Task created: ${taskId}`);
      entries.push({ ...task, taskId, status: 'PENDING' });
    } catch (err) {
      console.error(`❌ [${task.name}] Failed:`, (err as Error).message);
      entries.push({ ...task, status: 'CREATE_FAILED' });
    }
    await sleep(500);
  }

  const pending = () => entries.filter(e => e.taskId && !['FINISHED', 'FAIL', 'CREATE_FAILED'].includes(e.status));
  let round = 0;

  while (pending().length > 0) {
    round++;
    const waitMs = round <= 3 ? 15000 : 30000;
    console.log(`\n⏳ Poll round ${round} — ${pending().length} tasks remaining, waiting ${waitMs / 1000}s...`);
    await sleep(waitMs);

    for (const entry of pending()) {
      try {
        const result = await queryTask(entry.taskId!);
        entry.status = result.status;
        if (result.status === 'FINISHED' && result.imageUrls) {
          entry.imageUrls = result.imageUrls;
          console.log(`✅ [${entry.name}] FINISHED — ${result.imageUrls.length} image(s)`);
        } else if (result.status === 'FAIL') {
          console.error(`❌ [${entry.name}] FAILED: ${result.failReason}`);
        } else {
          console.log(`   [${entry.name}] ${result.status}`);
        }
      } catch (err) {
        console.error(`   [${entry.name}] Poll error: ${(err as Error).message}`);
      }
    }
  }

  // Summary & download
  console.log('\n' + '═'.repeat(60));
  console.log('📋 Extended Generation Summary\n');
  for (const entry of entries) {
    const icon = entry.status === 'FINISHED' ? '✅' : '❌';
    console.log(`${icon} ${entry.name} — ${entry.status}`);
    if (entry.imageUrls) entry.imageUrls.forEach((url, i) => console.log(`   📸 [${i}] ${url}`));
  }

  const { mkdirSync, writeFileSync } = await import('fs');
  const { join } = await import('path');
  const outDir = join(process.cwd(), 'public', 'sprites', 'generated');
  mkdirSync(outDir, { recursive: true });

  for (const entry of entries) {
    if (entry.status !== 'FINISHED' || !entry.imageUrls?.length) continue;
    for (let i = 0; i < entry.imageUrls.length; i++) {
      const url = entry.imageUrls[i];
      const filename = `${entry.name}${entry.imageUrls.length > 1 ? `-${i}` : ''}.webp`;
      const filepath = join(outDir, filename);
      try {
        const res = await fetch(url);
        const buffer = Buffer.from(await res.arrayBuffer());
        writeFileSync(filepath, buffer);
        console.log(`💾 Downloaded: ${filepath}`);
      } catch (err) {
        console.error(`❌ Download failed [${entry.name}]:`, (err as Error).message);
      }
    }
  }

  console.log('\n🎉 Done!\n');
}

main().catch(console.error);
