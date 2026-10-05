import type { GameCoin } from '@war-chest/game-engine';

export interface HandCoinClickInput {
  anchorElement: HTMLButtonElement;
  coin: GameCoin;
  index: number;
}
