import type { ReactNode } from 'react';

export interface GameSummaryMember {
  content: ReactNode;
  id: string;
}

export interface GameSummaryTeam {
  isWinner?: boolean;
  members: readonly GameSummaryMember[];
  name: string;
}
