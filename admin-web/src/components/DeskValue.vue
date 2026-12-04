<script setup lang="ts">
import DeskCode from "./DeskCode.vue";
import StatusTag from "./StatusTag.vue";

// 配置驱动的列表和详情共用此出口，业务模块仍负责给出本领域的中文名称。
defineProps<{ field: string; value: unknown; text: string | number }>();
</script>
<template>
  <StatusTag v-if="value != null && /(?:status|state)$/i.test(field)" :code="String(value)" :label="String(text)" />
  <StatusTag v-else-if="typeof value === 'boolean' && ['identityEnabled', 'enabled'].includes(field)" :code="value ? 'enabled' : 'disabled'" :label="String(text)" />
  <span v-else-if="text === '未提供' || text === '—'" class="desk-missing">—</span>
  <DeskCode v-else-if="/^(id|.*Id|.*No)$/.test(field) && typeof value === 'string'" :value="value" />
  <span v-else>{{ text }}</span>
</template>
