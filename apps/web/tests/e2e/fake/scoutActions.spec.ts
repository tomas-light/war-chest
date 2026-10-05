import { type Page, expect, test } from '@playwright/test';
import type {
  ConfirmTurnDraftRequest,
  CreateGameRequest,
  GameResponse,
  GameTurnDraftResponse,
  JoinGameRequest,
  PassTurnRequest,
  SaveTurnDraftRequest,
  StartGameRequest,
} from '@war-chest/api-contracts';
import type { FakeDatabase } from '@war-chest/fake-database';
import type { CellId, GameFormat, UnitId } from '@war-chest/game-engine';

const PLAYER_IDS = [
  '10000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000002',
  '10000000-0000-4000-8000-000000000003',
  '10000000-0000-4000-8000-000000000004',
];
const PLAYER_EMAILS = [
  'archer@example.com',
  'cavalry@example.com',
  'priest@example.com',
  'scout@example.com',
];

interface FakeApiModule {
  createFakeGameApi(this: void, userId: string): SetupGameApi;
}

interface SetupGameApi {
  confirmTurnDraft(
    gameId: string,
    request: ConfirmTurnDraftRequest
  ): Promise<GameResponse>;
  createGame(request: CreateGameRequest): Promise<GameResponse>;
  getGame(gameId: string): Promise<GameResponse>;
  joinGame(gameId: string, request: JoinGameRequest): Promise<GameResponse>;
  passTurn(gameId: string, request: PassTurnRequest): Promise<GameResponse>;
  saveTurnDraft(
    gameId: string,
    request: SaveTurnDraftRequest
  ): Promise<GameTurnDraftResponse>;
  startGame(gameId: string, request: StartGameRequest): Promise<GameResponse>;
}

interface FakeDatabaseModule {
  getFakeDatabase(this: void): Promise<FakeDatabase>;
}

interface AdvanceOptions {
  gameId: string;
  playerId: string;
  unitId?: UnitId;
}

interface SetupOptions {
  format: GameFormat;
  playerIds: string[];
}

test.use({ actionTimeout: 10_000 });

for (const format of ['duel', 'team'] as const) {
  for (const width of [1440, 390, 320]) {
    test(`Scout recruit, special deploy and move in ${format} at ${width}px`, async ({
      context,
      page,
    }, testInfo) => {
      test.setTimeout(150_000);
      await context.addInitScript(() => {
        localStorage.setItem(
          'war-chest-dev-backend',
          JSON.stringify({ state: { backend: 'fake' }, version: 0 })
        );
      });
      await page.goto('/');
      await signIn(page, 'archer@example.com');

      const setup = await page.evaluate(
        async (input: SetupOptions) => {
          const apiModuleUrl = '/src/shared/api/fake/createFakeGameApi.ts';
          const databaseModuleUrl = '/src/shared/api/fake/getFakeDatabase.ts';
          const apiModule: unknown = await import(apiModuleUrl);
          const databaseModule: unknown = await import(databaseModuleUrl);
          const { createFakeGameApi } = apiModule as FakeApiModule;
          const database = await (
            databaseModule as FakeDatabaseModule
          ).getFakeDatabase();
          const [creatorId, , , fourthPlayerId] = input.playerIds;

          if (creatorId === undefined || fourthPlayerId === undefined) {
            throw new Error('The scenario requires four player identities.');
          }

          await database.user.insert(fourthPlayerId, {
            avatarDataUrl: null,
            avatarPresetId: 'mintWink',
            createdAt: new Date(),
            displayName: 'Scout teammate',
            email: 'scout@example.com',
            id: fourthPlayerId,
          });
          const creatorApi = createFakeGameApi(creatorId);
          let game = await creatorApi.createGame({
            commandId: crypto.randomUUID(),
            format: input.format,
          });
          const playerCount = input.format === 'duel' ? 2 : 4;

          for (const [index, playerId] of input.playerIds
            .slice(0, playerCount)
            .entries()) {
            const team = index % 2 === 0 ? 'white' : 'black';
            game = await createFakeGameApi(playerId).joinGame(game.gameId, {
              commandId: crypto.randomUUID(),
              expectedVersion: game.view.lastEventSequence,
              seat: Math.floor(index / 2) + 1,
              team,
            });
          }

          const originalRandom = Math.random;
          Math.random = fixedRandom;

          try {
            game = await creatorApi.startGame(game.gameId, {
              commandId: crypto.randomUUID(),
              expectedVersion: game.view.lastEventSequence,
            });
          } finally {
            Math.random = originalRandom;
          }

          const scoutPlayer = game.view.players.find((player) =>
            player.cardIds.includes('scout')
          );

          if (scoutPlayer === undefined) {
            throw new Error('The deterministic game must include Scout.');
          }

          let friendlyPlayer = scoutPlayer;

          if (input.format === 'team') {
            const teammate = game.view.players.find(
              (player) =>
                player.id !== scoutPlayer.id && player.team === scoutPlayer.team
            );

            if (teammate === undefined) {
              throw new Error('The Scout must have a teammate.');
            }

            friendlyPlayer = teammate;
          }

          const friendlyUnitId = friendlyPlayer.cardIds.find(
            (unitId) => unitId !== 'scout' && unitId !== 'mercenary'
          );

          if (friendlyUnitId === undefined) {
            throw new Error('The friendly player must have a deployable unit.');
          }

          let friendlyCell: CellId = 'A3';
          let scoutCell: CellId = 'B3';

          if (scoutPlayer.team === 'black') {
            friendlyCell = 'F7';
            scoutCell = 'F6';
          }

          return {
            friendlyCell,
            friendlyPlayerId: friendlyPlayer.id,
            friendlyUnitId,
            gameId: game.gameId,
            playerId: scoutPlayer.id,
            scoutCell,
          };

          function fixedRandom(): number {
            return 0.37;
          }
        },
        { format, playerIds: PLAYER_IDS }
      );

      const friendlyCoinIndex = await advanceToCoin(page, {
        gameId: setup.gameId,
        playerId: setup.friendlyPlayerId,
        unitId: setup.friendlyUnitId,
      });
      await page.evaluate(
        async (input) => {
          const moduleUrl = '/src/shared/api/fake/createFakeGameApi.ts';
          const module: unknown = await import(moduleUrl);
          const api = (module as FakeApiModule).createFakeGameApi(
            input.friendlyPlayerId
          );
          const game = await api.getGame(input.gameId);
          const { draft } = await api.saveTurnDraft(input.gameId, {
            action: { cellId: input.friendlyCell, type: 'deploy' },
            coinIndex: input.coinIndex,
            expectedVersion: game.view.lastEventSequence,
          });

          if (draft === null) {
            throw new Error('Friendly deployment must save a draft.');
          }

          await api.confirmTurnDraft(input.gameId, {
            commandId: crypto.randomUUID(),
            draftId: draft.id,
            expectedVersion: draft.baseVersion,
            revision: draft.revision,
          });
        },
        { ...setup, coinIndex: friendlyCoinIndex }
      );

      const actingPage = await context.newPage();
      await actingPage.setViewportSize({ width, height: 1000 });
      await actingPage.emulateMedia({ reducedMotion: 'reduce' });
      await actingPage.goto('/');
      const email = PLAYER_EMAILS[PLAYER_IDS.indexOf(setup.playerId)];

      if (email === undefined) {
        throw new Error('The Scout player must have an email.');
      }

      await signIn(actingPage, email);
      const recruitCoinIndex = await advanceToCoin(page, {
        gameId: setup.gameId,
        playerId: setup.playerId,
      });
      await openGame(actingPage, setup.gameId);
      await actingPage
        .getByRole('button', { name: /^(Жетон |Королевский жетон )/ })
        .nth(recruitCoinIndex)
        .click();
      await actingPage
        .getByRole('button', { name: 'Нанять', exact: true })
        .click();
      await actingPage
        .getByRole('button', { name: 'Нанять: scout', exact: true })
        .click();
      await actingPage.getByRole('button', { name: 'Подтвердить ход' }).click();
      await expect(
        actingPage.getByRole('region', { name: 'Черновик хода' })
      ).toHaveCount(0);

      const scoutCoinIndex = await advanceToCoin(page, {
        gameId: setup.gameId,
        playerId: setup.playerId,
        unitId: 'scout',
      });
      await openGame(actingPage, setup.gameId);
      await actingPage
        .getByRole('button', {
          name: `Жетон scout ${scoutCoinIndex + 1}`,
          exact: true,
        })
        .click();
      await actingPage
        .getByRole('button', { name: 'Разыграть', exact: true })
        .click();
      const target = actingPage.getByRole('button', {
        name: `Разыграть на клетку ${setup.scoutCell}`,
        exact: true,
      });
      await expect(target).toBeEnabled();
      await expect(
        actingPage.getByRole('button', {
          name: `Разыграть на клетку ${setup.friendlyCell}`,
          exact: true,
        })
      ).toHaveCount(0);
      await target.focus();
      await actingPage.keyboard.press('Enter');
      await expect(
        actingPage.getByRole('img', {
          name: `scout на клетке ${setup.scoutCell}`,
          exact: true,
        })
      ).toBeVisible();
      await actingPage.reload();
      await expect(
        actingPage.getByRole('region', { name: 'Черновик хода' })
      ).toBeVisible();
      await actingPage.getByRole('button', { name: 'Отменить ход' }).click();
      await expect(
        actingPage.getByRole('img', { name: /^scout на клетке / })
      ).toHaveCount(0);
      await showOwnHand(actingPage);

      await actingPage
        .getByRole('button', {
          name: `Жетон scout ${scoutCoinIndex + 1}`,
          exact: true,
        })
        .click();
      await actingPage
        .getByRole('button', { name: 'Разыграть', exact: true })
        .click();
      await expect(target).toBeEnabled();
      await actingPage.screenshot({
        path: testInfo.outputPath('scout-deploy.png'),
        fullPage: true,
      });
      await target.click();
      await actingPage.getByRole('button', { name: 'Подтвердить ход' }).click();
      await expect(
        actingPage.getByRole('region', { name: 'Черновик хода' })
      ).toHaveCount(0);

      const moveCoinIndex = await advanceToCoin(page, {
        gameId: setup.gameId,
        playerId: setup.playerId,
        unitId: 'scout',
      });
      await openGame(actingPage, setup.gameId);
      await actingPage
        .getByRole('button', {
          name: `Жетон scout ${moveCoinIndex + 1}`,
          exact: true,
        })
        .click();
      await expect(
        actingPage.getByRole('button', { name: 'Разыграть', exact: true })
      ).toBeDisabled();
      await actingPage
        .getByRole('button', { name: 'Манёвр', exact: true })
        .click();
      await expect(
        actingPage.getByRole('button', { name: 'Тактика', exact: true })
      ).toHaveCount(0);
      await actingPage
        .getByRole('button', { name: 'Движение', exact: true })
        .click();
      const moveTarget = actingPage
        .getByRole('button', { name: /^Переместить на клетку / })
        .first();
      const label = await moveTarget.getAttribute('aria-label');

      if (label === null) {
        throw new Error('Movement must have a target label.');
      }

      await moveTarget.click();
      await actingPage.getByRole('button', { name: 'Подтвердить ход' }).click();
      await expect(
        actingPage.getByRole('region', { name: 'Черновик хода' })
      ).toHaveCount(0);
      await expect(
        actingPage.getByRole('img', {
          name: `scout на клетке ${label.replace('Переместить на клетку ', '')}`,
          exact: true,
        })
      ).toBeVisible();
      const dimensions = await actingPage.evaluate(() => ({
        client: document.documentElement.clientWidth,
        scroll: document.documentElement.scrollWidth,
      }));
      expect(dimensions.scroll).toBe(dimensions.client);
    });
  }
}

async function openGame(page: Page, gameId: string): Promise<void> {
  await page.goto(`/games/play/${gameId}`);
  await expect(
    page.getByRole('region', { name: 'Игровое поле' })
  ).toBeVisible();
  await showOwnHand(page);
}

async function showOwnHand(page: Page): Promise<void> {
  const coin = page
    .getByRole('button', { name: /^(Жетон |Королевский жетон )/ })
    .first();

  if (!(await coin.isVisible())) {
    await page
      .getByRole('button', { name: 'Показать другого игрока команды' })
      .last()
      .click();
  }

  await expect(coin).toBeVisible();
}

async function advanceToCoin(
  page: Page,
  options: AdvanceOptions
): Promise<number> {
  return page.evaluate(async (input: AdvanceOptions) => {
    const moduleUrl = '/src/shared/api/fake/createFakeGameApi.ts';
    const module: unknown = await import(moduleUrl);
    const { createFakeGameApi } = module as FakeApiModule;

    for (let turn = 0; turn < 100; turn += 1) {
      const current = await createFakeGameApi(input.playerId).getGame(
        input.gameId
      );
      const playerId = current.view.currentPlayerId;

      if (playerId === null) {
        throw new Error('The game must have a current player.');
      }

      const api = createFakeGameApi(playerId);
      const game = await api.getGame(input.gameId);
      const hand = game.view.battlefield?.playerResources.find(
        (item) => item.playerId === playerId
      )?.hand;
      const coinIndex =
        hand?.findIndex(
          (coin) =>
            input.unitId === undefined ||
            (coin.kind === 'unit' && coin.unitId === input.unitId)
        ) ?? -1;

      if (playerId === input.playerId && coinIndex >= 0) {
        return coinIndex;
      }

      await api.passTurn(input.gameId, {
        coinIndex: 0,
        commandId: crypto.randomUUID(),
        expectedVersion: game.view.lastEventSequence,
      });
    }

    throw new Error('The required coin did not appear in 100 turns.');
  }, options);
}

async function signIn(page: Page, email: string): Promise<void> {
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Получить код' }).click();
  await page.getByLabel('Код из письма').fill('123456');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).toHaveURL(/\/lobby$/);
}
