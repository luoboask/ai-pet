import type { PetAppearanceConfig, PetPersonality, AdoptionScene, PetSpecies } from '@/types/pet';

interface GeneratedPet {
  templateId: string;
  species: PetSpecies;
  speciesName?: string;
  appearance: PetAppearanceConfig;
  personality: PetPersonality;
  adoptionScene: AdoptionScene;
}

interface PetTemplate {
  id: string;
  species: PetSpecies;
  speciesName?: string;
  appearance: PetAppearanceConfig;
  personality: PetPersonality;
  scenes: { scene: string; backstory: string }[];
}

const PET_POOL: PetTemplate[] = [
  // ── Cats ──────────────────────────────────────────────────────────
  {
    id: 'adopt-cat-orange',
    species: 'cat',
    appearance: {
      bodyShape: 'small_round', ears: 'pointed', tail: 'fluffy', eyes: 'round',
      extras: ['whiskers'],
      palette: { primary: '#E8A04A', secondary: '#C47530', accent: '#4A7A3A' },
    },
    personality: {
      traits: ['好奇', '贪吃', '粘人'],
      description: '一只橘色的小猫咪，圆滚滚的，最喜欢蹭人的腿。虽然看起来懒洋洋的，但一有吃的就精神百倍。',
      speechStyle: '用软糯撒娇的语气说话，经常喵喵叫',
    },
    scenes: [
      { scene: '便利店门口，一只圆滚滚的小猫正蹲在自动门旁，每次门开它就探头看看里面。',
        backstory: '它似乎在等什么人，但那个人好像很久没有来了。' },
      { scene: '雨后的阳台上，一只橘猫正在舔爪子上的雨水，毛被打湿显得更圆了。',
        backstory: '楼下的流浪猫群里，它是最小的一只，总抢不到食物。' },
    ],
  },
  {
    id: 'adopt-cat-black',
    species: 'cat',
    appearance: {
      bodyShape: 'small_round', ears: 'pointed', tail: 'thin', eyes: 'narrow',
      extras: ['whiskers', 'stripes'],
      palette: { primary: '#3D3D3D', secondary: '#1A1A1A', accent: '#C0C0C0' },
    },
    personality: {
      traits: ['高冷', '聪明', '独立'],
      description: '一只黑色虎斑猫，眼神锐利，看起来什么都懂。偶尔愿意被摸摸头，但绝不承认自己喜欢。',
      speechStyle: '用冷淡但偶尔傲娇的语气说话',
    },
    scenes: [
      { scene: '深夜的书店橱窗里，一只黑猫正坐在一摞书上，月光勾勒出它优雅的轮廓。',
        backstory: '它在这家书店住了很久，是这里唯一的"常驻读者"。' },
      { scene: '屋顶上，一只黑猫静静地看着城市的灯火，尾巴有节奏地晃着。',
        backstory: '每天傍晚它都会出现在这里，像一个小小的哨兵。' },
    ],
  },
  {
    id: 'adopt-cat-white',
    species: 'cat',
    appearance: {
      bodyShape: 'fluffy', ears: 'round', tail: 'fluffy', eyes: 'big_sparkle',
      extras: ['whiskers'],
      palette: { primary: '#F5F5F5', secondary: '#E0D8D0', accent: '#7EB8DA' },
    },
    personality: {
      traits: ['温柔', '胆小', '爱撒娇'],
      description: '一只白色长毛猫，毛茸茸的像一团棉花糖。很怕生，但一旦信任了你就会寸步不离。',
      speechStyle: '用小心翼翼又甜甜的语气说话',
    },
    scenes: [
      { scene: '樱花树下，花瓣纷飞中，一团白色的毛球正缩在树根旁，亮晶晶的眼睛怯生生地看着你。',
        backstory: '它被之前的主人遗弃在这里，已经等了很多天了。' },
      { scene: '下雨天的纸箱里，一只白猫瑟瑟发抖，但看到你时试探性地伸出了小爪子。',
        backstory: '它的毛被雨打湿了，但眼睛里还有光。' },
    ],
  },

  // ── Dogs ──────────────────────────────────────────────────────────
  {
    id: 'adopt-dog-golden',
    species: 'dog',
    appearance: {
      bodyShape: 'medium', ears: 'floppy', tail: 'curly', eyes: 'round',
      extras: [],
      palette: { primary: '#C4956A', secondary: '#A07040', accent: '#3A3A3A' },
    },
    personality: {
      traits: ['活泼', '忠诚', '贪玩'],
      description: '一只金棕色的小狗，尾巴永远在摇。见到人就开心得不行，最喜欢捡球和散步。',
      speechStyle: '用热情洋溢又有点傻的语气说话',
    },
    scenes: [
      { scene: '公园的长椅下，一只棕色小狗正叼着一根树枝，摇着尾巴看你，眼神充满期待。',
        backstory: '它在公园里游荡了好几天，每个路过的人它都会摇尾巴打招呼。' },
      { scene: '夕阳下的河边，一只小狗在追逐水面上的波光，溅起一片片水花。',
        backstory: '附近的居民偶尔会喂它，但没有人真正带它回家。' },
    ],
  },
  {
    id: 'adopt-dog-cream',
    species: 'dog',
    appearance: {
      bodyShape: 'small_round', ears: 'round', tail: 'curly', eyes: 'big_sparkle',
      extras: ['spots'],
      palette: { primary: '#F0E6D2', secondary: '#C8B495', accent: '#5D4037' },
    },
    personality: {
      traits: ['乖巧', '敏感', '聪明'],
      description: '一只奶油色的小型犬，有一双会说话的眼睛。它总能感知到你的情绪变化，在你难过的时候默默靠近你。',
      speechStyle: '用安静体贴的语气说话，偶尔轻声汪一下',
    },
    scenes: [
      { scene: '咖啡馆的门口，一只小狗安静地趴在台阶上，下巴搁在前爪上，像在等谁。',
        backstory: '它每天都来这里等，但等的那个人已经搬走了。' },
      { scene: '秋天的落叶堆里，一只小小的身影从金黄色的树叶中探出头来。',
        backstory: '它独自一只，但特别勇敢，小小的身体里有大大的能量。' },
    ],
  },
  {
    id: 'adopt-dog-gray',
    species: 'dog',
    appearance: {
      bodyShape: 'fluffy', ears: 'floppy', tail: 'fluffy', eyes: 'sleepy',
      extras: [],
      palette: { primary: '#4A4A4A', secondary: '#2A2A2A', accent: '#D4A574' },
    },
    personality: {
      traits: ['慵懒', '温厚', '护主'],
      description: '一只深灰色的大毛团，看起来总是睡眼朦胧。别看它懒，一旦感到你需要保护，会立刻变得很可靠。',
      speechStyle: '用慢悠悠的、充满安全感的语气说话',
    },
    scenes: [
      { scene: '暖阳下的花坛旁，一个毛茸茸的大团子正打着呼噜，阳光给它镀上了一层金边。',
        backstory: '它原本是看门犬，但主人搬走后就留在了这里。' },
      { scene: '冬天的路灯下，雪花落在一只大狗的背上，它一动不动地蹲着，像一座小山丘。',
        backstory: '寒冷的夜里，它的眼神却很温暖。' },
    ],
  },

  // ── AI Original ───────────────────────────────────────────────────
  {
    id: 'adopt-ai-star',
    species: 'ai_original', speciesName: '星尾狐',
    appearance: {
      bodyShape: 'fluffy', ears: 'long', tail: 'star', eyes: 'big_sparkle',
      extras: ['glow'],
      palette: { primary: '#C0C8F0', secondary: '#8090D0', accent: '#F0D080' },
    },
    personality: {
      traits: ['神秘', '灵性', '治愈'],
      description: '一只从未在自然界见过的小生物。浑身散发着柔和的荧光，尾巴尖像星星一样闪烁。它似乎能听懂你心里在想什么。',
      speechStyle: '用空灵又温暖的语气说话，像梦里的声音',
    },
    scenes: [
      { scene: '午夜的天台上，一缕星光落在栏杆上，凝成了一只小小的生物。它歪着头看你，尾巴上的星光一闪一闪。',
        backstory: '没有人知道它从哪里来，但它似乎一直在等你。' },
      { scene: '森林深处的月光空地，草地上有一圈淡淡的荧光。一只小生物从光圈里探出头，好奇地看着你。',
        backstory: '传说在月圆之夜，森林会诞生出带着星光的灵兽。' },
    ],
  },
  {
    id: 'adopt-ai-bubble',
    species: 'ai_original', speciesName: '泡泡龙',
    appearance: {
      bodyShape: 'small_round', ears: 'round', tail: 'flame', eyes: 'big_sparkle',
      extras: ['glow', 'wings'],
      palette: { primary: '#A8E6CF', secondary: '#56C596', accent: '#FFD93D' },
    },
    personality: {
      traits: ['调皮', '乐天', '好动'],
      description: '一只薄荷绿的迷你小龙，嘴里会吐出彩色的泡泡而不是火焰。它永远精力充沛，喜欢在空中翻筋斗。',
      speechStyle: '用欢快活泼的语气说话，一激动就冒泡泡',
    },
    scenes: [
      { scene: '喷泉广场上，彩色的泡泡从水池里升起，其中一个泡泡"啵"地一声裂开，里面蹦出一只绿色的小龙！',
        backstory: '它是从彩虹的尽头溜过来的，觉得这个世界比彩虹那边好玩多了。' },
      { scene: '浴室的窗户上，一只小小的绿色生物正在用泡泡搭城堡，发现你后开心地吐了一串心形泡泡。',
        backstory: '它一直藏在水管里旅行，终于从这里冒了出来。' },
    ],
  },
  {
    id: 'adopt-ai-cloud',
    species: 'ai_original', speciesName: '云团兔',
    appearance: {
      bodyShape: 'fluffy', ears: 'long', tail: 'fluffy', eyes: 'round',
      extras: ['wings'],
      palette: { primary: '#F8E8F0', secondary: '#E8C8D8', accent: '#B8D8F8' },
    },
    personality: {
      traits: ['软萌', '爱做梦', '黏人'],
      description: '一只粉色的云朵形状的小兔子，身体软绵绵的像棉花糖。它可以浮在空中，最喜欢钻进你的帽子里睡觉。',
      speechStyle: '用软绵绵的、梦呓般的语气说话',
    },
    scenes: [
      { scene: '傍晚的天空中，一朵粉色的云慢慢飘了下来。等它落到你面前时，你才发现那是一只...兔子？',
        backstory: '它从天上的云朵花园里掉下来，因为睡得太沉了。' },
      { scene: '图书馆的角落，一本翻开的童话书上，趴着一团毛茸茸的粉色东西。它打了个小小的呵欠，睁开了眼睛。',
        backstory: '它住在故事的缝隙里，趁没人注意溜了出来。' },
    ],
  },
  {
    id: 'adopt-ai-ink',
    species: 'ai_original', speciesName: '墨灵',
    appearance: {
      bodyShape: 'tall_slim', ears: 'horns', tail: 'thin', eyes: 'narrow',
      extras: ['glow', 'stripes'],
      palette: { primary: '#2D3436', secondary: '#636E72', accent: '#6C5CE7' },
    },
    personality: {
      traits: ['沉稳', '博学', '毒舌'],
      description: '一只从墨水中诞生的灵兽，身体像流动的水墨画。它知识渊博但说话很毒，偶尔会用古诗词怼你。',
      speechStyle: '用文绉绉的、偶尔带讽刺的语气说话',
    },
    scenes: [
      { scene: '古旧书店的砚台里，墨水突然旋转起来，从中升起一个纤细的身影。它甩了甩角上的墨滴，不屑地看了你一眼。',
        backstory: '据说它是千年前一位诗人的墨汁化成的精灵。' },
      { scene: '美术馆的水墨画前，画中的一笔墨迹突然动了起来，从画框里探出一只细长的生物。',
        backstory: '它在画里待了太久，想出来看看外面的世界是不是真的有那么无聊。' },
    ],
  },
];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

let shuffled = shuffle(PET_POOL);
let idx = 0;

export function generateFallbackPet(): GeneratedPet {
  if (idx >= shuffled.length) {
    shuffled = shuffle(PET_POOL);
    idx = 0;
  }
  const tmpl = shuffled[idx++];
  const sceneData = tmpl.scenes[Math.floor(Math.random() * tmpl.scenes.length)];

  return {
    templateId: tmpl.id,
    species: tmpl.species,
    speciesName: tmpl.speciesName,
    appearance: tmpl.appearance,
    personality: tmpl.personality,
    adoptionScene: {
      scene: sceneData.scene,
      backstory: sceneData.backstory,
      firstMemory: `${sceneData.scene} ${sceneData.backstory}`,
    },
  };
}

export { type GeneratedPet };
