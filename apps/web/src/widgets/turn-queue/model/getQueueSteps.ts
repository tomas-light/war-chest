import type { GameTurnHistoryItem } from '@war-chest/api-contracts';
import type { CardSelection, GameView } from '@war-chest/game-engine';

export interface QueueStep {
  action:
    'ban' | 'deploy' | 'move' | 'pass' | 'pick' | 'recruit' | 'tactic' | 'turn';
  key: string;
  playerId: string;
  state: 'current' | 'done' | 'upcoming';
  sequence?: number;
}

export interface PendingTurn {
  playerId: string;
  sequence: number;
}

export function getQueueSteps(
  view: GameView,
  historyItems: readonly GameTurnHistoryItem[],
  pendingTurns: readonly PendingTurn[]
): QueueStep[] {
  if (view.status === 'cardSelection' && view.cardSelection !== null) {
    return getCardSelectionSteps(
      view.cardSelection,
      view.settings.cardSelectionMode === 'eliminationDraft'
    );
  }

  if (view.status === 'active' || view.status === 'finished') {
    const completedSteps = [
      ...historyItems.map((item) => ({
        sequence: item.sequence,
        step: {
          action: item.action,
          key: `history-${item.sequence}`,
          playerId: item.playerId,
          sequence: item.sequence,
          state: 'done' as const,
        },
      })),
      ...pendingTurns.map((turn) => ({
        sequence: turn.sequence,
        step: {
          action: 'turn' as const,
          key: `history-${turn.sequence}`,
          playerId: turn.playerId,
          state: 'done' as const,
        },
      })),
    ]
      .sort((first, second) => first.sequence - second.sequence)
      .map((item) => item.step);

    return completedSteps;
  }

  return [];
}

function getCardSelectionSteps(
  selection: CardSelection,
  isElimination: boolean
): QueueStep[] {
  const actions: QueueStep['action'][] = [];

  if (isElimination) {
    actions.push(...selection.playerOrder.map(() => 'ban' as const));
  }

  const cardsPerPlayer = selection.playerOrder.length === 2 ? 4 : 3;
  const totalPicks = cardsPerPlayer * selection.playerOrder.length;
  const playerIds: string[] = [];

  if (isElimination) {
    playerIds.push(...selection.playerOrder);
  }

  for (let pickIndex = 0; pickIndex < totalPicks; pickIndex += 1) {
    const round = Math.floor(pickIndex / selection.playerOrder.length);
    const position = pickIndex % selection.playerOrder.length;
    const playerIndex =
      round % 2 === 0 ? position : selection.playerOrder.length - 1 - position;
    const playerId = selection.playerOrder[playerIndex];

    if (playerId !== undefined) {
      playerIds.push(playerId);
      actions.push('pick');
    }
  }

  const steps: QueueStep[] = playerIds.map((playerId, index) => ({
    action: actions[index] ?? 'pick',
    key: `selection-${index}`,
    playerId,
    state: getStepState(index, selection.choices.length),
  }));

  return limitFutureSteps(steps);
}

function limitFutureSteps(steps: QueueStep[]): QueueStep[] {
  const currentStepIndex = steps.findIndex((step) => step.state === 'current');

  if (currentStepIndex < 0) {
    return steps;
  }

  let lastVisibleIndex = currentStepIndex;

  for (let index = 0; index <= currentStepIndex; index += 1) {
    const playerId = steps[index]?.playerId;
    const nextOwnTurnIndex = steps.findIndex(
      (step, stepIndex) => stepIndex > index && step.playerId === playerId
    );

    if (nextOwnTurnIndex < 0) {
      return steps;
    }

    lastVisibleIndex = Math.max(lastVisibleIndex, nextOwnTurnIndex);
  }

  return steps.slice(0, lastVisibleIndex + 1);
}

function getStepState(
  index: number,
  completedCount: number
): QueueStep['state'] {
  if (index < completedCount) {
    return 'done';
  }

  if (index === completedCount) {
    return 'current';
  }

  return 'upcoming';
}
