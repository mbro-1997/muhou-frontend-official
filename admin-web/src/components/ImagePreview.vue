<script setup lang="ts">
import { ElImage } from "element-plus";
import "element-plus/es/components/image/style/css";
withDefaults(defineProps<{ urls: string[]; index?: number; alt: string; preview?: boolean }>(), { index: 0, preview: true });
defineEmits<{ error: []; load: [] }>();
</script>
<template>
  <ElImage v-if="urls[index]" class="desk-image-preview" :src="urls[index]" :alt="alt" fit="contain"
    :preview-src-list="preview ? urls : []" :initial-index="index" preview-teleported referrerpolicy="no-referrer"
    @error="$emit('error')" @load="$emit('load')">
    <template v-if="$slots.error" #error><slot name="error" /></template>
  </ElImage>
</template>
