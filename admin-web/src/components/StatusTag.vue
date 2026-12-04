<script setup lang="ts">
import { computed } from "vue";
import { statusOf } from "../utils/status";
const props = defineProps<{ code?: string | null; label?: string }>();
const status = computed(() => statusOf(props.code ?? "", props.label));
</script>
<template>
  <el-tag size="small" disable-transitions class="desk-tag" :class="'desk-tag--' + status.tone">{{ status.label }}</el-tag>
</template>
