<script setup lang="ts">
defineProps<{ items: { label: string; value?: string; risk?: boolean }[] }>();
</script>
<template>
  <dl class="metric-strip">
    <div v-for="item in items" :key="item.label">
      <dt>{{ item.label }}</dt>
      <dd :class="{ 'metric-risk': item.risk && Number(item.value) > 0, 'metric-note': item.value == null || ['未提供', '读取失败'].includes(item.value) }">
        {{ item.value === '未提供' ? '—' : item.value ?? '—' }}
      </dd>
    </div>
  </dl>
</template>
