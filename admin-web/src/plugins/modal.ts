import { onScopeDispose, shallowRef } from "vue";
import { ElLoading, ElMessage } from "element-plus";

export const msgSuccess = (text: string) => ElMessage.success(text);
export const msgWarning = (text: string) => ElMessage.warning(text);
export const msgError = (text: string) => ElMessage.error(text);
export const loading = (text: string) => ElLoading.service({ text });

/** 页面卸载或替换确认框时，取消上一笔尚未确认的操作。 */
export type ConfirmTone = "primary" | "danger";
export interface DeskQuestion {
  title: string;
  message: string;
  action: string;
  tone: ConfirmTone;
  reasonLimit?: number;
}

export function useConfirmation() {
  const question = shallowRef<DeskQuestion>();
  let answer: ((value?: string) => void) | undefined;
  function finish(accepted: boolean, reason = "") {
    answer?.(accepted ? reason : undefined);
    answer = undefined;
    question.value = undefined;
  }
  function ask(next: DeskQuestion) {
    finish(false);
    question.value = next;
    return new Promise<string>((resolve, reject) => {
      answer = value => value === undefined ? reject("cancel") : resolve(value);
    });
  }
  function confirm(message: string, title: string, action = "确认", tone: ConfirmTone = "primary") {
    return ask({ message, title, action, tone });
  }
  function promptReason(message: string, title: string, action: string, reasonLimit: number) {
    return ask({ message, title, action, tone: "danger", reasonLimit });
  }
  onScopeDispose(() => finish(false));
  return { question, confirm, promptReason, finish };
}
