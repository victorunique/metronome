export interface WakeSentinel {
  release(): Promise<void>;
  addEventListener(type: 'release', handler: () => void): void;
}
export class WakeManager {
  private sentinel: WakeSentinel | null = null;
  private pending = false;
  private generation = 0;
  constructor(
    private request: () => Promise<WakeSentinel>,
    private report: (message: string) => void,
  ) {}
  async set(enabled: boolean) {
    if (!enabled) {
      ++this.generation;
      this.pending = false;
      const sentinel = this.sentinel;
      this.sentinel = null;
      await sentinel?.release();
      return;
    }
    if (this.sentinel || this.pending) return;
    const generation = ++this.generation;
    this.pending = true;
    try {
      const sentinel = await this.request();
      if (generation !== this.generation) {
        await sentinel.release();
        return;
      }
      this.sentinel = sentinel;
      this.report('');
      sentinel.addEventListener('release', () => {
        if (this.sentinel === sentinel) {
          this.sentinel = null;
          this.report('Screen wake lock ended. Your screen may dim.');
        }
      });
    } catch {
      if (generation === this.generation) this.report("This browser couldn't keep the screen awake.");
    } finally {
      if (generation === this.generation) this.pending = false;
    }
  }
}
