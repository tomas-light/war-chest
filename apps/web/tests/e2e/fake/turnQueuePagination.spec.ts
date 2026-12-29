import { expect, test } from '@playwright/test';
import type {
  CreateGameRequest,
  GameResponse,
  JoinGameRequest,
  PassTurnRequest,
  StartGameRequest,
} from '@war-chest/api-contracts';

interface SetupGameApi {
  createGame(request: CreateGameRequest): Promise<GameResponse>;
  getGame(gameId: string): Promise<GameResponse>;
  joinGame(gameId: string, request: JoinGameRequest): Promise<GameResponse>;
  passTurn(gameId: string, request: PassTurnRequest): Promise<GameResponse>;
  startGame(gameId: string, request: StartGameRequest): Promise<GameResponse>;
}

interface FakeApiModule {
  createFakeGameApi(this: void, userId: string): SetupGameApi;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'war-chest-dev-backend',
      JSON.stringify({ state: { backend: 'fake' }, version: 0 })
    );
  });
  await page.goto('/login');
  await page.getByLabel('Email').fill('archer@example.com');
  await page.getByRole('button', { name: 'Получить код' }).click();
  await page.getByLabel('Код из письма').fill('123456');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).toHaveURL(/\/lobby$/);

  const gameId = await page.evaluate(async () => {
    const moduleUrl = '/src/shared/api/fake/createFakeGameApi.ts';
    const module: unknown = await import(moduleUrl);
    const { createFakeGameApi } = module as FakeApiModule;
    const first = createFakeGameApi('10000000-0000-4000-8000-000000000001');
    const second = createFakeGameApi('10000000-0000-4000-8000-000000000002');
    let game = await first.createGame({
      commandId: crypto.randomUUID(),
      format: 'duel',
    });
    game = await first.joinGame(game.gameId, {
      commandId: crypto.randomUUID(),
      expectedVersion: game.view.lastEventSequence,
      seat: 1,
      team: 'white',
    });
    game = await second.joinGame(game.gameId, {
      commandId: crypto.randomUUID(),
      expectedVersion: game.view.lastEventSequence,
      seat: 1,
      team: 'black',
    });
    game = await first.startGame(game.gameId, {
      commandId: crypto.randomUUID(),
      expectedVersion: game.view.lastEventSequence,
    });

    for (let turn = 0; turn < 52; turn += 1) {
      const current = createFakeGameApi(game.view.currentPlayerId ?? '');
      const currentGame = await current.getGame(game.gameId);
      game = await current.passTurn(game.gameId, {
        coinIndex: 0,
        commandId: crypto.randomUUID(),
        expectedVersion: currentGame.view.lastEventSequence,
      });
    }

    return game.gameId;
  });
  await page.goto(`/games/play/${gameId}`);
});

test('opens the latest full page and prepends older pages on leftward scrolling without moving existing turns', async ({
  page,
}) => {
  const queue = page.getByRole('complementary', { name: 'Очередь ходов' });
  const viewport = queue.getByRole('list');
  const firstStep = viewport.getByRole('listitem').first();
  await expect(firstStep).toHaveAttribute('aria-setsize', '20');
  await expect
    .poll(() => viewport.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(0);

  await viewport.evaluate((element) => {
    element.scrollLeft = 9;
  });
  await expect(firstStep).toHaveAttribute('aria-posinset', '1');
  const previousFirstSequence = await firstStep.getAttribute('data-sequence');

  const stepWidth = await firstStep.evaluate((element) => {
    const next = element.nextElementSibling;

    if (next === null) {
      throw new Error('Expected a second visible turn.');
    }

    return (
      next.getBoundingClientRect().left - element.getBoundingClientRect().left
    );
  });

  await viewport.hover();
  await page.mouse.wheel(0, -500);
  await expect(firstStep).toHaveAttribute('aria-setsize', '40');
  await expect
    .poll(() => viewport.evaluate((element) => element.scrollLeft))
    .toBe(20 * stepWidth);
  const preservedStep = queue.locator(
    `[data-sequence="${previousFirstSequence}"]`
  );
  const viewportBounds = await viewport.boundingBox();
  const preservedBounds = await preservedStep.boundingBox();
  expect(viewportBounds).not.toBeNull();
  expect(preservedBounds).not.toBeNull();
  expect(preservedBounds?.x).toBe(viewportBounds?.x);

  await page.mouse.wheel(0, -2000);
  await expect(firstStep).toHaveAttribute('aria-setsize', '52');
  await expect
    .poll(() => viewport.evaluate((element) => element.scrollLeft))
    .toBe(12 * stepWidth);

  await page.mouse.wheel(0, -2000);
  await expect(
    queue.getByRole('button', { name: 'Загрузить предыдущие ходы' })
  ).toBeDisabled();
});

test('keeps focus across virtualized turns and opens the chosen turn with Enter', async ({
  page,
}) => {
  const queue = page.getByRole('complementary', { name: 'Очередь ходов' });
  const latest = queue.locator('[aria-posinset="20"] button');
  await expect(latest).toBeInViewport();
  await latest.focus();

  for (let position = 19; position >= 10; position -= 1) {
    await page.keyboard.press('ArrowLeft');
    const step = queue.locator(`[aria-posinset="${position}"] button`);
    await expect(step).toBeFocused();
    await expect(step).toBeInViewport({ ratio: 0.95 });
  }

  await page.keyboard.press('ArrowRight');
  const selected = queue.locator('[aria-posinset="11"] button');
  await expect(selected).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(selected).toHaveAttribute('aria-current', 'step');
});

test('loads an older full page by dragging the rail to the left boundary', async ({
  page,
}) => {
  const queue = page.getByRole('complementary', { name: 'Очередь ходов' });
  const viewport = queue.getByRole('list');
  const firstStep = viewport.getByRole('listitem').first();
  await expect(firstStep).toHaveAttribute('aria-setsize', '20');
  await expect
    .poll(() => viewport.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(0);
  await viewport.evaluate((element) => {
    element.scrollLeft = 9;
  });
  await expect(firstStep).toHaveAttribute('aria-posinset', '1');
  const bounds = await viewport.boundingBox();
  expect(bounds).not.toBeNull();
  if (bounds === null) {
    return;
  }

  await page.mouse.move(bounds.x + 50, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 150, bounds.y + bounds.height / 2);
  await page.mouse.up();
  await expect(firstStep).toHaveAttribute('aria-setsize', '40');
});

test('loads an older full page by pulling the mobile rail right with touch', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const queue = page.getByRole('complementary', { name: 'Очередь ходов' });
  const viewport = queue.getByRole('list');
  const firstStep = viewport.getByRole('listitem').first();
  await expect(firstStep).toHaveAttribute('aria-setsize', '20');
  await expect
    .poll(() => viewport.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(0);
  await viewport.evaluate((element) => {
    element.scrollLeft = 9;
  });
  await expect(firstStep).toHaveAttribute('aria-posinset', '1');
  const bounds = await viewport.boundingBox();
  expect(bounds).not.toBeNull();
  if (bounds === null) {
    return;
  }

  const session = await page.context().newCDPSession(page);
  const startY = bounds.y + bounds.height / 2;
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: bounds.x + 25, y: startY }],
  });
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: bounds.x + 95, y: startY }],
  });
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await expect(firstStep).toHaveAttribute('aria-setsize', '40');
});
