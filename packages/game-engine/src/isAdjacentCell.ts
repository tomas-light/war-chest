import type { CellId } from './Battlefield.js';

export function isAdjacentCell(source: CellId, target: CellId): boolean {
  const columnDelta = target.charCodeAt(0) - source.charCodeAt(0);
  const rowDelta = Number(target.slice(1)) - Number(source.slice(1));

  return (
    (columnDelta === 0 && Math.abs(rowDelta) === 1) ||
    (rowDelta === 0 && Math.abs(columnDelta) === 1) ||
    (columnDelta === rowDelta && Math.abs(columnDelta) === 1)
  );
}
