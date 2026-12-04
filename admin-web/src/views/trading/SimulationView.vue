<script setup lang="ts">
import DeskPanel from "../../components/DeskPanel.vue";
import DeskFilters from "../../components/DeskFilters.vue";
import DeskTable from "../../components/DeskTable.vue";
import StatusTag from "../../components/StatusTag.vue";
import DeskCode from "../../components/DeskCode.vue";
import { ref, onMounted } from "vue";
import { api, refreshCsrf } from "../../api/http";
import type { Application } from "../../api/simulation";
const search=ref(""), rows=ref<Application[]>([]), busy=ref(false), message=ref("");
const reasons=ref<Record<number,string>>({});
const states: Record<string,string>={AUDITING:"待审核",NEED_SIGN:"待工厂签约",REJECTED:"已驳回",ACCOUNT_NEED_VERIFY:"待工厂验证",FINISH:"已开户"};
async function load(){
  rows.value=await api<Application[]>("/api/admin/simulation/applications?search="+encodeURIComponent(search.value));
}
async function run(operation:()=>Promise<void>){
  if(busy.value)return;
  busy.value=true;message.value="";
  try {await operation();} catch(e){message.value=e instanceof Error?e.message:"请求失败";} finally {busy.value=false;}
}
async function decide(row:Application, action:string){
  await run(async()=>{
    const reason=reasons.value[row.id]?.trim() || "";
    if(action==="reject" && !reason) throw new Error("请填写驳回原因");
    await refreshCsrf();
    await api("/api/admin/simulation/decision","POST",{id:row.id,action,reason});
    await load();
  });
}
onMounted(()=>run(load));
</script>
<template>
  <section class="business-view">
    <header class="desk-head"><div><h1>微信渠道模拟</h1>
    <p class="sub">仅用于开发/联调环境模拟微信收付通二级商户进件与分账就绪状态，不参与生产真实资金流转。</p></div></header>
    <DeskPanel title="模拟进件申请" :meta="busy || message ? undefined : '共 ' + rows.length + ' 条'">
      <DeskFilters :busy="busy" @search="run(load)" @reset="search = ''; run(load)">
        <el-form-item label="搜索申请"><el-input v-model.trim="search" clearable placeholder="工厂名称或申请单号" /></el-form-item>
      </DeskFilters>
      <p v-if="message" role="alert">{{ message }}</p>
      <DeskTable :data="rows" :empty-text="busy ? '正在读取…' : message ? '读取失败' : '暂无匹配的进件申请'" :action-width="320">
        <el-table-column prop="factoryName" label="工厂名称" />
        <el-table-column prop="id" label="模拟申请单" />
        <el-table-column label="业务申请"><template #default="{ row }"><DeskCode :value="row.requestNo" /></template></el-table-column>
        <el-table-column label="状态"><template #default="{ row }"><StatusTag :code="row.state" :label="states[row.state]" /></template></el-table-column>
        <el-table-column label="原因"><template #default="{ row }"><span :class="{ 'desk-missing': !row.reason }">{{ row.reason || "—" }}</span></template></el-table-column>
        <template #actions="{ row }">
          <div v-if="row.state === 'AUDITING'" class="desk-form-actions">
            <el-button link @click="decide(row, 'approve')" :disabled="busy">审核通过</el-button>
            <el-button link @click="decide(row, 'verify')" :disabled="busy">要求账户验证</el-button>
            <el-input v-model="reasons[row.id]" maxlength="255" placeholder="驳回原因" />
            <el-button type="danger" :disabled="busy || !reasons[row.id]?.trim()" @click="decide(row, 'reject')">驳回</el-button>
          </div>
          <template v-else-if="row.state === 'FINISH'">
            <span v-if="row.sharingReady">分账已就绪</span>
            <el-button v-else :disabled="busy" @click="decide(row, 'sharing')">确认分账就绪</el-button>
          </template>
          <span v-else>—</span>
        </template>
      </DeskTable>
    </DeskPanel>
  </section>
</template>
