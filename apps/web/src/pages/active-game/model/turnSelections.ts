import type { GameCoin } from '@war-chest/game-engine';

export interface TargetSelection {
  battlefieldUnitId: string | null;
  coinIndex: number;
  eventSequence: number;
  type: 'deploy' | 'move' | 'recruit' | 'tactic';
}

export interface SelectedCoin {
  anchorElement: HTMLButtonElement;
  coin: GameCoin;
  eventSequence: number;
  index: number;
}

export interface SelectedManeuverUnit {
  anchorElement: HTMLButtonElement;
  battlefieldUnitId: string;
  coinIndex: number;
  eventSequence: number;
}
