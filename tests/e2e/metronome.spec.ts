import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function instrumentAudio(page: Page) {
  await page.addInitScript(() => {
    (window as any).__audio = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args: Parameters<AudioBufferSourceNode['start']>) {
      const records = (window as any).__audio;
      if (records.length < 1000)
        records.push({
          time: args[0] ?? 0,
          samples: [...(this.buffer?.getChannelData(0) ?? [])],
          sampleRate: this.buffer?.sampleRate,
        });
      return start.apply(this, args);
    };
  });
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const contexts: AudioContext[] = [];
    (window as any).__audioContexts = contexts;
    const resume = AudioContext.prototype.resume;
    AudioContext.prototype.resume = function () {
      if (!contexts.includes(this)) contexts.push(this);
      return resume.call(this);
    };
  });
  await page.goto('/');
});
test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    const diagnostics = await page.evaluate(() => ({
      now: performance.now(),
      visibility: document.visibilityState,
      contexts: ((window as any).__audioContexts ?? []).map((context: AudioContext) => ({
        state: context.state,
        currentTime: context.currentTime,
        timestamp: context.getOutputTimestamp?.(),
        baseLatency: context.baseLatency,
        outputLatency: context.outputLatency,
      })),
      status: document.querySelector('[role="status"]')?.textContent,
    }));
    console.log('Audio diagnostics', JSON.stringify(diagnostics));
    await testInfo.attach('audio-diagnostics', {
      body: JSON.stringify(diagnostics, null, 2),
      contentType: 'application/json',
    });
  }
});
test('GA default experience, playback, all four beat levels and volume', async ({ page }) => {
  await expect(page).toHaveTitle('Metronome — Find your rhythm.');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-GB');
  await expect(page.getByLabel('Tempo in beats per minute')).toHaveValue('120');
  await page.getByRole('button', { name: '3/4', exact: true }).click();
  for (const level of ['Normal', 'Soft', 'Mute', 'Accent'])
    await page
      .getByRole('button', { name: `Beat 2: ${level}. Activate to change level.`, exact: true })
      .click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
  await expect(page.getByTestId('visual-stage')).toHaveAttribute('data-playing', 'true');
  await page.getByRole('button', { name: 'Mute sound', exact: true }).click();
  await expect(page.getByText('Sound is muted.')).toBeVisible();
  await page.getByRole('button', { name: 'Unmute sound', exact: true }).click();
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});
test('tempo validation, boundaries and explicit quaver time unit', async ({ page }) => {
  const tempo = page.getByLabel('Tempo in beats per minute');
  await tempo.fill('301');
  await tempo.press('Enter');
  await expect(page.getByText('Enter a whole number from 20 to 300.')).toBeVisible();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toHaveCount(0);
  await tempo.press('Escape');
  await expect(tempo).toHaveValue('120');
  await tempo.fill('20');
  await tempo.press('Enter');
  await expect(page.getByRole('button', { name: 'Decrease tempo' })).toBeDisabled();
  await tempo.fill('300');
  await tempo.press('Enter');
  await expect(page.getByRole('button', { name: 'Increase tempo' })).toBeDisabled();
  await page.getByRole('button', { name: '6/8', exact: true }).click();
  await expect(page.getByText('BPM counts quaver beats in this time signature.')).toBeVisible();
});
test('all subdivisions and sound choices remain available and persist', async ({ page }) => {
  for (const name of [
    'Two per beat',
    'Triplets',
    'Four per beat',
    'Dotted long–short',
    'Dotted short–long',
    'None',
  ]) {
    const button = page.getByRole('button', { name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
  }
  for (const sound of ['woodblock', 'cowbell', 'hihat', 'click']) {
    await page.getByLabel('Sound', { exact: true }).selectOption(sound);
    await page.getByRole('button', { name: 'Preview sound' }).click();
  }
  await page.getByRole('button', { name: 'Triplets', exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('metronome.settings.v1') || 'null')?.metronome?.subdivision,
      ),
    )
    .toBe('triplets');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Triplets', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
});
test('two-track polyrhythm, presets, custom ratio and independent mute', async ({ page }) => {
  await page.getByRole('button', { name: /Polyrhythm/ }).click();
  await expect(page.getByText('Track A plays 3 pulses while Track B plays 2.')).toBeVisible();
  await page.getByRole('button', { name: '5:4', exact: true }).click();
  const a = page.getByLabel('Track A pulses');
  await a.fill('6');
  await a.press('Enter');
  await expect(page.getByText('Track A plays 6 pulses while Track B plays 4.')).toBeVisible();
  await page.getByLabel('Track A sound').selectOption('cowbell');
  await page.getByLabel('Track B sound').selectOption('hihat');
  await page.getByRole('button', { name: /Track B, pulse 1: Accent/ }).click();
  await page.getByRole('button', { name: 'Mute Track A', exact: true }).click();
  await page.getByRole('button', { name: 'Mute Track B', exact: true }).click();
  await expect(page.getByText('Both tracks are muted.')).toBeVisible();
  await page.getByRole('button', { name: 'Unmute Track B', exact: true }).click();
  await expect(page.getByText('Both tracks are muted.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Metronome', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
});
test('real Web Audio schedules triplets and renders non-silent bounded samples', async ({ page }) => {
  await instrumentAudio(page);
  await page.reload();
  await page.getByRole('button', { name: 'Triplets', exact: true }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__audio.length)).toBeGreaterThanOrEqual(6);
  const result = await page.evaluate(async () => {
    const records = (window as any).__audio.slice(0, 6) as {
      time: number;
      samples: number[];
      sampleRate: number;
    }[];
    const context = new OfflineAudioContext(1, 48000, 48000);
    for (const record of records) {
      const buffer = context.createBuffer(1, record.samples.length, record.sampleRate);
      buffer.copyToChannel(new Float32Array(record.samples), 0);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.start(record.time - records[0].time);
    }
    const rendered = (await context.startRendering()).getChannelData(0);
    return {
      times: records.map((r) => r.time - records[0].time),
      peak: Math.max(...rendered),
      rms: Math.sqrt(rendered.reduce((s, v) => s + v * v, 0) / rendered.length),
    };
  });
  result.times.forEach((time, index) => expect(time).toBeCloseTo(index / 6, 5));
  expect(result.peak).toBeGreaterThan(0.1);
  expect(result.peak).toBeLessThanOrEqual(1);
  expect(result.rms).toBeGreaterThan(0.01);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});
test('real Web Audio aligns both 3:2 tracks at the shared origin', async ({ page }) => {
  await instrumentAudio(page);
  await page.reload();
  await page.getByRole('button', { name: /Polyrhythm/ }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__audio.length)).toBeGreaterThanOrEqual(7);
  const times = await page.evaluate(() => {
    const r = (window as any).__audio;
    return r.slice(0, 7).map((e: any) => e.time - r[0].time);
  });
  [0, 0, 0.5, 0.75, 1, 1.5, 1.5].forEach((t, i) => expect(times[i]).toBeCloseTo(t, 5));
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});
test('long-bar pending edits can restart immediately and stop has no residual session', async ({ page }) => {
  const tempo = page.getByLabel('Tempo in beats per minute');
  await tempo.fill('20');
  await tempo.press('Enter');
  const beats = page.getByLabel('Beats per bar');
  await beats.fill('16');
  await beats.press('Enter');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByTestId('visual-stage')).toHaveAttribute('data-playing', 'true');
  await page.getByRole('button', { name: 'Triplets', exact: true }).click();
  await expect(page.getByText('Applies next bar')).toBeVisible();
  await page.getByRole('button', { name: 'Restart now' }).click();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByTestId('visual-stage')).toHaveAttribute('data-playing', 'false');
});
test('appearance, reduced motion, help, modal keyboard focus and reset', async ({ page }) => {
  await page.getByRole('button', { name: /Pendulum/ }).click();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByLabel('Theme', { exact: true }).selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByLabel('Reduced motion', { exact: true }).selectOption('on');
  await page.keyboard.press('Escape');
  await expect(page.getByText('Motion is reduced. Beat indicators remain visible.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeFocused();
  await page.getByRole('button', { name: /Help/ }).click();
  await page.getByText('How does 3:2 work?').click();
  await expect(page.getByText(/Track A plays three evenly/)).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Reset settings', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Reset settings', exact: true }).click();
  await page.getByRole('button', { name: 'Reset settings', exact: true }).click();
  await expect(page.getByText('Default settings restored.')).toBeVisible();
});
test('keyboard input, shortcuts and disabling single-letter shortcuts', async ({ page }) => {
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press('ArrowUp');
  await expect(page.getByLabel('Tempo in beats per minute')).toHaveValue('121');
  await page.keyboard.press('Shift+ArrowDown');
  await expect(page.getByLabel('Tempo in beats per minute')).toHaveValue('116');
  await page.keyboard.press('m');
  await expect(page.getByText('Sound is muted.')).toBeVisible();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('switch', { name: 'Keyboard shortcuts' }).uncheck();
  await page.keyboard.press('Escape');
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press('m');
  await expect(page.getByText('Sound is muted.')).toBeVisible();
});
test('responsive layouts and WCAG automated accessibility checks', async ({ page }, testInfo) => {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(result.violations).toEqual([]);
  await testInfo.attach('interface', {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });
  await page.setViewportSize({ width: 320, height: 740 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: /Polyrhythm/ }).click();
  await page.getByLabel('Track A pulses').fill('12');
  await page.getByLabel('Track A pulses').press('Enter');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test('loaded app works without network and recovers corrupted settings', async ({ page, context }) => {
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Triplets', exact: true }).click();
  await page.getByRole('button', { name: /Polyrhythm/ }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await context.setOffline(false);
  await page.addInitScript(() => localStorage.setItem('metronome.settings.v1', 'broken'));
  await page.reload();
  await expect(page.getByText(/Saved settings couldn't be restored/)).toBeVisible();
});
test('page lifecycle interruption requires an explicit restart', async ({ page }) => {
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await expect(page.getByText('Playback stopped while this page was hidden.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
});
