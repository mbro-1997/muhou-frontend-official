<script setup lang="ts" generic="T extends Record<string, unknown>">
// Element Plus applies this to value columns. Action columns opt out explicitly.
defineProps<{ data: T[]; emptyText: string; actionWidth?: number }>();
</script>

<template>
  <el-table
    :data="data"
    :empty-text="emptyText"
    class="desk-data-table"
    show-overflow-tooltip
    :tooltip-options="{ placement: 'bottom-start', popperClass: 'desk-overflow-tip' }">
    <slot />
    <el-table-column v-if="$slots.actions" label="操作" fixed="right" :width="actionWidth ?? 110"
      :show-overflow-tooltip="false" align="right">
      <template #default="{ row }"><slot name="actions" :row="row" /></template>
    </el-table-column>
  </el-table>
</template>
