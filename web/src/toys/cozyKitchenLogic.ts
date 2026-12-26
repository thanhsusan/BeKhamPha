export type IngredientId =
  | 'carrot'
  | 'tomato'
  | 'avocado'
  | 'egg'
  | 'rice'
  | 'fish'
  | 'banana'
  | 'berry';

export interface IngredientSpec {
  id: IngredientId;
  label: string;
  clipId: string;
  color: string;
  soupRgb: [number, number, number];
  cutsNeeded: number;
}

export const INGREDIENTS: IngredientSpec[] = [
  { id: 'carrot', label: 'Cà rốt', clipId: 'food_carrot', color: '#E07A5F', soupRgb: [232, 138, 76], cutsNeeded: 3 },
  { id: 'tomato', label: 'Cà chua', clipId: 'food_tomato', color: '#D45750', soupRgb: [219, 98, 82], cutsNeeded: 2 },
  { id: 'avocado', label: 'Quả bơ', clipId: 'food_avocado', color: '#81B29A', soupRgb: [148, 191, 134], cutsNeeded: 2 },
  { id: 'egg', label: 'Trứng gà', clipId: 'food_egg', color: '#F5E7C6', soupRgb: [242, 206, 108], cutsNeeded: 1 },
  { id: 'rice', label: 'Cơm trắng', clipId: 'food_rice', color: '#FFFDF7', soupRgb: [242, 232, 208], cutsNeeded: 1 },
  { id: 'fish', label: 'Cá tươi', clipId: 'food_fish', color: '#6D9DC5', soupRgb: [192, 165, 132], cutsNeeded: 2 },
  { id: 'banana', label: 'Chuối chín', clipId: 'food_banana', color: '#F2C14E', soupRgb: [242, 212, 118], cutsNeeded: 2 },
  { id: 'berry', label: 'Dâu tây', clipId: 'food_berry', color: '#D97278', soupRgb: [217, 114, 120], cutsNeeded: 2 },
];

export function getIngredientSpec(id: IngredientId): IngredientSpec {
  return INGREDIENTS.find((i) => i.id === id) ?? INGREDIENTS[0];
}

export type DinerKind = 'bibo' | 'bear' | 'cat';
export const DINERS: DinerKind[] = ['bibo', 'bear', 'cat'];

export interface KitchenState {
  boardItem: IngredientId | null;
  boardCuts: number;
  potItems: IngredientId[];
  burnerOn: boolean;
  simmerLevel: number; // 0..1
  soupStirred: number;
  bowlFilled: boolean;
  bowlColor: string;
  bowlDirty: boolean;
  faucetOn: boolean;
  diner: DinerKind;
  mouthOpen: number;
  chewTimer: number;
  bitesTaken: number;
  burpTimer: number;
  happyTimer: number;
}

export function createKitchenState(): KitchenState {
  return {
    boardItem: null,
    boardCuts: 0,
    potItems: ['carrot'],
    burnerOn: true,
    simmerLevel: 0.4,
    soupStirred: 0,
    bowlFilled: false,
    bowlColor: '#E8A86B',
    bowlDirty: false,
    faucetOn: false,
    diner: 'bibo',
    mouthOpen: 0,
    chewTimer: 0,
    bitesTaken: 0,
    burpTimer: 0,
    happyTimer: 0,
  };
}

export function computeSoupColor(items: IngredientId[]): string {
  if (items.length === 0) return '#EBD9BE';
  let r = 0;
  let g = 0;
  let b = 0;
  for (const id of items) {
    const rgb = getIngredientSpec(id).soupRgb;
    r += rgb[0];
    g += rgb[1];
    b += rgb[2];
  }
  const n = items.length;
  return `rgb(${Math.round(r / n)}, ${Math.round(g / n)}, ${Math.round(b / n)})`;
}

export function placeOnBoard(state: KitchenState, id: IngredientId): void {
  state.boardItem = id;
  state.boardCuts = 0;
}

export function chopBoardItem(state: KitchenState): { chopped: boolean; finished: boolean; isEgg: boolean } {
  if (!state.boardItem) return { chopped: false, finished: false, isEgg: false };
  const spec = getIngredientSpec(state.boardItem);
  if (state.boardCuts >= spec.cutsNeeded) {
    return { chopped: false, finished: true, isEgg: spec.id === 'egg' };
  }
  state.boardCuts += 1;
  return {
    chopped: true,
    finished: state.boardCuts >= spec.cutsNeeded,
    isEgg: spec.id === 'egg',
  };
}

export function addIngredientToPot(state: KitchenState, id: IngredientId): void {
  if (state.potItems.length >= 6) {
    state.potItems.shift();
  }
  state.potItems.push(id);
  if (state.boardItem === id) {
    state.boardItem = null;
    state.boardCuts = 0;
  }
}

export function scoopSoupToBowl(state: KitchenState): boolean {
  if (state.potItems.length === 0) return false;
  state.bowlFilled = true;
  state.bowlDirty = false;
  state.bowlColor = computeSoupColor(state.potItems);
  return true;
}

export function feedDiner(state: KitchenState): { ate: boolean; burped: boolean } {
  state.bitesTaken += 1;
  state.chewTimer = 1.25;
  state.happyTimer = 1.6;
  state.mouthOpen = 0;
  if (state.bowlFilled) {
    state.bowlFilled = false;
    state.bowlDirty = true;
  }
  const burped = state.bitesTaken % 4 === 0;
  if (burped) {
    state.burpTimer = 1.1;
  }
  return { ate: true, burped };
}

export function washBowlWithFaucet(state: KitchenState): boolean {
  if (!state.bowlDirty) return false;
  state.bowlDirty = false;
  return true;
}

export function stepKitchenState(state: KitchenState, dt: number): void {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const simmerTarget = state.burnerOn && state.potItems.length > 0 ? 1 : 0;
  state.simmerLevel += (simmerTarget - state.simmerLevel) * Math.min(1, safeDt * 1.6);
  if (state.chewTimer > 0) state.chewTimer = Math.max(0, state.chewTimer - safeDt);
  if (state.burpTimer > 0) state.burpTimer = Math.max(0, state.burpTimer - safeDt);
  if (state.happyTimer > 0) state.happyTimer = Math.max(0, state.happyTimer - safeDt);
  if (state.soupStirred > 0) state.soupStirred = Math.max(0, state.soupStirred - safeDt * 1.5);
}
