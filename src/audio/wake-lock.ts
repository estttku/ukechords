class ScreenWakeLockManager {
  private sentinel: WakeLockSentinel | null = null;

  /**
   * Запрашивает блокировку выключения экрана, если браузер поддерживает Wake Lock API.
   */
  public async request(): Promise<void> {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      return;
    }
    if (this.sentinel && !this.sentinel.released) {
      return;
    }
    try {
      this.sentinel = await navigator.wakeLock.request('screen');
    } catch {
      // Игнорируем отказ при низком заряде батареи или фоновой вкладке
    }
  }

  /**
   * Освобождает активную блокировку экрана.
   */
  public async release(): Promise<void> {
    if (!this.sentinel) {
      return;
    }
    try {
      await this.sentinel.release();
      this.sentinel = null;
    } catch {
      this.sentinel = null;
    }
  }
}

export const screenWakeLock = new ScreenWakeLockManager();
