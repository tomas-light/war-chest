import type {
  BattlefieldLayout,
  BattlefieldState,
  GameViewBattlefieldState,
} from './Battlefield.js';
import type { GamePlayer } from './state.js';

export interface UnitDeploymentInput {
  battlefield: BattlefieldState | GameViewBattlefieldState;
  layout: BattlefieldLayout;
  playerId: string;
  players: readonly Pick<GamePlayer, 'id' | 'team'>[];
}
