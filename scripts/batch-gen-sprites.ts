/**
 * Batch generate pet sprites and scene backgrounds using the AI image generation API.
 * Run: npx tsx scripts/batch-gen-sprites.ts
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
  category: 'sprite' | 'background';
}

// ─── Sprite sheet prompts ─────────────────────────────────────────────────────
// Style reference from existing cat sheet: pixel art, chibi, cute, white bg

const SPRITE_STYLE = `pixel art style, chibi cute character, white background, game sprite sheet, 5x5 grid layout, 25 poses total, consistent character design across all frames, each cell shows one pose, clean pixel art edges, no text, no watermark`;

const POSE_DESC = `Row 1: idle front, idle turn, walk left, walk right, run. Row 2: look left, happy wave, run blur, eat from bowl, eat chewing. Row 3: look right, jump excite, run side, eat fish, sleep curl. Row 4: hold item, eat plate, sleep zzz, sleep deep, sleep lying. Row 5: sad sleepy, sleepy zzz, happy bounce, sit idle, run fast.`;

const TASKS: Omit<TaskEntry, 'taskId' | 'status' | 'imageUrls'>[] = [
  // ─── Dog sprite sheets ──────────────────────────────────────
  {
    name: 'dog-adult',
    prompt: `A cute golden-brown puppy character, ${SPRITE_STYLE}. Warm golden fur with cream belly, floppy ears, wagging short tail, round sparkling eyes. ${POSE_DESC}`,
    aspectRatio: '1:1',
    category: 'sprite',
  },
  {
    name: 'dog-baby',
    prompt: `A tiny adorable golden-brown baby puppy character, extra small and round proportions, bigger head ratio, ${SPRITE_STYLE}. Warm golden fur with cream belly, tiny floppy ears, short stumpy tail, huge round sparkling eyes. ${POSE_DESC}`,
    aspectRatio: '1:1',
    category: 'sprite',
  },

  // ─── AI Original sprite sheets ──────────────────────────────
  {
    name: 'ai-adult',
    prompt: `A cute digital AI spirit creature, ${SPRITE_STYLE}. Lavender purple body with glowing cyan accents, floating crystal-like ears, pixel-trail tail that sparkles, big luminous eyes with digital pupils, small holographic wings. Futuristic but adorable. ${POSE_DESC}`,
    aspectRatio: '1:1',
    category: 'sprite',
  },
  {
    name: 'ai-baby',
    prompt: `A tiny adorable baby digital AI spirit creature, extra small and round proportions, bigger head ratio, ${SPRITE_STYLE}. Soft lavender purple body with faint cyan glow accents, tiny crystal ear nubs, short pixel-sparkle tail, huge luminous eyes. Simple and cute. ${POSE_DESC}`,
    aspectRatio: '1:1',
    category: 'sprite',
  },

  // ─── Cat variants ───────────────────────────────────────────
  {
    name: 'cat-baby',
    prompt: `A tiny adorable baby teal/mint green kitten character, extra small and round proportions, bigger head ratio, ${SPRITE_STYLE}. Mint green fur with pale yellow belly, tiny pointed ears with pink insides, fluffy short tail, huge round sparkling eyes, thin whiskers. ${POSE_DESC}`,
    aspectRatio: '1:1',
    category: 'sprite',
  },

  // ─── Exploration backgrounds ────────────────────────────────
  {
    name: 'bg-forest',
    prompt: `Pixel art game background of a magical enchanted forest. Tall trees with glowing leaves, mushrooms, fireflies, soft dappled sunlight through canopy. Cute and whimsical style, warm green and golden tones, game scene illustration, horizontal landscape, no characters, no text.`,
    aspectRatio: '16:9',
    category: 'background',
  },
  {
    name: 'bg-beach',
    prompt: `Pixel art game background of a sunny tropical beach. Gentle waves, palm trees, seashells on sand, small crabs, sunset colors reflecting on water. Cute and whimsical style, warm blue and orange tones, game scene illustration, horizontal landscape, no characters, no text.`,
    aspectRatio: '16:9',
    category: 'background',
  },
  {
    name: 'bg-city',
    prompt: `Pixel art game background of a cozy nighttime cityscape. Glowing windows in buildings, street lamps, a small park with bench, stars in sky. Cute and whimsical style, deep blue and warm yellow tones, game scene illustration, horizontal landscape, no characters, no text.`,
    aspectRatio: '16:9',
    category: 'background',
  },
  {
    name: 'bg-cave',
    prompt: `Pixel art game background of a mysterious crystal cave. Glowing crystals of various colors, underground stream, stalactites, bioluminescent moss. Cute and whimsical style, purple and cyan tones, game scene illustration, horizontal landscape, no characters, no text.`,
    aspectRatio: '16:9',
    category: 'background',
  },
];

// ─── API helpers ──────────────────────────────────────────────────────────────

async function createTask(prompt: string, aspectRatio: string): Promise<string> {
  const res = await fetch(`${BASE_URL}${GENERATE_PATH}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ promptText: prompt, aspectRatio }),
  });
  const body = await res.json();
  if (!body.success || !body.data?.taskId) {
    throw new Error(`Create failed: ${body.errorMsg ?? JSON.stringify(body)}`);
  }
  return String(body.data.taskId);
}

async function queryTask(taskId: string): Promise<{ status: string; imageUrls?: string[]; failReason?: string }> {
  const res = await fetch(`${BASE_URL}${TASK_PATH}/${taskId}`);
  const body = await res.json();
  if (!body.success || !body.data) {
    throw new Error(`Query failed: ${body.errorMsg ?? 'unknown'}`);
  }
  return body.data;
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log(`\n🎨 Batch sprite generation — ${TASKS.length} tasks\n`);

  const entries: TaskEntry[] = [];

  // Step 1: Submit all tasks
  for (const task of TASKS) {
    try {
      const taskId = await createTask(task.prompt, task.aspectRatio);
      console.log(`✅ [${task.name}] Task created: ${taskId}`);
      entries.push({ ...task, taskId, status: 'PENDING' });
    } catch (err) {
      console.error(`❌ [${task.name}] Failed to create:`, (err as Error).message);
      entries.push({ ...task, status: 'CREATE_FAILED' });
    }
    await sleep(500);
  }

  // Step 2: Poll until all finish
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

  // Step 3: Summary
  console.log('\n' + '═'.repeat(60));
  console.log('📋 Generation Summary\n');

  for (const entry of entries) {
    const icon = entry.status === 'FINISHED' ? '✅' : '❌';
    console.log(`${icon} ${entry.name} — ${entry.status}`);
    if (entry.imageUrls) {
      entry.imageUrls.forEach((url, i) => console.log(`   📸 [${i}] ${url}`));
    }
  }

  // Step 4: Download
  const { mkdirSync, writeFileSync } = await import('fs');
  const { join } = await import('path');

  const outDir = join(process.cwd(), 'public', 'sprites', 'generated');
  mkdirSync(outDir, { recursive: true });

  const bgDir = join(process.cwd(), 'public', 'backgrounds');
  mkdirSync(bgDir, { recursive: true });

  for (const entry of entries) {
    if (entry.status !== 'FINISHED' || !entry.imageUrls?.length) continue;

    for (let i = 0; i < entry.imageUrls.length; i++) {
      const url = entry.imageUrls[i];
      const dir = entry.category === 'background' ? bgDir : outDir;
      const ext = url.includes('.webp') ? 'webp' : url.includes('.png') ? 'png' : 'jpg';
      const filename = `${entry.name}${entry.imageUrls.length > 1 ? `-${i}` : ''}.${ext}`;
      const filepath = join(dir, filename);

      try {
        const res = await fetch(url);
        const buffer = Buffer.from(await res.arrayBuffer());
        writeFileSync(filepath, buffer);
        console.log(`💾 Downloaded: ${filepath}`);
      } catch (err) {
        console.error(`❌ Download failed [${entry.name}]: ${(err as Error).message}`);
      }
    }
  }

  console.log('\n🎉 Done!\n');
}

main().catch(console.error);
