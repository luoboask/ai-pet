/**
 * Generate HD adoption sprites — 3x2 grid (6 key poses) for higher per-frame resolution.
 * Run: npx tsx scripts/gen-adopt-hd.ts
 */

const BASE_URL = process.env.IMAGE_GEN_BASE_URL ?? 'https://pre-jptao-ai.alibaba-inc.com';
const GENERATE_PATH = '/internal/gen/image/generate';
const TASK_PATH = '/internal/gen/image/task';

const STYLE = `high quality pixel art style, chibi cute character, transparent or white background, game sprite sheet, 3 columns by 2 rows grid layout, 6 poses total, consistent character design across all 6 frames, each cell shows one distinct pose, clean crisp pixel art, no text, no labels, no watermark, no numbers`;

const POSES = `Top row left to right: 1) standing idle facing forward, 2) walking step, 3) happy jumping with sparkles. Bottom row left to right: 4) eating food happily, 5) sleeping curled up with Zzz, 6) sad looking down.`;

const TEMPLATES = [
  { id: 'adopt-cat-orange', desc: 'a cute round orange tabby kitten, warm orange fur with lighter belly, pointed ears with pink insides, fluffy tail, round sparkling eyes, thin whiskers, chubby cheeks' },
  { id: 'adopt-cat-black', desc: 'an elegant black tabby cat, dark charcoal fur with subtle silver stripes, pointed ears, thin tail, narrow sharp silver eyes, sleek and slender body' },
  { id: 'adopt-cat-white', desc: 'a fluffy pure white persian kitten, snow white long fur, round ears, big fluffy tail, huge sparkly blue eyes, pink nose, very soft and round' },
  { id: 'adopt-dog-golden', desc: 'a cute golden-brown puppy, warm golden fur with cream belly, floppy ears, short curly wagging tail, round sparkling brown eyes, always happy' },
  { id: 'adopt-dog-cream', desc: 'a tiny cream ivory colored puppy, soft cream fur with brown spots on ears, round ears, curly tail, huge sparkly dark eyes, small pomeranian-like' },
  { id: 'adopt-dog-gray', desc: 'a large fluffy dark gray dog, thick charcoal fur like a bear, floppy ears, big fluffy tail, sleepy half-closed eyes, gentle giant, very round and puffy' },
  { id: 'adopt-ai-star', desc: 'a mystical fox-like spirit creature, soft lavender purple fur with golden accents, long pointed ears, fluffy tail with glowing golden star at tip, big sparkly eyes, ethereal soft glow' },
  { id: 'adopt-ai-bubble', desc: 'a tiny mint green baby dragon, round body, mint green scales with yellow accents, small round ears, flame-tipped tail, tiny translucent wings, big sparkly eyes, colorful bubbles around' },
  { id: 'adopt-ai-cloud', desc: 'a pink cloud-like bunny creature, soft pink fluffy body like cotton candy, long floppy ears, fluffy round tail, round innocent eyes, tiny angel wings, floating' },
  { id: 'adopt-ai-ink', desc: 'a slender ink-spirit creature, dark charcoal body with flowing ink textures and purple glow accents, small elegant horns, thin tail, narrow intelligent purple eyes, mystical' },
];

interface Entry { id: string; taskId?: string; status: string; imageUrls?: string[] }

async function createTask(prompt: string): Promise<string> {
  const res = await fetch(`${BASE_URL}${GENERATE_PATH}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ promptText: prompt, aspectRatio: '3:2' }),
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
  console.log(`\n🎨 HD Adoption sprites — ${TEMPLATES.length} pets (3x2 grid, 6 poses each)\n`);
  const entries: Entry[] = [];

  for (const t of TEMPLATES) {
    const prompt = `${t.desc}, ${STYLE}. ${POSES}`;
    try {
      const taskId = await createTask(prompt);
      console.log(`✅ [${t.id}] task: ${taskId}`);
      entries.push({ id: t.id, taskId, status: 'PENDING' });
    } catch (err) {
      console.error(`❌ [${t.id}]`, (err as Error).message);
      entries.push({ id: t.id, status: 'CREATE_FAILED' });
    }
    await sleep(1000);
  }

  const pending = () => entries.filter(e => e.taskId && !['FINISHED', 'FAIL', 'CREATE_FAILED'].includes(e.status));
  let round = 0;
  while (pending().length > 0) {
    round++;
    const waitMs = round <= 3 ? 20000 : 30000;
    console.log(`\n⏳ Round ${round} — ${pending().length} remaining`);
    await sleep(waitMs);
    for (const e of pending()) {
      try {
        const r = await queryTask(e.taskId!);
        e.status = r.status;
        if (r.status === 'FINISHED') { e.imageUrls = r.imageUrls; console.log(`✅ [${e.id}] DONE`); }
        else if (r.status === 'FAIL') console.error(`❌ [${e.id}] ${r.failReason}`);
        else console.log(`   [${e.id}] ${r.status}`);
      } catch (err) { console.error(`   [${e.id}] error`); }
    }
  }

  const { mkdirSync, writeFileSync } = await import('fs');
  const { join } = await import('path');
  const outDir = join(process.cwd(), 'public', 'sprites', 'adopt');
  mkdirSync(outDir, { recursive: true });

  console.log('\n' + '═'.repeat(50) + '\n');
  for (const e of entries) {
    const icon = e.status === 'FINISHED' ? '✅' : '❌';
    console.log(`${icon} ${e.id} — ${e.status}`);
    if (e.status === 'FINISHED' && e.imageUrls?.length) {
      const url = e.imageUrls[0];
      const ext = url.includes('.webp') ? 'webp' : url.includes('.png') ? 'png' : 'jpg';
      const fp = join(outDir, `${e.id}-hd.${ext}`);
      try {
        const res = await fetch(url);
        writeFileSync(fp, Buffer.from(await res.arrayBuffer()));
        console.log(`   💾 ${fp}`);
      } catch (err) { console.error(`   ❌ download failed`); }
    }
  }
  console.log('\n🎉 Done!\n');
}

main().catch(console.error);
