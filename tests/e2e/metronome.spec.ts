import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { instrumentAudio, renderActualGraph, renderLegacyClick } from './audio';
import { SOUNDS, defaults } from '../../src/model';
import { soundNames, subdivisions } from '../../src/copy';
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });
async function panel(page: Page, kind: 'time' | 'subdivision' | 'sound' | 'poly') {
  await button(
    page,
    {
      time: 'Edit time signature',
      subdivision: 'Choose subdivision',
      sound: 'Open sound controls',
      poly: 'Edit polyrhythm',
    }[kind],
  ).click();
  return (await page.getByRole('dialog').count())
    ? page.getByRole('dialog')
    : page.getByRole('complementary');
}
async function close(page: Page) {
  if (await page.getByRole('dialog').count())
    await page.getByRole('dialog').getByRole('button', { name: 'Done', exact: true }).click();
}
async function pattern(page: Page, name: string) {
  const p = await panel(page, 'subdivision');
  await p.getByRole('button', { name, exact: true }).click();
  await close(page);
}
test.beforeEach(async ({ page }) => {
  await instrumentAudio(page);
  await page.goto('/');
});
test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus) {
    const details = await page.evaluate(() => ({
      now: performance.now(),
      visibility: document.visibilityState,
      contexts: ((window as any).__contexts ?? []).map((c: AudioContext) => ({
        state: c.state,
        time: c.currentTime,
        timestamp: c.getOutputTimestamp?.(),
      })),
      ticks: (window as any).__ticks,
      status: document.querySelector('.status-pill')?.textContent,
      messages: document.querySelector('.messages')?.textContent,
    }));
    console.log('Audio diagnostics', JSON.stringify(details));
    await info.attach('audio-diagnostics', {
      body: JSON.stringify(details),
      contentType: 'application/json',
    });
  }
});
test('GA mobile-first playback, four beat levels and master mute', async ({ page }) => {
  await expect(page).toHaveTitle('Metronome — Find your rhythm.');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-GB');
  await expect(page.getByLabel('Tempo in beats per minute')).toHaveValue('120');
  const p = await panel(page, 'time');
  await p.getByRole('button', { name: '3/4', exact: true }).click();
  await close(page);
  for (const level of ['Normal', 'Soft', 'Mute', 'Accent'])
    await button(page, `Beat 2: ${level}. Activate to change level.`).click();
  await button(page, 'Start').click();
  await expect(page.getByTestId('visual-stage')).toHaveAttribute('data-playing', 'true');
  const sound = await panel(page, 'sound');
  await sound.getByRole('button', { name: 'Mute sound', exact: true }).click();
  await close(page);
  await expect(page.getByText('Sound is muted.')).toBeVisible();
  await panel(page, 'sound');
  await button(page, 'Unmute sound').click();
  await close(page);
  await button(page, 'Stop').click();
});
test('tempo validation, keyboard alternatives and quaver beat unit', async ({ page }) => {
  const tempo = page.getByLabel('Tempo in beats per minute');
  await tempo.fill('301');
  await tempo.press('Enter');
  await expect(page.getByText('Enter a whole number from 20 to 300.')).toBeVisible();
  await button(page, 'Start').click();
  await expect(button(page, 'Stop')).toHaveCount(0);
  await tempo.focus();
  await tempo.press('Escape');
  await expect(tempo).toHaveValue('120');
  const dial = page.getByRole('slider', { name: 'Tempo', exact: true });
  await dial.focus();
  await dial.press('Home');
  await expect(button(page, 'Decrease tempo')).toBeDisabled();
  await dial.press('End');
  await expect(button(page, 'Increase tempo')).toBeDisabled();
  await dial.press('PageDown');
  await expect(tempo).toHaveValue('290');
  const p = await panel(page, 'time');
  await p.getByRole('button', { name: '6/8', exact: true }).click();
  await expect(p.getByText('BPM counts quaver beats in this time signature.')).toBeVisible();
});
test('all ten rhythm patterns and ten sounds select, preview and persist', async ({ page }) => {
  let p = await panel(page, 'subdivision');
  for (const d of Object.values(subdivisions)) {
    const b = p.getByRole('button', { name: d.name, exact: true });
    await b.click();
    await expect(b).toHaveAttribute('aria-pressed', 'true');
  }
  await close(page);
  p = await panel(page, 'sound');
  for (const id of SOUNDS) {
    await p.getByRole('button', { name: soundNames[id], exact: true }).click();
    await p.getByRole('button', { name: 'Preview sound', exact: true }).click();
  }
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('metronome.settings.v3') ?? 'null')?.metronome?.sound,
      ),
    )
    .toBe('beep');
  await close(page);
  await pattern(page, 'Triplets · rest 2');
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('metronome.settings.v3') ?? 'null')?.metronome?.subdivision,
      ),
    )
    .toBe('triplets-rest-2');
  await page.reload();
  await expect(button(page, 'Start')).toBeVisible();
  p = await panel(page, 'sound');
  await expect(p.getByRole('button', { name: 'Beep', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await close(page);
  p = await panel(page, 'subdivision');
  await expect(p.getByRole('button', { name: 'Triplets · rest 2', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
test('two-track ratios, independent voices, volumes and mute', async ({ page }) => {
  await button(page, 'Polyrhythm').click();
  let p = await panel(page, 'poly');
  await p.getByRole('button', { name: '5:4', exact: true }).click();
  await p.getByLabel('Track A pulses').fill('6');
  await p.getByLabel('Track A pulses').press('Enter');
  await expect(p.getByText('Track A plays 6 pulses while Track B plays 4.')).toBeVisible();
  await close(page);
  await button(page, 'Track B, pulse 1: Accent. Activate to change level.').click();
  p = await panel(page, 'sound');
  await p.getByRole('button', { name: 'Rimshot', exact: true }).click();
  await p.getByLabel('Track A volume').fill('90');
  await p.getByRole('button', { name: 'Track B', exact: true }).click();
  await p.getByRole('button', { name: 'Shaker', exact: true }).click();
  await close(page);
  await button(page, 'Mute Track A').click();
  await button(page, 'Mute Track B').click();
  await expect(page.getByText('Both tracks are muted.')).toBeVisible();
  await button(page, 'Unmute Track B').click();
  await expect(page.getByText('Both tracks are muted.')).toHaveCount(0);
  await button(page, 'Start').click();
  await expect(page.getByTestId('visual-stage')).toHaveAttribute('data-playing', 'true');
  await button(page, 'Metronome').click();
  await expect(button(page, 'Start')).toBeVisible();
});
test('real Web Audio triplets render through the complete calibrated protected graph', async ({
  page,
}, info) => {
  await pattern(page, 'Triplets');
  await button(page, 'Start').click();
  await expect.poll(() => page.evaluate(() => (window as any).__audio.length)).toBeGreaterThanOrEqual(6);
  const result = await renderActualGraph(page, 6);
  expect(result.playbackRates).toEqual([1.5, 1, 1, 1, 1, 1]);
  result.times.slice(0, 6).forEach((t, i) => expect(t).toBeCloseTo(i / 6, 5));
  expect(result.hasProtection).toBe(true);
  expect(result.peak).toBeGreaterThan(0.3);
  expect(result.peak).toBeLessThanOrEqual(0.951);
  expect(result.rms).toBeGreaterThan(0.01);
  const previous = await renderActualGraph(page, 6, 'v1.1');
  // A subdivision stays in the linear range in both versions.
  const subdivisionGain = Math.sqrt(result.hitEnergy[1] / previous.hitEnergy[1]);
  expect(subdivisionGain).toBeCloseTo(2, 3);
  expect(result.rms).toBeGreaterThan(previous.rms);
  const legacyRms = await renderLegacyClick(page, 6);
  await info.attach('output-measurement', {
    body: JSON.stringify({
      ...result,
      previousRms: previous.rms,
      subdivisionGain,
      legacyRms,
      improvementDb: 20 * Math.log10(result.rms / legacyRms),
    }),
    contentType: 'application/json',
  });
  expect(20 * Math.log10(result.rms / legacyRms)).toBeGreaterThanOrEqual(6);
  await button(page, 'Stop').click();
});
test('real Web Audio preserves 3:2 origin through the new output graph', async ({ page }) => {
  await button(page, 'Polyrhythm').click();
  await button(page, 'Start').click();
  await expect.poll(() => page.evaluate(() => (window as any).__audio.length)).toBeGreaterThanOrEqual(7);
  const result = await renderActualGraph(page);
  expect(result.playbackRates.slice(0, 7)).toEqual([1.5, 1.5, 1, 1, 1, 1.5, 1.5]);
  [0, 0, 0.5, 0.75, 1, 1.5, 1.5].forEach((t, i) => expect(result.times[i]).toBeCloseTo(t, 5));
  expect(result.peak).toBeLessThanOrEqual(0.951);
  await button(page, 'Stop').click();
});
test('long-bar pending edits restart immediately and stop clears playback', async ({ page }) => {
  const tempo = page.getByLabel('Tempo in beats per minute');
  await tempo.fill('20');
  await tempo.press('Enter');
  const p = await panel(page, 'time');
  await p.getByLabel('Beats per bar').fill('16');
  await p.getByLabel('Beats per bar').press('Enter');
  await close(page);
  await button(page, 'Start').click();
  await expect(page.getByTestId('visual-stage')).toHaveAttribute('data-playing', 'true');
  await pattern(page, 'Offbeat');
  await expect(page.getByText('Applies next bar', { exact: true })).toBeVisible();
  await button(page, 'Restart now').click();
  await expect(button(page, 'Stop')).toBeVisible();
  await button(page, 'Stop').click();
  await expect(page.getByTestId('visual-stage')).toHaveAttribute('data-playing', 'false');
});
test('appearance, reduced motion, accessible panel focus, help and reset', async ({ page }) => {
  await button(page, 'Settings').click();
  let p = page.getByRole('dialog');
  await p.getByRole('button', { name: 'Pendulum', exact: true }).click();
  await p.getByLabel('Theme', { exact: true }).selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await p.getByLabel('Reduced motion').selectOption('on');
  await page.keyboard.press('Escape');
  await expect(button(page, 'Settings')).toBeFocused();
  await expect(page.getByText('Motion is reduced. Beat indicators remain visible.')).toBeVisible();
  await button(page, 'Settings').click();
  await p.getByRole('button', { name: 'Help & shortcuts' }).click();
  await p.getByText('How does 3:2 work?').click();
  await expect(p.getByText(/Track A plays three evenly/)).toBeVisible();
  await page.keyboard.press('Escape');
  await button(page, 'Settings').click();
  await p.getByRole('button', { name: 'Reset settings', exact: true }).click();
  await p.getByRole('button', { name: 'Cancel', exact: true }).click();
  await p.getByRole('button', { name: 'Reset settings', exact: true }).click();
  await p.getByRole('button', { name: 'Reset settings', exact: true }).click();
  await expect(page.getByText('Default settings restored.')).toBeVisible();
});
test('global keyboard shortcuts respect focus and the disabled setting', async ({ page }) => {
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press('ArrowUp');
  await expect(page.getByLabel('Tempo in beats per minute')).toHaveValue('121');
  await page.keyboard.press('Shift+ArrowDown');
  await expect(page.getByLabel('Tempo in beats per minute')).toHaveValue('116');
  await page.keyboard.press('m');
  await expect(page.getByText('Sound is muted.')).toBeVisible();
  await button(page, 'Settings').click();
  await page.getByRole('dialog').getByRole('switch', { name: 'Keyboard shortcuts' }).uncheck();
  await page.keyboard.press('Escape');
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press('m');
  await expect(page.getByText('Sound is muted.')).toBeVisible();
});
test('responsive layouts, sound panel accessibility and narrow-screen controls', async ({ page }, info) => {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const scan = () =>
    new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect((await scan()).violations).toEqual([]);
  await info.attach('interface', {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });
  await panel(page, 'sound');
  expect((await scan()).violations).toEqual([]);
  await close(page);
  await page.setViewportSize({ width: 320, height: 568 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await button(page, 'Polyrhythm').click();
  const p = await panel(page, 'poly');
  await p.getByLabel('Track A pulses').fill('12');
  await p.getByLabel('Track A pulses').press('Enter');
  await close(page);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(button(page, 'Start')).toBeInViewport();
});
test('loaded application stays usable offline and recovers corrupted storage', async ({ page, context }) => {
  await context.setOffline(true);
  await button(page, 'Polyrhythm').click();
  await button(page, 'Start').click();
  await expect(button(page, 'Stop')).toBeVisible();
  await button(page, 'Stop').click();
  await context.setOffline(false);
  await page.addInitScript(() => localStorage.setItem('metronome.settings.v3', 'broken'));
  await page.reload();
  await expect(page.getByText(/Saved settings couldn't be restored/)).toBeVisible();
});
test('page lifecycle interruption requires an explicit restart', async ({ page }) => {
  await button(page, 'Start').click();
  await expect(button(page, 'Stop')).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await expect(page.getByText('Playback stopped while this page was hidden.')).toBeVisible();
  await expect(button(page, 'Start')).toBeVisible();
});
test('relative rotary gesture turns one circle, reverses, and never triggers Start', async ({
  page,
  context,
  browserName,
  isMobile,
}) => {
  const dial = page.getByRole('slider', { name: 'Tempo', exact: true });
  await dial.scrollIntoViewIfNeeded();
  const box = (await dial.boundingBox())!,
    cx = box.x + box.width / 2,
    cy = box.y + box.height / 2,
    r = box.width * 0.43;
  const touch = browserName === 'chromium' && isMobile ? await context.newCDPSession(page) : null;
  const move = async (x: number, y: number) => {
    if (touch) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    else await page.mouse.move(x, y);
  };
  const down = async () => {
    if (touch)
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: cx + r, y: cy }],
      });
    else {
      await page.mouse.move(cx + r, cy);
      await page.mouse.down();
    }
  };
  const up = async () => {
    if (touch) await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await page.mouse.up();
  };
  await down();
  for (let i = 1; i <= 48; i++)
    await move(cx + r * Math.cos((i * Math.PI) / 24), cy + r * Math.sin((i * Math.PI) / 24));
  await up();
  await expect(page.getByLabel('Tempo in beats per minute')).toHaveValue('240');
  await down();
  for (let i = 1; i <= 12; i++)
    await move(cx + r * Math.cos((-i * Math.PI) / 24), cy + r * Math.sin((-i * Math.PI) / 24));
  await up();
  await touch?.detach();
  await expect(page.getByLabel('Tempo in beats per minute')).toHaveValue('210');
  await expect(button(page, 'Start')).toBeVisible();
  await button(page, 'Increase tempo').click();
  await expect(page.getByLabel('Tempo in beats per minute')).toHaveValue('211');
});
test('tap tempo changes speed without autoplay and resets on manual adjustment', async ({ page }) => {
  // Deterministic event timestamps exercise the actual pointer handlers, without a wall-clock race.
  await page.evaluate(() => {
    (window as any).__tapNow = 10000;
    performance.now = () => (window as any).__tapNow;
  });
  for (let i = 0; i < 4; i++) {
    await page.evaluate((i) => ((window as any).__tapNow = 10000 + i * 600), i);
    await button(page, 'Tap tempo').click();
  }
  await expect(page.getByLabel('Tempo in beats per minute')).toHaveValue('100');
  await expect(button(page, 'Start')).toBeVisible();
  await button(page, 'Increase tempo').click();
  await expect(page.getByText('Tap four times')).toBeVisible();
});
test('offbeat and resting triplets omit silent slots without promoting accents', async ({ page }) => {
  await pattern(page, 'Triplets · rest 1');
  await button(page, 'Start').click();
  await expect.poll(() => page.evaluate(() => (window as any).__audio.length)).toBeGreaterThanOrEqual(4);
  const times = await page.evaluate(() => {
    const r = (window as any).__audio;
    return r.slice(0, 4).map((v: any) => v.time - r[0].time);
  });
  [0, 1 / 6, 1 / 2, 2 / 3].forEach((t, i) => expect(times[i]).toBeCloseTo(t, 5));
  const gains = await page.evaluate(() => {
    const w = window as any;
    return w.__audio.slice(0, 2).map((r: any) => w.__edges.find((e: any) => e[0] === r.node)[1].gain.value);
  });
  expect(gains).toEqual([expect.closeTo(0.45, 5), expect.closeTo(0.45, 5)]);
  await button(page, 'Stop').click();
});
test('v1 preferences migrate without losing volume, voices or rollback data', async ({ page }) => {
  const old = { ...defaults(), schemaVersion: 1, tempoBpm: 155, masterVolume: 0.83 };
  old.metronome.sound = 'cowbell';
  await page.addInitScript((old) => {
    localStorage.removeItem('metronome.settings.v3');
    localStorage.setItem('metronome.settings.v1', JSON.stringify(old));
  }, old);
  await page.reload();
  await expect(page.getByLabel('Tempo in beats per minute')).toHaveValue('155');
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('metronome.settings.v3') ?? 'null')?.schemaVersion),
    )
    .toBe(3);
  const p = await panel(page, 'sound');
  await expect(p.getByLabel('Master volume')).toHaveValue('83');
  await expect(p.getByRole('button', { name: 'Cowbell', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('metronome.settings.v1')!).schemaVersion),
  ).toBe(1);
});

test('phone fit, tablet rotation, short landscape and enlarged text keep controls reachable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollHeight <= innerHeight))
    .toBe(true);
  for (const size of [
    { width: 820, height: 1180 },
    { width: 1180, height: 820 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    await expect(button(page, 'Start')).toBeInViewport();
    await panel(page, 'sound');
    await expect(button(page, 'Preview sound')).toBeVisible();
    await close(page);
  }
  await page.setViewportSize({ width: 390, height: 740 });
  // Text enlargement rather than device pixel ratio: exercise actual reflow.
  await page.evaluate(() => {
    const targets = [...document.querySelectorAll<HTMLElement>('button, label, p, span, input, select')];
    const sizes = targets.map((el) => parseFloat(getComputedStyle(el).fontSize));
    targets.forEach((el, i) => (el.style.fontSize = `${sizes[i] * 2}px`));
  });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(button(page, 'Start')).toBeInViewport();
  await panel(page, 'sound');
  await button(page, 'Preview sound').scrollIntoViewIfNeeded();
  await expect(button(page, 'Preview sound')).toBeInViewport();
});

test('dense 1:12 mix at maximum volume passes through actual peak protection', async ({ page }, info) => {
  await button(page, 'Polyrhythm').click();
  let p = await panel(page, 'poly');
  await p.getByLabel('Track A pulses').fill('1');
  await p.getByLabel('Track A pulses').press('Enter');
  await p.getByLabel('Track B pulses').fill('12');
  await p.getByLabel('Track B pulses').press('Enter');
  await close(page);
  p = await panel(page, 'sound');
  await p.getByLabel('Master volume').fill('100');
  await p.getByLabel('Track A volume').fill('100');
  await p.getByRole('button', { name: 'Low tom', exact: true }).click();
  await p.getByRole('button', { name: 'Track B', exact: true }).click();
  await p.getByLabel('Track B volume').fill('100');
  await p.getByRole('button', { name: 'Cowbell', exact: true }).click();
  await close(page);
  const tempo = page.getByLabel('Tempo in beats per minute');
  await tempo.fill('300');
  await tempo.press('Enter');
  await button(page, 'Start').click();
  await expect.poll(() => page.evaluate(() => (window as any).__audio.length)).toBeGreaterThanOrEqual(26);
  const result = await renderActualGraph(page, 26);
  expect(result.hasProtection).toBe(true);
  expect(result.peak).toBeGreaterThan(0.5);
  expect(result.peak).toBeLessThanOrEqual(0.951);
  await info.attach('dense-output-measurement', {
    body: JSON.stringify(result),
    contentType: 'application/json',
  });
  await button(page, 'Stop').click();
});

test('upper volume range raises the full-bar Click RMS', async ({ page }, info) => {
  await button(page, 'Start').click();
  await expect.poll(() => page.evaluate(() => (window as any).__audio.length)).toBeGreaterThanOrEqual(4);
  const p = await panel(page, 'sound');
  let lastRms = 0;
  const measurements = [];
  for (const volume of [30, 60, 80, 100]) {
    await p.getByLabel('Master volume').fill(String(volume));
    await expect
      .poll(() =>
        page.evaluate(() => {
          const w = window as any;
          return w.__edges.find(([, to]: AudioNode[]) => to === w.__contexts[0].destination)[0].gain.value;
        }),
      )
      .toBeCloseTo(volume / 100, 4);
    const current = await renderActualGraph(page, 4);
    const previous = await renderActualGraph(page, 4, 'fixed-2x');
    const boostDb = 20 * Math.log10(current.rms / previous.rms);
    measurements.push({ volume, rms: current.rms, previousRms: previous.rms, boostDb, peak: current.peak });
    if (volume <= 60) expect(boostDb).toBeCloseTo(0, 4);
    if (volume === 100) expect(boostDb).toBeGreaterThanOrEqual(3);
    expect(current.rms).toBeGreaterThan(lastRms);
    expect(current.peak).toBeLessThanOrEqual(0.951);
    lastRms = current.rms;
  }
  await info.attach('upper-volume', { body: JSON.stringify(measurements), contentType: 'application/json' });
});
