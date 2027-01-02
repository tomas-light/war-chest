export interface UnitSelection {
  action: 'capture' | 'move' | 'tactic';
  unitIds: readonly string[];
}
