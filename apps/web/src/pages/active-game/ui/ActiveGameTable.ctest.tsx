import { expect, test } from '@playwright/test';

test.use({ locale: 'ru-RU' });

test('opens and toggles the action wheel from a hand coin', async ({
  page,
}) => {
  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/DuelWhitePlayer'
  );

  const coin = page.getByRole('button', { name: /Жетон .+ [1-3]/ }).last();
  await coin.click();
  await expect(page.getByRole('button', { name: 'Пас' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Манёвр' })).toBeDisabled();

  await page.getByRole('button', { name: 'Закрыть колесо действий' }).click();
  await expect(page.getByRole('button', { name: 'Пас' })).toHaveCount(0);
});

for (const story of ['DuelWhitePlayer', 'DuelRoyalWheel']) {
  test(`keeps an even inset around the selected hand token after resizing in ${story}`, async ({
    page,
  }) => {
    await page.goto(`/?story=pages/active-game/ui/ActiveGameTable/${story}`);
    const coin = page
      .getByRole('button', { name: /жетон .+ 1$|королевский жетон 1$/i })
      .first();
    await coin.click();

    const wheel = page.locator('[data-wheel="coin"]');
    const hub = wheel.locator('[data-hub]');
    const token = hub.locator(':scope > span > span');

    for (const width of [390, 320, 760, 761, 902, 1440]) {
      await page.setViewportSize({ height: 844, width });
      const handSize = await coin.evaluate(
        (element) => element.getBoundingClientRect().width
      );

      await expect
        .poll(() =>
          token.evaluate((element) => element.getBoundingClientRect().width)
        )
        .toBeCloseTo(handSize, 1);
      await expect(wheel).toBeInViewport({ ratio: 1 });
      const wheelBounds = await wheel.boundingBox();
      const hubBounds = await hub.boundingBox();
      const tokenBounds = await token.boundingBox();
      if (!wheelBounds || !hubBounds || !tokenBounds) {
        throw new Error('The wheel and its selected token must be visible.');
      }

      expect(hubBounds.x - wheelBounds.x).toBeCloseTo(100, 1);
      expect(hubBounds.y - wheelBounds.y).toBeCloseTo(100, 1);
      expect(wheelBounds.width - hubBounds.width).toBeCloseTo(200, 1);
      expect(wheelBounds.height - hubBounds.height).toBeCloseTo(200, 1);
      expect(tokenBounds.x - hubBounds.x).toBeCloseTo(8, 1);
      expect(tokenBounds.y - hubBounds.y).toBeCloseTo(8, 1);
      expect(hubBounds.width - tokenBounds.width).toBeCloseTo(16, 1);
      expect(hubBounds.height - tokenBounds.height).toBeCloseTo(16, 1);
    }
  });
}

for (const variant of [
  {
    actionIds: [
      'deploy',
      'reinforce',
      'maneuver',
      'pass',
      'initiative',
      'recruit',
    ],
    coinLabel: /Жетон .+ [1-3]/,
    count: 6,
    story: 'DuelWhitePlayer',
  },
  {
    actionIds: ['initiative', 'recruit', 'pass'],
    coinLabel: /Королевский жетон 1/,
    count: 3,
    story: 'DuelRoyalWheel',
  },
  {
    actionIds: ['deploy', 'reinforce', 'pass', 'initiative'],
    coinLabel: /Жетон .+ [1-3]/,
    count: 4,
    story: 'DuelWheelFourSectors',
  },
  {
    actionIds: ['deploy', 'reinforce', 'maneuver', 'pass', 'initiative'],
    coinLabel: /Жетон .+ [1-3]/,
    count: 5,
    story: 'DuelWheelFiveSectors',
  },
] as const) {
  test(`builds ${variant.count} adjoining wheel sectors from the supplied actions`, async ({
    page,
  }) => {
    await page.goto(
      `/?story=pages/active-game/ui/ActiveGameTable/${variant.story}`
    );
    await page.getByRole('button', { name: variant.coinLabel }).last().click();

    const wheel = page.locator(`[data-count="${variant.count}"]`);
    const actions = wheel.locator('button[data-action]');

    await expect(actions).toHaveCount(variant.count);
    await expect(wheel.locator('svg line')).toHaveCount(variant.count);
    expect(
      await actions.evaluateAll((buttons) =>
        buttons.map((button) => button.getAttribute('data-action'))
      )
    ).toEqual(variant.actionIds);
    const sectorClips = await actions.evaluateAll((buttons) =>
      buttons.map((button) => getComputedStyle(button).clipPath)
    );

    expect(new Set(sectorClips).size).toBe(variant.count);
    for (const clipPath of sectorClips) {
      expect(clipPath).toMatch(/^polygon\(/);
    }
  });
}

test('sends the pass command when its sector is clicked', async ({ page }) => {
  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/DuelWhitePlayer'
  );
  await page
    .getByRole('button', { name: /Жетон .+ [1-3]/ })
    .last()
    .click();

  const passRequest = page.waitForRequest(
    (request) => request.method() === 'POST' && request.url().endsWith('/pass')
  );
  await page.getByRole('button', { name: 'Пас' }).click();

  const request = await passRequest;

  expect(request.postDataJSON()).toEqual(
    expect.objectContaining({
      coinIndex: expect.any(Number),
      expectedVersion: 6,
    })
  );
});

test('highlights only the hovered or focused wheel sector', async ({
  page,
}) => {
  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/DuelWhitePlayer'
  );
  await page
    .getByRole('button', { name: /Жетон .+ [1-3]/ })
    .last()
    .click();

  const pass = page.getByRole('button', { name: 'Пас' });
  const recruit = page.getByRole('button', { name: 'Нанять' });

  await page.mouse.move(0, 0);
  const restingFill = await pass.evaluate(
    (element) => getComputedStyle(element).backgroundColor
  );

  await pass.hover();
  await expect(pass).not.toHaveCSS('background-color', restingFill);
  await expect(recruit).toHaveCSS('background-color', restingFill);
  await expect(recruit).toBeEnabled();

  await pass.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');

  await expect(pass).toBeFocused();
  await expect(pass.locator('[data-icon-first]')).toHaveCSS(
    'outline-style',
    'solid'
  );
});

test('keeps a pass error visible when the wheel opens near the viewport edge', async ({
  page,
}) => {
  await page.route('**/api/games/*/pass', async (route) => {
    await route.fulfill({ body: '{}', status: 500 });
  });
  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/DuelWhitePlayer'
  );
  await page
    .getByRole('button', { name: /Жетон .+ [1-3]/ })
    .last()
    .click();
  await page.getByRole('button', { name: 'Пас' }).click();

  await expect(page.getByRole('alert')).toBeInViewport();
});

test('keeps the five-sector wheel inside a narrow mobile viewport', async ({
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 320 });
  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/DuelWheelFiveSectors'
  );
  await page
    .getByRole('button', { name: /Жетон .+ [1-3]/ })
    .last()
    .click();

  const wheelBounds = await page.locator('[data-count="5"]').boundingBox();

  expect(wheelBounds).not.toBeNull();
  if (wheelBounds !== null) {
    expect(wheelBounds.x).toBeGreaterThanOrEqual(0);
    expect(wheelBounds.x + wheelBounds.width).toBeLessThanOrEqual(320);
  }
});

test('virtualizes horizontal history and keeps the current player pinned while browsing', async ({
  page,
}) => {
  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/DuelQueueHistory'
  );

  const queue = page.getByRole('complementary', { name: 'Очередь ходов' });
  const list = queue.getByRole('list');
  const current = queue.getByRole('img', { name: 'Сейчас ходит Марина' });
  const latest = list.locator('[data-sequence="100"]');

  await expect(latest).toBeInViewport();
  await expect(current).toBeInViewport();
  const initialBounds = await current.boundingBox();

  await list.evaluate((element) => {
    element.scrollLeft = 0;
  });

  await expect(list.locator('[data-sequence="1"]')).toBeInViewport();
  await expect(latest).toHaveCount(0);
  expect(await list.getByRole('listitem').count()).toBeLessThan(20);
  expect(await current.boundingBox()).toEqual(initialBounds);

  await list.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect(latest).toBeInViewport();
  expect(await list.getByRole('listitem').count()).toBeLessThan(20);
});

test('returns to the newest history item when the turn changes', async ({
  page,
}) => {
  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/DuelQueueTurnAdvance'
  );

  const queue = page.getByRole('complementary', { name: 'Очередь ходов' });
  const list = queue.getByRole('list');

  await expect(list.locator('[data-sequence="20"]')).toBeInViewport();
  await list.evaluate((element) => {
    element.scrollLeft = 0;
  });
  await expect(list.locator('[data-sequence="1"]')).toBeInViewport();

  await page.getByRole('button', { name: 'Передать ход' }).click();

  await expect(list.locator('[data-sequence="21"]')).toBeInViewport();
  await expect(
    queue.getByRole('img', { name: 'Сейчас ходит Алексей' })
  ).toBeInViewport();
});

for (const story of ['DuelQueueShortTurnAdvance', 'DuelQueueRollingHistory']) {
  test(`${story} animates consecutive turns as history advances to the left`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(`/?story=pages/active-game/ui/ActiveGameTable/${story}`);

    const list = page
      .getByRole('complementary', { name: 'Очередь ходов' })
      .getByRole('list');
    const advance = page.getByRole('button', { name: 'Передать ход' });

    await expect(list.locator('[data-sequence="4"]')).toBeInViewport();

    for (const sequence of [5, 6]) {
      const initialOffset = await list.evaluate((element) => {
        element.dataset.scrollSamples = '';
        element.addEventListener('scroll', recordOffset);
        element.addEventListener(
          'scrollend',
          () => {
            element.removeEventListener('scroll', recordOffset);
          },
          { once: true }
        );

        return element.scrollLeft;

        function recordOffset() {
          element.dataset.scrollSamples += `${element.scrollLeft},`;
        }
      });

      await advance.click();

      await expect
        .poll(() =>
          list.evaluate(
            (element) =>
              element.scrollWidth - element.clientWidth - element.scrollLeft
          )
        )
        .toBe(0);
      await expect(
        list.locator(`[data-sequence="${sequence}"]`)
      ).toBeInViewport({ ratio: 0.95 });
      const { offset, samples } = await list.evaluate((element) => ({
        offset: element.scrollLeft,
        samples: (element.dataset.scrollSamples ?? '')
          .split(',')
          .filter(Boolean)
          .map(Number),
      }));

      expect(offset).toBeGreaterThan(initialOffset + 40);
      expect(
        samples.some(
          (sample) => sample > initialOffset + 2 && sample < offset - 2
        )
      ).toBe(true);
    }
  });
}

test('replaces a pending turn with its confirmed action without moving history', async ({
  page,
}) => {
  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/DuelQueueDelayedHistory'
  );

  const queue = page.getByRole('complementary', { name: 'Очередь ходов' });
  const list = queue.getByRole('list');

  await page.getByRole('button', { name: 'Передать ход' }).click();

  const pending = list.getByRole('button', { name: 'Ход завершён · Марина' });
  await expect(list.getByRole('listitem')).toHaveCount(5);
  await expect(
    queue.getByRole('img', { name: 'Сейчас ходит Алексей' })
  ).toBeInViewport();
  await expect(pending).toBeInViewport({ ratio: 0.95 });
  const before = await pending.boundingBox();

  await page.getByRole('button', { name: 'Загрузить историю' }).click();

  const confirmed = list.locator('[data-sequence="5"]').getByRole('button');
  await expect(confirmed).toHaveAccessibleName('Марина спасовал');
  await expect(pending).toHaveCount(0);
  await expect(list.getByRole('listitem')).toHaveCount(5);
  const after = await confirmed.boundingBox();
  expect(before).not.toBeNull();
  expect(after).not.toBeNull();
  if (before !== null && after !== null) {
    expect(Math.abs(after.x - before.x)).toBeLessThan(5);
  }
});

test('keeps the current player and newest turn in view after resizing to mobile', async ({
  page,
}) => {
  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/DuelQueueTurnAdvance'
  );

  const queue = page.getByRole('complementary', { name: 'Очередь ходов' });

  await expect(queue.locator('[data-sequence="20"]')).toBeInViewport();
  await page.setViewportSize({ height: 640, width: 320 });
  await expect(queue.locator('[data-sequence="20"]')).toBeInViewport({
    ratio: 0.95,
  });
  await page.getByRole('button', { name: 'Передать ход' }).click();
  await expect(
    queue.getByRole('img', { name: 'Сейчас ходит Алексей' })
  ).toBeInViewport();
  await expect(queue.locator('[data-sequence="21"]')).toBeInViewport({
    ratio: 0.95,
  });
});

test('removes queue transitions when reduced motion is requested', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/DuelQueueShortTurnAdvance'
  );

  const queue = page.getByRole('complementary', { name: 'Очередь ходов' });
  await page.getByRole('button', { name: 'Передать ход' }).click();

  await expect(queue.locator('[data-sequence="5"] button')).toHaveCSS(
    'transition-duration',
    '0s'
  );
});

for (const { story, player } of [
  { story: 'DuelQueueLastCoin', player: 'Марина' },
  { story: 'DuelQueueRoundBoundary', player: 'Алексей' },
  { story: 'DuelQueueConsecutiveTurns', player: 'Марина' },
]) {
  test(`${story} pins the current player without adding future turns to history`, async ({
    page,
  }) => {
    await page.goto(`/?story=pages/active-game/ui/ActiveGameTable/${story}`);

    const queue = page.getByRole('complementary', { name: 'Очередь ходов' });

    await expect(
      queue.getByRole('img', { name: `Сейчас ходит ${player}` })
    ).toBeVisible();
    await expect(queue.getByRole('listitem')).toHaveCount(0);
    await expect(
      queue.getByRole('button', { name: /Следующий ход/ })
    ).toHaveCount(0);
  });
}

test('renders all duel cells and keeps the white edge at the white player', async ({
  page,
}) => {
  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/DuelWhitePlayer'
  );

  await expect(page.getByRole('gridcell')).toHaveCount(37);
  await expect(
    page.locator('[role="gridcell"][data-kind="ground"]')
  ).toHaveCount(27);
  await expect(
    page.locator('[role="gridcell"][data-kind="controlPoint"]')
  ).toHaveCount(10);
  const whiteEdge = await page
    .getByRole('gridcell', { name: 'Клетка A1' })
    .boundingBox();
  const blackEdge = await page
    .getByRole('gridcell', { name: 'Клетка G7' })
    .boundingBox();

  expect(whiteEdge).not.toBeNull();
  expect(blackEdge).not.toBeNull();
  if (whiteEdge !== null && blackEdge !== null) {
    expect(whiteEdge.y).toBeGreaterThan(blackEdge.y);
  }
});

test('rotates canonical cells for the black player without changing cell ids', async ({
  page,
}) => {
  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/DuelWhitePlayer'
  );

  const whiteA1 = await page
    .getByRole('gridcell', { name: 'Клетка A1' })
    .boundingBox();
  const whiteD4 = await page
    .getByRole('gridcell', { name: 'Клетка D4' })
    .boundingBox();
  const whiteG7 = await page
    .getByRole('gridcell', { name: 'Клетка G7' })
    .boundingBox();

  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/DuelBlackPlayer'
  );

  const blackA1 = await page
    .getByRole('gridcell', { name: 'Клетка A1' })
    .boundingBox();
  const blackD4 = await page
    .getByRole('gridcell', { name: 'Клетка D4' })
    .boundingBox();
  const blackG7 = await page
    .getByRole('gridcell', { name: 'Клетка G7' })
    .boundingBox();

  expect(whiteA1).not.toBeNull();
  expect(whiteD4).not.toBeNull();
  expect(whiteG7).not.toBeNull();
  expect(blackA1).not.toBeNull();
  expect(blackD4).not.toBeNull();
  expect(blackG7).not.toBeNull();
  if (
    whiteA1 !== null &&
    whiteD4 !== null &&
    whiteG7 !== null &&
    blackA1 !== null &&
    blackD4 !== null &&
    blackG7 !== null
  ) {
    expect(blackA1.x).toBeCloseTo(whiteG7.x, 2);
    expect(blackA1.y).toBeCloseTo(whiteG7.y, 2);
    expect(blackD4.x).toBeCloseTo(whiteD4.x, 2);
    expect(blackD4.y).toBeCloseTo(whiteD4.y, 2);
    expect(blackG7.x).toBeCloseTo(whiteA1.x, 2);
    expect(blackG7.y).toBeCloseTo(whiteA1.y, 2);
    expect(blackG7.y).toBeGreaterThan(blackA1.y);
  }
});

for (const story of ['DuelWhitePlayer', 'TeamWhitePlayer']) {
  test(`${story} keeps supplies beside the board on a narrow desktop`, async ({
    page,
  }) => {
    await page.goto(`/?story=pages/active-game/ui/ActiveGameTable/${story}`);
    const table = page.getByRole('region', { name: 'Игровое поле' });
    const supply = table.locator(
      '[data-current="true"] [data-resource="supply"]'
    );
    const coin = table.locator('[data-hand="player-one"] button').first();

    await expect(supply).toBeVisible();
    for (const viewport of [
      { width: 761, height: 1024 },
      { width: 902, height: 981 },
      { width: 960, height: 768 },
      { width: 961, height: 768 },
      { width: 1024, height: 768 },
    ]) {
      await page.setViewportSize(viewport);

      const rightEdge = await table
        .getByRole('gridcell')
        .evaluateAll((cells) =>
          Math.max(...cells.map((cell) => cell.getBoundingClientRect().right))
        );
      const supplyBounds = await supply.boundingBox();

      expect(supplyBounds?.x).toBeGreaterThan(rightEdge);
      await expect(supply).toBeInViewport({ ratio: 1 });
      await expect(coin).toBeInViewport({ ratio: 1 });
    }
  });
}

test('the hand scales between mobile and full desktop sizes', async ({
  page,
}) => {
  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/DuelWhitePlayer'
  );
  const coin = page.locator('[data-hand="player-one"] button').first();
  let previousWidth = 0;

  for (const width of [760, 761, 902, 960, 1440]) {
    await page.setViewportSize({ width, height: 981 });
    const size = await coin.evaluate(
      (element) => element.getBoundingClientRect().width
    );

    expect(size).toBeGreaterThan(previousWidth);
    previousWidth = size;
  }
});

test('renders all team battlefield cells and their zones', async ({ page }) => {
  await page.setViewportSize({ height: 1200, width: 390 });
  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/TeamWhitePlayer'
  );

  await expect(page.getByRole('gridcell')).toHaveCount(47);
  await expect(
    page.locator('[role="gridcell"][data-kind="ground"]')
  ).toHaveCount(33);
  await expect(
    page.locator('[role="gridcell"][data-kind="controlPoint"]')
  ).toHaveCount(14);
  await expect(page.locator('[role="gridcell"][data-zone="team"]')).toHaveCount(
    8
  );
  await expect(
    page.locator('[role="gridcell"][data-kind="ground"][data-zone="team"]')
  ).toHaveCount(6);
});

for (const width of [1440, 390, 320]) {
  test(`team table at ${width}px shows all players with only the viewer's hand exposed`, async ({
    page,
  }) => {
    await page.setViewportSize({ height: 900, width });
    await page.goto(
      '/?story=pages/active-game/ui/ActiveGameTable/TeamWhitePlayer'
    );

    const table = page.getByRole('region', { name: 'Игровое поле' });

    await expect(table.getByRole('article')).toHaveCount(4);
    for (const name of ['Марина', 'Алексей', 'Ирина', 'Дмитрий']) {
      await expect(
        table.getByRole('link', { name: `Открыть профиль игрока ${name}` })
      ).toBeVisible();
    }
    await expect(
      table.getByRole('button', { name: /Показать другого игрока/ })
    ).toHaveCount(0);
    await expect(table.getByRole('img', { name: 'Мешок жетонов' })).toHaveCount(
      1
    );
    await expect(
      table.getByRole('img', { name: 'Владелец инициативы' })
    ).toHaveCount(1);
    const coins = table.getByRole('button', {
      name: /^(Жетон |Королевский жетон )/,
    });

    await expect(coins).toHaveCount(3);
    await expect(table.locator('[data-hand="player-one"] button')).toHaveCount(
      3
    );
    await expect(table.getByRole('region', { name: 'Снабжение' })).toHaveCount(
      4
    );
    await expect(
      table.getByRole('region', { name: /Сброс|Устранены/ })
    ).toHaveCount(0);
  });
}

test('a disconnected opponent has a readable status above their hand on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ height: 640, width: 320 });
  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/TeamDisconnectedOpponent'
  );

  const opponent = page.getByRole('article', { name: /Алексей/ });
  const status = opponent.getByText('Соединение потеряно');

  await expect(status).toBeInViewport({ ratio: 1 });
  const statusBounds = await status.boundingBox();
  const handBounds = await opponent
    .getByRole('group', { name: /Рука/ })
    .boundingBox();

  if (statusBounds === null || handBounds === null) {
    throw new Error(
      'Expected both the disconnected status and the hand to be visible.'
    );
  }
  expect(statusBounds.y + statusBounds.height).toBeLessThanOrEqual(
    handBounds.y
  );
});

test('spectators see only public resources and concealed hands', async ({
  page,
}) => {
  await page.goto('/?story=pages/active-game/ui/ActiveGameTable/DuelSpectator');

  const table = page.getByRole('region', { name: 'Игровое поле' });
  await expect(table.getByRole('group', { name: /Рука/ })).toHaveCount(2);
  await expect(table.getByRole('region', { name: 'Снабжение' })).toHaveCount(2);
  await expect(table.getByRole('img', { name: 'Мешок жетонов' })).toHaveCount(
    0
  );
  await expect(
    table.getByRole('button', { name: /^(Жетон |Королевский жетон )/ })
  ).toHaveCount(0);
});

test('resets the mobile battlefield view when switching to desktop', async ({
  page,
}) => {
  await page.setViewportSize({ height: 1200, width: 390 });
  await page.goto(
    '/?story=pages/active-game/ui/ActiveGameTable/DuelWhitePlayer'
  );

  const canvas = page.getByRole('gridcell').first().locator('..');

  await page.getByRole('button', { name: 'Увеличить поле' }).click();
  await expect(canvas).toHaveAttribute('style', /scale\(1\.25\)/);

  await page.setViewportSize({ height: 1000, width: 1280 });

  await expect(canvas).toHaveAttribute(
    'style',
    'transform: translate(0px, 0px) scale(1);'
  );
});
