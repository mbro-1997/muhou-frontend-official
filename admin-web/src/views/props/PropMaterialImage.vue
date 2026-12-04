<script setup lang="ts">
import ImagePreview from "../../components/ImagePreview.vue";
import { ref, watch } from "vue";
import type { ImageLocator, ImageView } from "../../api/prop-types";
import { viewPropMaterial } from "../../api/props";
import { requestErrorText } from "../../api/http";
import { useSessionView } from "../../session/view";

const props = defineProps<{ locator: ImageLocator; alt: string; preview?: boolean }>();
const image = ref<ImageView | null>(null);
const error = ref("");
const session = useSessionView(() => { image.value = null; });
let sequence = 0;
let renewed = false;

async function load() {
  const owner = session.capture();
  const request = ++sequence;
  image.value = null;
  error.value = "";
  try {
    const result = await viewPropMaterial(props.locator);
    if (session.current(owner) && request === sequence) image.value = result;
  } catch (e) {
    if (session.current(owner) && request === sequence) error.value = requestErrorText(e, "图片读取失败");
  }
}
function imageFailed() {
  if (!renewed && image.value) {
    renewed = true;
    void load();
  } else error.value = "图片加载失败";
}
watch(() => props.locator, () => { renewed = false; void load(); }, { immediate: true });
</script>
<template>
  <ImagePreview v-if="image && !error" :class="{ 'asset-thumbnail': !preview }" :preview="!!preview" :urls="[image.url]" :alt="alt" @error="imageFailed" />
  <span v-else role="status">{{ error || "正在取图…" }}</span>
</template>
