import {
  type BattlefieldState,
  type CellId,
  type GameViewBattlefieldState,
  getBattlefieldLayout,
} from './Battlefield.js';
import type { GameCoin } from './GameCoin.js';
import { getUnitActionStrategy } from './getUnitActionStrategy.js';
import { isAdjacentCell } from './isAdjacentCell.js';
import type { GameState, GameView } from './state.js';
import type { UnitId } from './UnitId.js';

export interface TurnActionOptions {
  captures: readonly UnitCaptureOption[];
  deployedUnitIds: readonly string[];
  deployCells: readonly CellId[];
  moves: readonly UnitMoveOptions[];
  recruitUnits: readonly UnitId[];
}

interface UnitCaptureOption {
  battlefieldUnitId: string;
  cellId: CellId;
  type: 'capture';
}

interface UnitMoveOptions {
  battlefieldUnitId: string;
  cellIds: readonly CellId[];
}

type ReadableGame = Pick<
  GameState | GameView,
  'battlefield' | 'currentPlayerId' | 'players' | 'settings' | 'status'
>;

type ReadableBattlefield = BattlefieldState | GameViewBattlefieldState;

export function getTurnActionOptions(
  game: ReadableGame,
  playerId: string,
  coinIndex: number
): TurnActionOptions {
  const emptyOptions: TurnActionOptions = {
    captures: [],
    deployedUnitIds: [],
    deployCells: [],
    moves: [],
    recruitUnits: [],
  };

  if (
    game.status !== 'active' ||
    game.currentPlayerId !== playerId ||
    game.battlefield === null ||
    !Number.isInteger(coinIndex) ||
    coinIndex < 0
  ) {
    return emptyOptions;
  }

  const battlefield: ReadableBattlefield = game.battlefield;
  const resources = battlefield.playerResources.find(
    (item) => item.playerId === playerId
  );
  const selectedCoin: GameCoin | undefined = resources?.hand?.at(coinIndex);

  if (selectedCoin === undefined) {
    return emptyOptions;
  }

  const recruitUnits =
    resources?.supply
      .filter((item) => item.count > 0)
      .map((item) => item.unitId) ?? [];

  if (selectedCoin.kind === 'royal') {
    return { ...emptyOptions, recruitUnits };
  }

  const deployedUnits = battlefield.units.filter(
    (unit) => unit.ownerId === playerId && unit.unitId === selectedCoin.unitId
  );
  const deployedUnitIds = deployedUnits.map((unit) => unit.id);
  const strategy = getUnitActionStrategy(selectedCoin.unitId);

  const layout = getBattlefieldLayout(game.settings.format);
  const moves = deployedUnits
    .map((unit) => ({
      battlefieldUnitId: unit.id,
      cellIds: layout.cells
        .filter(
          (cell) =>
            isAdjacentCell(unit.cellId, cell.cellId) &&
            !battlefield.units.some((other) => other.cellId === cell.cellId)
        )
        .map((cell) => cell.cellId),
    }))
    .filter((move) => move.cellIds.length > 0);

  const player = game.players.find((item) => item.id === playerId);

  if (player === undefined) {
    return emptyOptions;
  }

  const deployCells = strategy.getDeployCells({
    battlefield,
    layout,
    playerId,
    players: game.players,
  });

  const captures = deployedUnits
    .filter((unit) =>
      battlefield.controlPoints.some(
        (point) =>
          point.cellId === unit.cellId && point.ownerTeam !== player.team
      )
    )
    .map<UnitCaptureOption>((unit) => ({
      battlefieldUnitId: unit.id,
      cellId: unit.cellId,
      type: 'capture',
    }));

  return { captures, deployedUnitIds, deployCells, moves, recruitUnits };
}
