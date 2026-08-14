import type { RuntimeMessage, RuntimeResponse } from '../shared/messages';

export async function sendRuntime<T>(message: RuntimeMessage): Promise<RuntimeResponse<T>> {
  try {
    return (await chrome.runtime.sendMessage(message)) as RuntimeResponse<T>;
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Runtime message failed' };
  }
}
