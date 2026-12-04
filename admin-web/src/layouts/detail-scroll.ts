import { nextTick, watch } from 'vue';
import { useRoute } from 'vue-router';

// ElTable 在 Vue 的更新之后布局。等布局帧完成，再恢复可滚动范围内的位置。
export async function restorePageScroll(area: HTMLElement | null, top: number, current: () => boolean) {
  await nextTick();
  if (!area || !area.isConnected || !current()) return;
  let previousHeight = -1;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    area.removeEventListener("wheel", stop);
    area.removeEventListener("pointerdown", stop);
    area.removeEventListener("keydown", stop);
  };
  function restore() {
    if (!area?.isConnected || !current()) return stop();
    area.scrollTop = top;
    const height = area.scrollHeight;
    if (height === previousHeight) return stop();
    previousHeight = height;
    frame = requestAnimationFrame(restore);
  }
  area.addEventListener("wheel", stop, { passive: true });
  area.addEventListener("pointerdown", stop);
  area.addEventListener("keydown", stop);
  frame = requestAnimationFrame(restore);
}

// 同一路由内的列表和详情共享滚动容器，返回时恢复原列表的位置。
export function useDetailScroll(showing: () => boolean | number) {
  const route = useRoute();
  const positions = new Map<number, number>();
  watch([() => route.path, showing], async ([path, detail], [previous, wasDetail], onCleanup) => {
    const area = document.querySelector<HTMLElement>('.app-main > .page');
    if (!area) return;
    const depth = Number(detail);
    const previousDepth = Number(wasDetail);
    if (path !== previous) positions.clear();
    else if (depth > previousDepth) positions.set(previousDepth, area.scrollTop);
    const position = path === previous && depth < previousDepth ? positions.get(depth) ?? 0 : 0;
    let current = true;
    onCleanup(() => { current = false; });
    await restorePageScroll(area, position, () => current);
  });
}
