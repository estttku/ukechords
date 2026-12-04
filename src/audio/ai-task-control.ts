export class AiTaskCancelledError extends Error {
  public constructor() {
    super('AI_TASK_CANCELLED');
  }
}

/**
 * Контроллер отмены ИИ-задачи распознавания.
 */
export class AiTranscriptionController {
  private cancelled = false;

  /**
   * Останавливает текущую задачу распознавания.
   */
  public cancel(): void {
    this.cancelled = true;
  }

  /**
   * Возвращает true, если задача была остановлена пользователем или при уходе со страницы.
   */
  public isCancelled(): boolean {
    return this.cancelled;
  }

  /**
   * Контрольная точка внутри цикла обработки: выбрасывает исключение при остановке.
   */
  public checkpoint(): void {
    if (this.cancelled) {
      throw new AiTaskCancelledError();
    }
  }
}
