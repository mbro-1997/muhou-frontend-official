<script setup lang="ts">
import { computed } from "vue";
import { CopyDocument } from "@element-plus/icons-vue";
import { shortCode } from "../utils/format";
import { msgSuccess, msgError } from "../plugins/modal";

const props = defineProps<{ value?: string | null; copyOnly?: boolean }>();
const caption = computed(() => shortCode(props.value));
async function copy() {
  if (!props.value) return;
  try {
    await navigator.clipboard.writeText(props.value);
    msgSuccess("已复制完整编号");
  } catch {
    msgError("复制失败，可从提示中选取完整编号");
  }
}
</script>
<template>
  <span v-if="value && value !== caption" class="desk-code">
    <el-tooltip :content="value" placement="bottom-start">
      <el-button link :aria-label="'复制完整编号 ' + value" :icon="CopyDocument" @click.stop="copy">{{ copyOnly ? '' : caption }}</el-button>
    </el-tooltip>
  </span>
  <span v-else-if="!copyOnly">{{ caption }}</span>
</template>
