import type {
  GameCommandData,
  GameFormat,
  GamePreparationSettings,
  GameSettings,
  GameView,
  GameViewBattlefieldState,
  GameViewEventData,
  TurnAction,
  UnitId,
} from '@war-chest/game-engine';

export const API_ERROR_CODES = [
  'avatar_not_found',
  'avatar_invalid',
  'avatar_too_large',
  'command_id_conflict',
  'feature_flags_unavailable',
  'game_command_forbidden',
  'game_command_rejected',
  'game_not_found',
  'game_position_occupied',
  'game_version_conflict',
  'internal_error',
  'email_code_invalid',
  'email_code_rate_limited',
  'email_delivery_unavailable',
  'invalid_cursor',
  'invalid_message',
  'invalid_request',
  'not_found',
  'player_already_in_game',
  'registration_ticket_invalid',
  'unauthorized',
  'user_not_found',
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export interface PublicUser {
  avatarVersion: string | null;
  displayName: string;
  id: string;
}

export interface UserGameParticipant extends PublicUser {
  seat: number;
  team: 'black' | 'white';
}

export interface UserFinishedGame {
  finishedAt: string;
  id: string;
  participants: readonly UserGameParticipant[];
  result: 'defeat' | 'victory';
  settings: GameSettings;
  team: 'black' | 'white';
  winnerTeam: 'black' | 'white';
}

export interface UserGamesResponse {
  items: readonly UserFinishedGame[];
  nextCursor: string | null;
}

export interface SessionResponse {
  expiresAt: string;
  user: PublicUser;
}

export const AVATAR_PRESETS = [
  'pinkSmile',
  'mintWink',
  'lavenderSleepy',
  'butterJoy',
  'skyCurious',
  'peachShy',
  'coralMischief',
  'periwinkleLaugh',
  'turquoiseSurprise',
  'apricotCalm',
  'lilacFreckles',
  'creamRound',
  'roseTuft',
  'blueGrin',
  'melonDreamy',
  'clown',
] as const;

export type AvatarPresetId = (typeof AVATAR_PRESETS)[number];

export interface RequestEmailCodeRequest {
  email: string;
}

export interface EmailCodeRequestedResponse {
  expiresAt: string;
  resendAvailableAt: string;
}

export interface VerifyEmailCodeRequest {
  code: string;
  email: string;
}

export type VerifyEmailCodeResponse =
  | {
      status: 'authenticated';
      session: SessionResponse;
    }
  | {
      expiresAt: string;
      registrationToken: string;
      status: 'registration_required';
    };

export interface CompleteEmailRegistrationRequest {
  displayName: string;
  registrationToken: string;
}

export interface UpdateCurrentUserRequest {
  displayName: string;
}

export interface SelectAvatarPresetRequest {
  presetId: AvatarPresetId;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
  };
}

export interface CreateGameRequest {
  commandId: string;
  format: GameFormat;
}

export interface GameResponse {
  gameId: string;
  players: readonly LobbyGamePlayer[];
  view: GameView;
}

export interface LobbyGamePlayer extends PublicUser {
  seat: number;
  team: 'black' | 'white';
}

export interface LobbyGame {
  createdAt: string;
  id: string;
  players: readonly LobbyGamePlayer[];
  settings: GameSettings;
  startedAt: string | null;
  status: 'active' | 'waiting';
}

export interface LobbyGamesResponse {
  currentPlayerGameId: string | null;
  items: readonly LobbyGame[];
}

export interface JoinGameRequest {
  commandId: string;
  expectedVersion: number;
  seat: number;
  team: 'black' | 'white';
}

export interface LeaveGameRequest {
  commandId: string;
  expectedVersion: number;
}

export interface LeaveGameResponse {
  gameId: string;
}

export interface StartGameRequest {
  commandId: string;
  expectedVersion: number;
}

export interface ConfirmCardChoiceRequest {
  commandId: string;
  expectedVersion: number;
  unitId: UnitId;
}

export interface CompleteCardSelectionRequest {
  commandId: string;
  expectedVersion: number;
}

export interface SwapPlayerPositionsRequest {
  commandId: string;
  expectedVersion: number;
}

export interface UpdateGameSettingsRequest extends GamePreparationSettings {
  commandId: string;
  expectedVersion: number;
}

export interface SurrenderGameRequest {
  commandId: string;
  expectedVersion: number;
}

export interface PassTurnRequest {
  coinIndex: number;
  commandId: string;
  expectedVersion: number;
}

export interface SaveTurnDraftRequest {
  action: TurnAction;
  coinIndex: number;
  expectedVersion: number;
}

export interface ConfirmTurnDraftRequest {
  commandId: string;
  draftId: string;
  expectedVersion: number;
  revision: number;
}

export interface CancelTurnDraftRequest {
  draftId: string;
  revision: number;
}

export interface GameTurnDraft {
  action: TurnAction;
  baseVersion: number;
  coinIndex: number;
  id: string;
  projectedBattlefield: GameViewBattlefieldState;
  revision: number;
}

export interface GameTurnDraftResponse {
  draft: GameTurnDraft | null;
}

export interface GameEventsResponse {
  events: readonly GameViewEventData[];
  gameId: string;
}

export interface GameTurnHistoryItem {
  action: TurnAction['type'] | 'pass';
  playerId: string;
  sequence: number;
}

export interface GameTurnHistoryResponse {
  items: readonly GameTurnHistoryItem[];
  nextCursor: number | null;
}

export interface GameTurnHistoryQuery {
  beforeSequence?: number;
  limit: number;
}

export interface GameJoinMessage {
  gameId: string;
}

export interface GameLeaveMessage {
  gameId: string;
}

export interface GameSyncMessage {
  afterSequence: number;
  gameId: string;
}

export interface GameCommandMessage {
  command: Exclude<
    GameCommandData,
    { type: 'FinishGame' | 'PerformTurnAction' | 'TestMove' }
  >;
  commandId: string;
  expectedVersion: number;
  gameId: string;
}

export interface GameSnapshotMessage {
  gameId: string;
  view: GameView;
}

export interface GameEventsMessage {
  events: readonly GameViewEventData[];
  gameId: string;
}

export interface GameErrorMessage {
  code: string;
  currentVersion?: number;
  gameId: string | null;
  message: string;
}

export interface LobbyUpdatedMessage {
  gameId: string;
}

export interface ClientToServerEvents {
  'game:command': (message: GameCommandMessage) => void;
  'game:join': (message: GameJoinMessage) => void;
  'game:leave': (message: GameLeaveMessage) => void;
  'game:sync': (message: GameSyncMessage) => void;
  'lobby:subscribe': (acknowledge: () => void) => void;
}

export interface ServerToClientEvents {
  'game:error': (message: GameErrorMessage) => void;
  'game:events': (message: GameEventsMessage) => void;
  'game:snapshot': (message: GameSnapshotMessage) => void;
  'lobby:updated': (message: LobbyUpdatedMessage) => void;
}

export interface InterServerEvents {}

export interface SocketData {
  userId: string;
}
