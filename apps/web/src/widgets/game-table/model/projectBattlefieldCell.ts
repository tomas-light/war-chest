import type { CellId, GameFormat } from '@war-chest/game-engine';

interface Point {
  x: number;
  y: number;
}

interface BattlefieldProjection {
  centerXPercent: number;
  horizontalStepPercent: number;
  originYPercent: number;
  verticalStepPercent: number;
}

const LAST_CANONICAL_CELL_INDEX = 6;

// Pixel-perfect cell centers measured in the corresponding Figma battlefield
// frames and converted to percentages so they scale with the board canvas.
const DUEL_PROJECTION: BattlefieldProjection = {
  centerXPercent: 50,
  horizontalStepPercent: 6.727,
  originYPercent: 93.5,
  verticalStepPercent: 7.253,
};

const TEAM_PROJECTION: BattlefieldProjection = {
  centerXPercent: 50,
  horizontalStepPercent: 5.422,
  originYPercent: 85.074,
  verticalStepPercent: 5.846,
};

export function projectBattlefieldCell(
  cellId: CellId,
  format: GameFormat,
  isFlipped: boolean
): Point {
  const column = cellId.charCodeAt(0) - 'A'.charCodeAt(0);
  const row = Number(cellId[1]) - 1;
  let projectedColumn = column;
  let projectedRow = row;

  if (isFlipped) {
    projectedColumn = LAST_CANONICAL_CELL_INDEX - column;
    projectedRow = LAST_CANONICAL_CELL_INDEX - row;
  }

  let projection = TEAM_PROJECTION;
  if (format === 'duel') {
    projection = DUEL_PROJECTION;
  }

  return {
    x:
      projection.centerXPercent +
      (projectedColumn - projectedRow) * projection.horizontalStepPercent,
    y:
      projection.originYPercent -
      (projectedColumn + projectedRow) * projection.verticalStepPercent,
  };
}
