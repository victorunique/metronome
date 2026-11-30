export interface WakeSentinel {
  release(): Promise<void>;
  addEventListener(type: 'release', handler: () => void): void;
}
export class WakeManager {
  private sentinel: WakeSentinel | null = null;
  private generation = 0;
  constructor(
    private request: () => Promise<WakeSentinel>,
    private report: (message: string) => void,
  ) {}
  async set(enabled: boolean) {
    const generation = ++this.generation;
    if (!enabled) {
      const sentinel = this.sentinel;
      this.sentinel = null;
      await sentinel?.release();
      return;
    }
    if (this.sentinel) return;
    try {
      const sentinel = await this.request();
      if (generation !== this.generation) {
        await sentinel.release();
        return;
      }
      this.sentinel = sentinel;
      sentinel.addEventListener('release', () => {
        if (this.sentinel === sentinel) {
          this.sentinel = null;
          this.report('Screen wake lock ended. Your screen may dim.');
        }
      });
    } catch {
      if (generation === this.generation) this.report("This browser couldn't keep the screen awake.");
    }
  }
}
