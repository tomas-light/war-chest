import type {
  GameCoin,
  GameViewPlayerBattlefieldResources,
} from '@war-chest/game-engine';

export interface ResourceStack {
  coin: GameCoin | null;
  count: number;
  key: string;
  total?: number;
}

export function getResourceStacks(
  resources: GameViewPlayerBattlefieldResources
) {
  const discard = new Map<string, ResourceStack>();
  const eliminated = new Map<string, ResourceStack>();
  const supply: ResourceStack[] = [];

  for (const item of resources.discard) {
    const coin = item.faceUp ? item.coin : null;

    addCoin(discard, coin);
  }

  for (const unitId of resources.eliminated) {
    addCoin(eliminated, { kind: 'unit', unitId });
  }

  for (const { count, total, unitId } of resources.supply) {
    if (count > 0) {
      supply.push({
        coin: { kind: 'unit', unitId },
        count,
        key: unitId,
        total,
      });
    }
  }

  const hidden = discard.get('hidden');
  discard.delete('hidden');
  const open = Array.from(discard.values());

  return {
    discard: hidden === undefined ? open : [hidden, ...open],
    eliminated: Array.from(eliminated.values()),
    supply,
  };
}

function addCoin(
  stacks: Map<string, ResourceStack>,
  coin: GameCoin | null
): void {
  const key = coin?.kind === 'unit' ? coin.unitId : (coin?.kind ?? 'hidden');
  const stack = stacks.get(key);

  if (stack === undefined) {
    stacks.set(key, { coin, count: 1, key });
  } else {
    stack.count += 1;
  }
}
