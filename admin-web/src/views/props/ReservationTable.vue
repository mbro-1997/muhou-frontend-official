<script setup lang="ts">
import DeskCode from "../../components/DeskCode.vue";
import StatusTag from "../../components/StatusTag.vue";
import DeskTable from "../../components/DeskTable.vue";
import DeskPager from "../../components/DeskPager.vue";
import type { ReservationPage } from "../../api/prop-types";
import { names } from "../../api/props";

defineProps<{ reservations: ReservationPage | null; page: number; loading: boolean; error: string }>();
defineEmits<{ turn: [step: number] }>();
</script>
<template>
  <DeskTable
    row-key="id"
    :data="reservations?.items ?? []"
    :empty-text="loading ? '正在读取租期…' : error ? '租期读取失败' : '暂无已登记占用'">
    <el-table-column label="占用编号" min-width="160">
      <template #default="{ row }"><DeskCode :value="row.id" /></template>
    </el-table-column>
    <el-table-column label="SKU / SN" min-width="150">
      <template #default="{ row }"><DeskCode :value="row.snCode || row.skuCode" /></template>
    </el-table-column>
    <el-table-column label="租期区间" min-width="230">
      <template #default="{ row }">
        {{ row.rentalStartDate }} — {{ row.rentalEndDate }} · 占用 {{ row.occupyStartDate }} —
        {{ row.occupyEndDate }}
      </template>
    </el-table-column>
    <el-table-column align="right" prop="quantity" label="数量" width="70" />
    <el-table-column label="占用状态" width="110">
      <template #default="{ row }">
        <StatusTag :code="row.reservationStatus" />
      </template>
    </el-table-column>
    <el-table-column label="来源订单" min-width="165">
      <template #default="{ row }">
        <DeskCode v-if="row.rentalOrderId" :value="row.rentalOrderId" />
        {{ names[row.sourceType] || "其他来源" }}
        <DeskCode v-if="row.sourceId" :value="row.sourceId" />
      </template>
    </el-table-column>
  </DeskTable>
  <DeskPager
    :page="page"
    :total="reservations?.total || 0"
    :busy="loading"
    @turn="(step) => $emit('turn', step)" />
</template>
