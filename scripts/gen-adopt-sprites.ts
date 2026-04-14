/**
 * Generate unique sprite sheets for each adoption pool template.
 * Run: npx tsx scripts/gen-adopt-sprites.ts
 */

const BASE_URL = process.env.IMAGE_GEN_BASE_URL ?? 'https://pre-jptao-ai.alibaba-inc.com';
const GENERATE_PATH = '/internal/gen/image/generate';
const TASK_PATH = '/internal/gen/image/task';

const SPRITE_STYLE = `pixel art style, chibi cute character, white background, game sprite sheet, 5x5 grid layout, 25 poses total, consistent character design across all frames, each cell shows one pose, clean pixel art edges, no text labels, no watermark`;

const POSE_DESC = `Row 1: idle front, idle turn, walk left, walk right, run. Row 2: look left, happy wave, run blur, eat from bowl, eat chewing. Row 3: look right, jump excite, run side, eat fish, sleep curl. Row 4: hold item, eat plate, sleep zzz, sleep deep, sleep lying. Row 5: sad sleepy, sleepy zzz, happy bounce, sit idle, run fast.`;

interface TaskEntry {
  id: string;
  name: string;
  taskId?: string;
  status: string;
  imageUrls?: string[];
  prompt: string;
}

const TEMPLATES: { id: string; name: string; charDesc: string }[] = [
  {
    id: 'adopt-cat-orange',
    name: '橘猫',
    charDesc: 'a cute round orange/golden tabby kitten, warm orange fur with lighter belly, pointed ears with pink insides, fluffy tail, round sparkling eyes, thin whiskers, chubby cheeks',
  },
  {
    id: 'adopt-cat-black',
    name: '黑猫',
    charDesc: 'an elegant black tabby cat, dark charcoal fur with subtle silver stripes, pointed ears, thin tail, narrow sharp eyes with silver pupils, sleek and slender',
  },
  {
    id: 'adopt-cat-white',
    name: '白色长毛猫',
    charDesc: 'a fluffy pure white long-hair kitten, snow white fur like cotton candy, round ears, big fluffy tail, huge sparkly blue eyes, very soft and round',
  },
  {
    id: 'adopt-dog-golden',
    name: '金棕色小狗',
    charDesc: 'a cute golden-brown puppy, warm golden fur with cream belly, floppy ears, short curly wagging tail, round sparkling brown eyes, always happy expression',
  },
  {
    id: 'adopt-dog-cream',
    name: '奶油色小型犬',
    charDesc: 'a tiny cream/ivory colored puppy, soft cream fur with brown spots, round ears, curly tail, huge sparkly eyes, small and adorable, pomeranian-like',
  },
  {
    id: 'adopt-dog-gray',
    name: '灰色大毛团',
    charDesc: 'a large fluffy dark gray dog, thick charcoal fur like a bear, floppy ears, big fluffy tail, sleepy half-closed eyes, gentle giant, very round and puffy',
  },
  {
    id: 'adopt-ai-star',
    name: '星尾狐',
    charDesc: 'a mystical fox-like spirit creature, soft lavender/periwinkle fur with golden accents, long pointed ears, fluffy tail with glowing star at tip, big sparkly eyes, ethereal glow',
  },
  {
    id: 'adopt-ai-bubble',
    name: '泡泡龙',
    charDesc: 'a tiny mint green baby dragon, round body, mint green scales with yellow accents, small round ears, flame-tipped tail, tiny translucent wings, big sparkly eyes, blowing colorful bubbles',
  },
  {
    id: 'adopt-ai-cloud',
    name: '云团兔',
    charDesc: 'a pink cloud-like bunny creature, soft pink fluffy body like cotton candy, long floppy ears, fluffy tail, round innocent eyes, tiny angel wings, floating slightly',
  },
  {
    id: 'adopt-ai-ink',
    name: '墨灵',
    charDesc: 'a slender ink-spirit creature, dark charcoal body with flowing ink textures, small horns, thin whip-like tail, narrow intelligent purple eyes, glowing purple stripe accents, elegant and mystical',
  },
];

async function createTask(prompt: string): Promise<string> {
  const res = await fetch(`${BASE_URL}${GENERATE_PATH}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ promptText: prompt, aspectRatio: '1:1' }),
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

async function main() {
  console.log(`\n🐾 Adoption sprite generation — ${TEMPLATES.length} pets\n`);

  const entries: TaskEntry[] = [];

  for (const tmpl of TEMPLATES) {
    const prompt = `${tmpl.charDesc}, ${SPRITE_STYLE}. ${POSE_DESC}`;
    try {
      const taskId = await createTask(prompt);
      console.log(`✅ [${tmpl.id}] ${tmpl.name} — task: ${taskId}`);
      entries.push({ id: tmpl.id, name: tmpl.name, taskId, status: 'PENDING', prompt });
    } catch (err) {
      console.error(`❌ [${tmpl.id}] Failed:`, (err as Error).message);
      entries.push({ id: tmpl.id, name: tmpl.name, status: 'CREATE_FAILED', prompt });
    }
    await sleep(500);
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
          console.log(`✅ [${entry.id}] ${entry.name} FINISHED — ${result.imageUrls.length} image(s)`);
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
  const { mkdirSync, writeFileSync } = await import('fs');
  const { join } = await import('path');
  const outDir = join(process.cwd(), 'public', 'sprites', 'adopt');
  mkdirSync(outDir, { recursive: true });

  console.log('\n' + '═'.repeat(60));
  console.log('📋 Summary\n');

  for (const entry of entries) {
    const icon = entry.status === 'FINISHED' ? '✅' : '❌';
    console.log(`${icon} ${entry.id} (${entry.name}) — ${entry.status}`);

    if (entry.status === 'FINISHED' && entry.imageUrls?.length) {
      const url = entry.imageUrls[0];
      const ext = url.includes('.webp') ? 'webp' : url.includes('.png') ? 'png' : 'jpg';
      const filename = `${entry.id}.${ext}`;
      const filepath = join(outDir, filename);
      try {
        const res = await fetch(url);
        const buffer = Buffer.from(await res.arrayBuffer());
        writeFileSync(filepath, buffer);
        console.log(`   💾 ${filepath}`);
      } catch (err) {
        console.error(`   ❌ Download failed:`, (err as Error).message);
      }
    }
  }

  console.log('\n🎉 Done! Run the stitch script next if needed.\n');
}

main().catch(console.error);
