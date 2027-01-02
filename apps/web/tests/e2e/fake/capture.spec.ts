import { expect, test } from '@playwright/test';
import { advanceToUnitCoin, prepareUnitDuel } from './prepareUnitDuel';

test.use({ actionTimeout: 10_000 });

for (const width of [1440, 902, 390, 320]) {
  test(`capture previews control privately, then updates the opponent and history at ${width}px`, async ({
    context,
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const {
      actingPage: actor,
      observingPage: observer,
      setup,
      coinIndex,
    } = await prepareUnitDuel({ context, page, unitId: 'lightCavalry', width });
    const destination = setup.team === 'white' ? 'D2' : 'D6';
    const hand = actor.getByRole('button', {
      name: /^(Жетон |Королевский жетон )/,
    });
    const draft = actor.getByRole('region', { name: 'Черновик хода' });

    await actor.goto(`/games/play/${setup.gameId}`);
    await hand.nth(coinIndex).click();
    await actor.getByRole('button', { name: 'Манёвр', exact: true }).click();
    await expect(
      actor.getByRole('button', { name: 'Захват', exact: true })
    ).toBeDisabled();
    await actor.getByRole('button', { name: 'Тактика', exact: true }).click();
    await actor
      .getByRole('button', {
        name: `Переместить на клетку ${destination}`,
        exact: true,
      })
      .click();
    await draft.getByRole('button', { name: 'Подтвердить ход' }).click();
    await expect(draft).toHaveCount(0);

    const captureCoinIndex = await advanceToUnitCoin(page, setup);
    await actor.reload();
    await observer.goto(`/games/play/${setup.gameId}`);
    const score = actor.locator(`[data-team="${setup.team}"] [role="status"]`);
    const observedScore = observer.locator(
      `[data-team="${setup.team}"] [role="status"]`
    );
    const turn = actor.getByRole('button', { name: /захватил точку/ });
    const cell = actor.getByRole('gridcell', {
      name: `Клетка ${destination}`,
      exact: true,
    });
    const observedCell = observer.getByRole('gridcell', {
      name: `Клетка ${destination}`,
      exact: true,
    });
    const owner =
      setup.team === 'white'
        ? 'Точку контролирует белая команда'
        : 'Точку контролирует чёрная команда';

    await expect(cell).toHaveAccessibleDescription('Нейтральная точка');
    await expect(score).toHaveText('2');
    await expect(observedScore).toHaveText('2');

    if (width === 902) {
      await actor.setViewportSize({ width, height: 981 });
      await expect(hand.first()).toBeInViewport({ ratio: 1 });
      await actor.screenshot({
        animations: 'disabled',
        path: testInfo.outputPath('duel-desktop.png'),
      });
    }

    await capture();
    await expect(cell).toHaveAccessibleDescription(owner);
    await expect(observedCell).toHaveAccessibleDescription('Нейтральная точка');
    await expect(score).toHaveText('3');
    await expect(observedScore).toHaveText('2');
    await expect(turn).toHaveCount(0);
    await actor.screenshot({
      animations: 'disabled',
      path: testInfo.outputPath('capture-draft.png'),
      fullPage: true,
    });

    const queue = actor.getByRole('complementary', { name: 'Очередь ходов' });
    const latest = queue.getByRole('listitem').last().getByRole('button');
    await latest.press('Enter');
    await expect(latest).toHaveAttribute('aria-current', 'step');
    await expect(draft).toHaveCount(0);
    await expect(score).toHaveText('2');
    await expect(cell).toHaveAccessibleDescription('Нейтральная точка');
    await queue
      .getByRole('button', { name: 'Вернуться к текущему ходу' })
      .click();
    await expect(score).toHaveText('3');
    await expect(cell).toHaveAccessibleDescription(owner);

    await draft.getByRole('button', { name: 'Отменить ход' }).click();
    await expect(cell).toHaveAccessibleDescription('Нейтральная точка');
    await expect(score).toHaveText('2');
    await capture();
    await actor.reload();
    await expect(draft).toContainText(`Захват точки ${destination}`);
    await expect(score).toHaveText('3');
    await expect(observedScore).toHaveText('2');
    await draft.getByRole('button', { name: 'Подтвердить ход' }).click();
    await expect(draft).toHaveCount(0);
    await expect(observedScore).toHaveText('3');
    await expect(observedCell).toHaveAccessibleDescription(owner);
    await expect(score).toHaveText('3');
    await turn.focus();
    const detail = actor.getByRole('dialog', { name: 'Детали хода' });
    await expect(detail.getByText('Захват', { exact: true })).toBeVisible();
    await expect(detail.getByText(`Клетка ${destination}`)).toBeVisible();
    await actor.screenshot({
      animations: 'disabled',
      path: testInfo.outputPath('capture-history.png'),
      fullPage: true,
    });

    async function capture(): Promise<void> {
      await hand.nth(captureCoinIndex).click();
      await actor.getByRole('button', { name: 'Манёвр', exact: true }).click();
      const button = actor.getByRole('button', { name: 'Захват', exact: true });
      await expect(button).toBeEnabled();
      await button.focus();
      await expect(button).toBeFocused();
      await actor.keyboard.press('Enter');
      await expect(draft).toContainText(`Захват точки ${destination}`);
    }
  });
}

test('warns about the missing Warrior Priest draw before confirming a basic capture', async ({
  context,
  page,
}) => {
  test.setTimeout(120_000);
  const { actingPage, setup, openManeuver } = await prepareUnitDuel({
    context,
    page,
    unitId: 'warriorPriest',
    width: 320,
  });
  const path = setup.team === 'white' ? ['C1', 'D2'] : ['E7', 'D6'];
  const draft = actingPage.getByRole('region', { name: 'Черновик хода' });
  const confirm = draft.getByRole('button', { name: 'Подтвердить ход' });

  for (const cellId of path) {
    await openManeuver();
    await actingPage
      .getByRole('button', { name: 'Движение', exact: true })
      .click();
    await actingPage
      .getByRole('button', { name: `Переместить на клетку ${cellId}` })
      .click();
    await confirm.click();
    await expect(draft).toHaveCount(0);
  }

  await openManeuver();
  await actingPage.getByRole('button', { name: 'Захват', exact: true }).click();
  await expect(draft).toContainText(
    'Дополнительный добор Воина-жреца пока недоступен.'
  );
  await expect(confirm).toBeInViewport({ ratio: 1 });
  await confirm.click();
  await expect(draft).toHaveCount(0);
  await expect(
    actingPage.locator(`[data-team="${setup.team}"] [role="status"]`)
  ).toHaveText('3');
});

test('the sixth controlled point finishes the duel for both players on confirmation', async ({
  context,
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  const { actingPage, observingPage, setup, openManeuver } =
    await prepareUnitDuel({
      context,
      page,
      unitId: 'lightCavalry',
      width: 1440,
    });
  const locations =
    setup.team === 'white'
      ? ['D2', 'E4', 'C4', 'D6']
      : ['D6', 'C4', 'E4', 'D2'];
  const gameUrl = `/games/play/${setup.gameId}`;
  const score = actingPage.locator(
    `[data-team="${setup.team}"] [role="status"]`
  );
  const draft = actingPage.getByRole('region', { name: 'Черновик хода' });
  const confirmation = draft.getByRole('button', { name: 'Подтвердить ход' });
  const victory = actingPage.getByRole('heading', { name: 'Вы победили' });
  const defeat = observingPage.getByRole('heading', { name: 'Вы проиграли' });

  for (const [index, cellId] of locations.entries()) {
    await openManeuver();
    await actingPage
      .getByRole('button', { name: 'Тактика', exact: true })
      .click();
    await actingPage
      .getByRole('button', { name: `Переместить на клетку ${cellId}` })
      .click();
    await confirmation.click();
    await expect(draft).toHaveCount(0);

    await openManeuver();

    if (cellId === locations.at(-1)) {
      await observingPage.goto(gameUrl);
      await expect(
        observingPage.locator(`[data-team="${setup.team}"] [role="status"]`)
      ).toHaveText('5');
    }

    await actingPage
      .getByRole('button', { name: 'Захват', exact: true })
      .click();
    await expect(score).toHaveText(String(index + 3));
    await expect(victory).toHaveCount(0);
    await confirmation.click();
    await expect(draft).toHaveCount(0);
  }

  await expect(victory).toBeVisible();
  await expect(defeat).toBeVisible();
  await actingPage.reload();
  await expect(victory).toBeVisible();
  await expect(score).toHaveText('6');
  await expect(
    actingPage.locator('[data-current="true"] [data-resource="supply"]')
  ).toBeInViewport({ ratio: 1 });
  await actingPage.screenshot({
    animations: 'disabled',
    path: testInfo.outputPath('capture-win.png'),
    fullPage: true,
  });

  const winningTurn = actingPage
    .getByRole('button', { name: /захватил точку/ })
    .last();
  await winningTurn.focus();
  const detail = actingPage.getByRole('dialog', { name: 'Детали хода' });
  await expect(detail.getByText(`Клетка ${locations.at(-1)}`)).toBeVisible();
  await winningTurn.press('ArrowLeft');
  await actingPage.keyboard.press('Enter');
  await expect(score).toHaveText('5');
  await winningTurn.press('Enter');
  await expect(victory).toBeVisible();
  await expect(score).toHaveText('6');
  await expect(
    actingPage.getByRole('button', { name: 'Вернуться к текущему ходу' })
  ).toHaveCount(0);
});
