/**
 * Retry failed adoption sprite generation.
 * Run: npx tsx scripts/gen-adopt-retry.ts
 */

const BASE_URL = process.env.IMAGE_GEN_BASE_URL ?? 'https://pre-jptao-ai.alibaba-inc.com';
const GENERATE_PATH = '/internal/gen/image/generate';
const TASK_PATH = '/internal/gen/image/task';

const SPRITE_STYLE = `pixel art style, chibi cute character, white background, game sprite sheet, 5x5 grid layout, 25 poses total, consistent character design across all frames, each cell shows one pose, clean pixel art edges, no text labels, no watermark`;
const POSE_DESC = `Row 1: idle front, idle turn, walk left, walk right, run. Row 2: look left, happy wave, run blur, eat from bowl, eat chewing. Row 3: look right, jump excite, run side, eat fish, sleep curl. Row 4: hold item, eat plate, sleep zzz, sleep deep, sleep lying. Row 5: sad sleepy, sleepy zzz, happy bounce, sit idle, run fast.`;

const RETRY = [
  { id: 'adopt-cat-orange', name: '橘猫', charDesc: 'a cute round orange tabby kitten, warm orange fur with lighter belly, pointed ears, fluffy tail, round sparkling eyes, whiskers' },
  { id: 'adopt-cat-white', name: '白色长毛猫', charDesc: 'a fluffy pure white long-hair kitten, snow white fur, round ears, big fluffy tail, huge sparkly blue eyes, very soft and round' },
  { id: 'adopt-dog-cream', name: '奶油色小型犬', charDesc: 'a tiny cream ivory colored puppy, soft cream fur with brown spots, round ears, curly tail, huge sparkly eyes, small and adorable' },
  { id: 'adopt-ai-star', name: '星尾狐', charDesc: 'a mystical fox-like spirit creature, soft lavender fur with golden accents, long pointed ears, fluffy tail with glowing star tip, big sparkly eyes' },
  { id: 'adopt-ai-cloud', name: '云团兔', charDesc: 'a pink cloud bunny creature, soft pink fluffy body like cotton candy, long floppy ears, fluffy tail, round eyes, tiny angel wings, floating' },
];

interface Entry { id: string; name: string; taskId?: string; status: string; imageUrls?: string[] }

async function createTask(prompt: string): Promise<string> {
  const res = await fetch(`${BASE_URL}${GENERATE_PATH}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ promptText: prompt, aspectRatio: '1:1' }) });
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
  console.log(`\n🔄 Retry — ${RETRY.length} pets\n`);
  const entries: Entry[] = [];

  for (const t of RETRY) {
    const prompt = `${t.charDesc}, ${SPRITE_STYLE}. ${POSE_DESC}`;
    try {
      const taskId = await createTask(prompt);
      console.log(`✅ [${t.id}] ${t.name} — task: ${taskId}`);
      entries.push({ id: t.id, name: t.name, taskId, status: 'PENDING' });
    } catch (err) {
      console.error(`❌ [${t.id}] Failed:`, (err as Error).message);
      entries.push({ id: t.id, name: t.name, status: 'CREATE_FAILED' });
    }
    await sleep(1000);
  }

  const pending = () => entries.filter(e => e.taskId && !['FINISHED', 'FAIL', 'CREATE_FAILED'].includes(e.status));
  let round = 0;
  while (pending().length > 0) {
    round++;
    const waitMs = round <= 3 ? 20000 : 30000;
    console.log(`\n⏳ Round ${round} — ${pending().length} remaining, wait ${waitMs / 1000}s...`);
    await sleep(waitMs);
    for (const entry of pending()) {
      try {
        const result = await queryTask(entry.taskId!);
        entry.status = result.status;
        if (result.status === 'FINISHED' && result.imageUrls) {
          entry.imageUrls = result.imageUrls;
          console.log(`✅ [${entry.id}] ${entry.name} FINISHED`);
        } else if (result.status === 'FAIL') {
          console.error(`❌ [${entry.id}] FAILED: ${result.failReason}`);
        } else {
          console.log(`   [${entry.id}] ${result.status}`);
        }
      } catch (err) { console.error(`   [${entry.id}] Error: ${(err as Error).message}`); }
    }
  }

  const { mkdirSync, writeFileSync } = await import('fs');
  const { join } = await import('path');
  const outDir = join(process.cwd(), 'public', 'sprites', 'adopt');
  mkdirSync(outDir, { recursive: true });

  for (const entry of entries) {
    const icon = entry.status === 'FINISHED' ? '✅' : '❌';
    console.log(`${icon} ${entry.id} (${entry.name}) — ${entry.status}`);
    if (entry.status === 'FINISHED' && entry.imageUrls?.length) {
      const url = entry.imageUrls[0];
      const ext = url.includes('.webp') ? 'webp' : url.includes('.png') ? 'png' : 'jpg';
      const filepath = join(outDir, `${entry.id}.${ext}`);
      try {
        const res = await fetch(url);
        writeFileSync(filepath, Buffer.from(await res.arrayBuffer()));
        console.log(`   💾 ${filepath}`);
      } catch (err) { console.error(`   ❌ Download failed:`, (err as Error).message); }
    }
  }
  console.log('\n🎉 Done!\n');
}

main().catch(console.error);
