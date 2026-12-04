<script setup lang="ts" generic="T extends Record<string, unknown>">
import DeskValue from "./DeskValue.vue";
import DeskTable from "./DeskTable.vue";
import DeskPager from "./DeskPager.vue";
import DeskPanel from "./DeskPanel.vue";
defineProps<{
  title: string;
  columns: readonly string[];
  widths?: Record<string, number>;
  rows: T[];
  labels: Record<string, string>;
  total: string | number;
  page: number;
  busy: boolean;
  error?: string;
  loading?: boolean;
  rowKey: (row: T) => string;
  cell: (row: T, key: string) => string | number;
}>();
defineEmits<{ turn: [step: number] }>();
</script>
<template>
  <DeskPanel :title="title" :meta="loading || error ? undefined : '共 ' + total + ' 条'">
    <slot name="filters" />
    <DeskTable
      :data="rows"
      :row-key="rowKey"
      :empty-text="loading ? '正在读取…' : error ? '读取失败' : '暂无符合条件的记录'">
      <el-table-column v-for="key in columns" :key="key" :label="labels[key]" :min-width="widths?.[key] ?? 110">
        <template #default="{ row }">
          <DeskValue :field="key" :value="row[key]" :text="cell(row, key)" />
        </template>
      </el-table-column>
      <template #actions="{ row }"><slot name="actions" :row="row" /></template>
    </DeskTable>
    <DeskPager :page="page" :total="total" :busy="busy || loading" @turn="$emit('turn', $event)" />
  </DeskPanel>
</template>
