import type { GameCoin, TurnAction } from '@war-chest/game-engine';

export interface TargetSelection {
  battlefieldUnitId: string | null;
  coinIndex: number;
  eventSequence: number;
  type: TurnAction['type'];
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
