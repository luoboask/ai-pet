import type { PetSpecies } from '@/types/pet';
import type { SpriteAnimationDef, SpriteSheetConfig } from '@/lib/sprites';
import {
  registerAssetPack,
  bindSpecies,
  getSpriteConfigForSpecies,
  resolveAnimation,
  resolveAction,
} from './asset-registry';

export function createSpriteConfig(
  src: string,
  overrides?: {
    frameWidth?: number;
    frameHeight?: number;
    columns?: number;
    animations?: Record<string, SpriteAnimationDef>;
  },
): SpriteSheetConfig {
  return {
    src,
    frameWidth: overrides?.frameWidth ?? 64,
    frameHeight: overrides?.frameHeight ?? 64,
    columns: overrides?.columns ?? 4,
    animations: overrides?.animations ?? {},
  };
}

// ===========================================================================
// Frame map — 5 columns × 20 rows = 100 frames per composite sheet
//
// Section A (rows 0-4, frames 0-24):  BASE ACTIONS
//   0=idle_front   1=idle_turn    2=walk_L       3=walk_R       4=run
//   5=look_left    6=happy_wave   7=run_blur     8=eat_bowl     9=eat_chew
//  10=look_right  11=jump_excite 12=run_side    13=eat_fish    14=sleep_curl
//  15=hold_item   16=eat_plate   17=sleep_zzz   18=sleep_deep  19=sleep_lie
//  20=sad_sleepy  21=sleepy_zzz  22=happy_bounce 23=sit_idle   24=run_fast
//
// Section B (rows 5-9, frames 25-49):  EMOTIONS
//  25=cry         26=angry       27=love        28=confused    29=embarrassed
//  30=scared      31=bored       32=thinking    33=singing     34=proud
//  35=nervous     36=lonely      37=jealous     38=grateful    39=mischievous
//  40=dreamy      41=determined  42=relieved    43=nostalgic   44=frustrated
//  45=laughing    46=winking     47=smirking    48=pleading    49=shocked
//
// Section C (rows 10-14, frames 50-74): INTERACTIONS
//  50=pet_head    51=belly_rub   52=nuzzle_hand 53=wave_hello  54=beg_food
//  55=refuse_food 56=give_gift   57=receive_gift 58=play_ball  59=play_fetch
//  60=picked_up   61=cuddling    62=lick_hand   63=paw_screen  64=high_five
//  65=follow      66=pull_leash  67=hide        68=peek        69=sniff
//  70=greet_door  71=bye_sad     72=jealous_rival 73=share_food 74=group_huddle
//
// Section D (rows 15-19, frames 75-99): HEALTH & ACTIVITIES
//  75=sick_therm  76=medicine    77=sneeze      78=bandaged    79=recover
//  80=bath        81=groom       82=poop        83=sweep       84=exercise
//  85=yoga        86=meditate    87=dizzy_stars 88=faint       89=evolve_glow
//  90=celebrate   91=dance       92=costume     93=garden      94=cook
//  95=read        96=paint       97=stargaze    98=fish        99=build
// ===========================================================================

// Shared animation definitions that work across all composite sheets.
// Base actions (0-24) use the same layout as the original 5x5 sheet.
function compositeAnimations(): Record<string, SpriteAnimationDef> {
  return {
    // ── Base actions ──────────────────────────────────────────────
    idle:            { frames: [0, 1, 0, 1],           fps: 3,   loop: true },
    walk:            { frames: [2, 0, 3, 0],           fps: 6,   loop: true },
    eat:             { frames: [8, 9, 13, 9],          fps: 4,   loop: true },
    sleep:           { frames: [17, 18, 19, 18],       fps: 1,   loop: true },
    happy:           { frames: [6, 11, 6, 22],         fps: 5,   loop: true },
    sad:             { frames: [20, 5, 20],            fps: 2,   loop: true },
    explore_out:     { frames: [0, 2, 4, 12],          fps: 5,   loop: false },
    explore_back:    { frames: [12, 4, 3, 0],          fps: 5,   loop: false },
    happy_squint:    { frames: [6, 22, 6],             fps: 3,   loop: true },
    purr:            { frames: [14, 17, 14],           fps: 1.5, loop: true },
    shy:             { frames: [5, 1, 5],              fps: 2,   loop: true },
    wiggle:          { frames: [0, 1, 0, 1],           fps: 5,   loop: true },
    stretch:         { frames: [0, 10, 5],             fps: 2,   loop: false },
    jump_surprise:   { frames: [0, 11, 0],             fps: 6,   loop: false },
    roll_over:       { frames: [0, 14, 19, 0],         fps: 3,   loop: false },

    // ── Emotions (25-49) ──────────────────────────────────────────
    cry:             { frames: [25, 36, 25],           fps: 2,   loop: true },
    angry:           { frames: [26, 44, 26],           fps: 2.5, loop: true },
    love:            { frames: [27, 40, 27],           fps: 3,   loop: true },
    confused:        { frames: [28, 32, 28],           fps: 2,   loop: true },
    embarrassed:     { frames: [29, 46, 29],           fps: 2,   loop: true },
    scared:          { frames: [30, 35, 30],           fps: 3,   loop: true },
    bored:           { frames: [31, 43, 31],           fps: 1.5, loop: true },
    thinking:        { frames: [32, 0, 32],            fps: 2,   loop: true },
    singing:         { frames: [33, 34, 33],           fps: 3,   loop: true },
    proud:           { frames: [34, 6, 34],            fps: 2,   loop: true },
    nervous:         { frames: [35, 30, 35],           fps: 3,   loop: true },
    lonely:          { frames: [36, 20, 36],           fps: 1.5, loop: true },
    jealous:         { frames: [37, 26, 37],           fps: 2,   loop: true },
    grateful:        { frames: [38, 27, 38],           fps: 2,   loop: true },
    mischievous:     { frames: [39, 47, 39],           fps: 3,   loop: true },
    dreamy:          { frames: [40, 43, 40],           fps: 1.5, loop: true },
    determined:      { frames: [41, 34, 41],           fps: 3,   loop: true },
    relieved:        { frames: [42, 0, 42],            fps: 2,   loop: false },
    nostalgic:       { frames: [43, 36, 43],           fps: 1.5, loop: true },
    frustrated:      { frames: [44, 26, 44],           fps: 3,   loop: true },
    laughing:        { frames: [45, 22, 45],           fps: 4,   loop: true },
    winking:         { frames: [46, 0, 46],            fps: 2,   loop: false },
    smirking:        { frames: [47, 39, 47],           fps: 2,   loop: true },
    pleading:        { frames: [48, 36, 48],           fps: 2,   loop: true },
    shocked:         { frames: [49, 11, 49],           fps: 4,   loop: false },

    // ── Interactions (50-74) ──────────────────────────────────────
    pet_head:        { frames: [50, 6, 50],            fps: 3,   loop: true },
    belly_rub:       { frames: [51, 42, 51],           fps: 2,   loop: true },
    nuzzle:          { frames: [52, 50, 52],           fps: 3,   loop: true },
    wave:            { frames: [53, 0, 53],            fps: 3,   loop: false },
    beg:             { frames: [54, 48, 54],           fps: 2,   loop: true },
    refuse:          { frames: [55, 26, 55],           fps: 2,   loop: false },
    give_gift:       { frames: [56, 34, 56],           fps: 2,   loop: false },
    receive_gift:    { frames: [57, 27, 49, 57],       fps: 3,   loop: false },
    play_ball:       { frames: [58, 59, 58, 11],       fps: 5,   loop: true },
    play_fetch:      { frames: [59, 4, 58, 0],         fps: 5,   loop: true },
    picked_up:       { frames: [60, 49, 60],           fps: 2,   loop: false },
    cuddling:        { frames: [61, 27, 61],           fps: 1.5, loop: true },
    lick_hand:       { frames: [62, 52, 62],           fps: 3,   loop: true },
    paw_screen:      { frames: [63, 0, 63],            fps: 3,   loop: true },
    high_five:       { frames: [64, 22, 64],           fps: 4,   loop: false },
    follow:          { frames: [65, 2, 3, 65],         fps: 4,   loop: true },
    hiding:          { frames: [67, 68, 67],           fps: 2,   loop: true },
    peeking:         { frames: [68, 5, 68],            fps: 2,   loop: true },
    sniffing:        { frames: [69, 10, 69],           fps: 3,   loop: true },
    greet:           { frames: [70, 53, 22, 70],       fps: 4,   loop: false },
    goodbye:         { frames: [71, 20, 71],           fps: 2,   loop: false },

    // ── Health & Activities (75-99) ───────────────────────────────
    sick:            { frames: [75, 20, 75],           fps: 1.5, loop: true },
    medicine:        { frames: [76, 42, 76],           fps: 2,   loop: false },
    sneeze:          { frames: [77, 0, 77],            fps: 4,   loop: false },
    bandaged:        { frames: [78, 20, 78],           fps: 1.5, loop: true },
    recover:         { frames: [79, 0, 22, 79],        fps: 3,   loop: false },
    bath:            { frames: [80, 81, 80],           fps: 2,   loop: true },
    clean:           { frames: [81, 83, 81],           fps: 3,   loop: true },
    poop:            { frames: [82, 0, 82],            fps: 2,   loop: false },
    sweep:           { frames: [83, 81, 83],           fps: 3,   loop: true },
    exercise:        { frames: [84, 11, 84, 22],       fps: 5,   loop: true },
    yoga:            { frames: [85, 86, 85],           fps: 1,   loop: true },
    meditate:        { frames: [86, 85, 86],           fps: 1,   loop: true },
    dizzy:           { frames: [87, 7, 87, 4],         fps: 5,   loop: true },
    faint:           { frames: [88, 19, 88],           fps: 1.5, loop: false },
    evolve:          { frames: [89, 22, 89, 34],       fps: 4,   loop: false },
    celebrate:       { frames: [90, 22, 91, 90],       fps: 5,   loop: true },
    dance:           { frames: [91, 22, 84, 91],       fps: 5,   loop: true },
    costume:         { frames: [92, 34, 92],           fps: 2,   loop: true },
    garden:          { frames: [93, 0, 93],            fps: 2,   loop: true },
    cook:            { frames: [94, 15, 94],           fps: 3,   loop: true },
    read:            { frames: [95, 32, 95],           fps: 1.5, loop: true },
    paint:           { frames: [96, 32, 96],           fps: 2,   loop: true },
    stargaze:        { frames: [97, 40, 97],           fps: 1,   loop: true },
    fishing:         { frames: [98, 0, 98],            fps: 1.5, loop: true },
    build:           { frames: [99, 15, 99],           fps: 3,   loop: true },

    // ── Composite aliases for asset-registry actions ──────────────
    annoyed:         { frames: [26, 44, 26],           fps: 2,   loop: true },
    hungry:          { frames: [54, 48, 54],           fps: 2,   loop: true },
    talking:         { frames: [33, 0, 33],            fps: 3,   loop: true },
  };
}

// ---------------------------------------------------------------------------
// Cat: original hand-crafted 5x5 sheet (no composite yet for adult stage)
// ---------------------------------------------------------------------------
const CAT_PACK_CONFIG = createSpriteConfig('/sprites/pet-sheet.png', {
  frameWidth: 308,
  frameHeight: 308,
  columns: 5,
  animations: {
    idle:          { frames: [0, 1, 0, 1],           fps: 3,   loop: true },
    walk:          { frames: [2, 0, 3, 0],           fps: 6,   loop: true },
    eat:           { frames: [8, 9, 13, 9],          fps: 4,   loop: true },
    sleep:         { frames: [17, 18, 19, 18],       fps: 1,   loop: true },
    happy:         { frames: [6, 11, 6, 22],         fps: 5,   loop: true },
    sad:           { frames: [20, 5, 20],            fps: 2,   loop: true },
    sick:          { frames: [20, 0, 20],            fps: 1.5, loop: true },
    explore_out:   { frames: [0, 2, 4, 12],          fps: 5,   loop: false },
    explore_back:  { frames: [12, 4, 3, 0],          fps: 5,   loop: false },
    happy_squint:  { frames: [6, 22, 6],             fps: 3,   loop: true },
    purr:          { frames: [14, 17, 14],           fps: 1.5, loop: true },
    nuzzle:        { frames: [10, 6, 10],            fps: 3,   loop: true },
    shy:           { frames: [5, 1, 5],              fps: 2,   loop: true },
    wiggle:        { frames: [0, 1, 0, 1],           fps: 5,   loop: true },
    stretch:       { frames: [0, 10, 5],             fps: 2,   loop: false },
    jump_surprise: { frames: [0, 11, 0],             fps: 6,   loop: false },
    roll_over:     { frames: [0, 14, 19, 0],         fps: 3,   loop: false },
    dizzy:         { frames: [7, 4, 24, 12],         fps: 6,   loop: true },
    annoyed:       { frames: [20, 0, 20],            fps: 2,   loop: true },
  },
});

// ---------------------------------------------------------------------------
// Dog: composite sheet with 100 frames (5×20)
// ---------------------------------------------------------------------------
const DOG_PACK_CONFIG = createSpriteConfig('/sprites/dog-composite.png', {
  frameWidth: 179,
  frameHeight: 240,
  columns: 5,
  animations: compositeAnimations(),
});

// ---------------------------------------------------------------------------
// AI Original: composite sheet with 100 frames (5×20)
// ---------------------------------------------------------------------------
const AI_PACK_CONFIG = createSpriteConfig('/sprites/ai_original-composite.png', {
  frameWidth: 179,
  frameHeight: 240,
  columns: 5,
  animations: compositeAnimations(),
});

// ---------------------------------------------------------------------------
// Register all packs and bind each species to its own sheet
// ---------------------------------------------------------------------------
registerAssetPack({ id: 'teal-cat', name: 'Teal Cat', config: CAT_PACK_CONFIG });
registerAssetPack({ id: 'golden-dog', name: 'Golden Dog', config: DOG_PACK_CONFIG });
registerAssetPack({ id: 'ai-spirit', name: 'AI Spirit', config: AI_PACK_CONFIG });

bindSpecies('cat', 'teal-cat');
bindSpecies('dog', 'golden-dog');
bindSpecies('ai_original', 'ai-spirit');

// ---------------------------------------------------------------------------
// Public API — used by PetDisplay and pet-store
// ---------------------------------------------------------------------------

export function getSpriteConfig(species: PetSpecies): SpriteSheetConfig | undefined {
  return getSpriteConfigForSpecies(species);
}

export function registerSpriteSheet(species: PetSpecies, config: SpriteSheetConfig) {
  const packId = `dynamic-${species}-${Date.now()}`;
  registerAssetPack({ id: packId, name: `${species} custom`, config });
  bindSpecies(species, packId);
}

export { resolveAnimation, resolveAction };
