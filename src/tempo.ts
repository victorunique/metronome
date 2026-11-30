export const clampTempo = (bpm: number) => Math.max(20, Math.min(300, bpm));
export class RotaryGesture {
  private angle: number | null = null;
  private value = 120;
  begin(angle: number, value: number) {
    this.angle = angle;
    this.value = value;
  }
  move(angle: number): number {
    if (this.angle === null) return Math.round(this.value);
    const delta = Math.atan2(Math.sin(angle - this.angle), Math.cos(angle - this.angle));
    this.value = clampTempo(this.value + (delta * 60) / Math.PI);
    this.angle = angle;
    return Math.round(this.value);
  }
  reanchor(angle: number) {
    this.angle = angle;
  }
  end() {
    this.angle = null;
  }
}
export class TapTempo {
  private last: number | null = null;
  private intervals: number[] = [];
  reset() {
    this.last = null;
    this.intervals = [];
  }
  tap(now: number): { count: number; bpm: number | null } {
    if (this.last === null || now - this.last > 3000) {
      this.last = now;
      this.intervals = [];
      return { count: 1, bpm: null };
    }
    const interval = now - this.last;
    if (interval < 200) return { count: this.intervals.length + 1, bpm: null };
    this.last = now;
    this.intervals = [...this.intervals, interval].slice(-5);
    const sorted = [...this.intervals].sort((a, b) => a - b);
    const centre = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 ? sorted[centre] : (sorted[centre - 1] + sorted[centre]) / 2;
    return {
      count: this.intervals.length + 1,
      bpm: this.intervals.length >= 3 ? clampTempo(Math.round(60000 / median)) : null,
    };
  }
}
