<script setup lang="ts">
import DeskDialog from "../../components/DeskDialog.vue";
import StatusTag from "../../components/StatusTag.vue";
import DeskCode from "../../components/DeskCode.vue";
import DeskPager from "../../components/DeskPager.vue";
import DeskTable from "../../components/DeskTable.vue";
import type { SnPage } from "../../api/prop-types";

type Action = "register" | "issue";
defineProps<{ action: Action; sn: SnPage | null; snPage: number; busy: boolean }>();
defineEmits<{ close: []; select: [id: string, action: Action]; turn: [step: number] }>();
</script>
<template>
  <DeskDialog mode="view"
    :model-value="true"
    title="选择实物标签"
    width="min(600px, 94vw)"
    align-center
    append-to-body
    @close="$emit('close')">
    <DeskTable :action-width="82" row-key="id" :data="sn?.items ?? []" empty-text="暂无实物记录">
      <el-table-column label="SN 编号" min-width="180">
        <template #default="{ row }"><DeskCode :value="row.snCode" /></template>
      </el-table-column>
      <el-table-column label="实物状态" width="92">
        <template #default="{ row }"><StatusTag :code="row.instanceStatus" /></template>
      </el-table-column>
      <template #actions="{ row }">
        <el-button
          size="small"
          :disabled="
            action === 'register' ? !row.currentQrId : !!row.currentQrId || !row.latestQrId
          "
          @click="
            $emit('select', (row.currentQrId || row.latestQrId)!, action)
          ">
          选择
        </el-button>
      </template>
    </DeskTable>
    <DeskPager
      v-if="sn"
      :page="snPage"
      :total="sn.total"
      :busy="busy"
      @turn="(step) => $emit('turn', step)" />
  </DeskDialog>
</template>
