<script setup lang="ts">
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
  <section class="simulation"><h1>微信渠道模拟</h1>
    <form @submit.prevent="run(load)"><input v-model.trim="search" aria-label="搜索申请" placeholder="工厂名称或申请单号"><button :disabled="busy">查询</button></form>
    <p v-if="message" role="alert">{{message}}</p>
    <p v-if="!busy && !rows.length">暂无匹配的进件申请</p>
    <article v-for="r in rows" :key="r.id"><h2>{{r.factoryName || '工厂申请'}}</h2>
      <p>微信模拟申请单 {{r.id}} · 业务申请 {{r.requestNo}}</p><strong>{{states[r.state] || r.state}}</strong>
      <div v-if="r.state==='AUDITING'"><button :disabled="busy" @click="decide(r,'approve')">审核通过</button><button :disabled="busy" @click="decide(r,'verify')">要求账户验证</button>
      <input v-model="reasons[r.id]" maxlength="255" placeholder="驳回原因"><button :disabled="busy || !reasons[r.id]?.trim()" @click="decide(r,'reject')">驳回</button></div>
      <p v-if="r.reason">{{r.reason}}</p><div v-if="r.state==='FINISH'"><span v-if="r.sharingReady">分账已就绪</span><button v-else :disabled="busy" @click="decide(r,'sharing')">确认分账就绪</button></div>
    </article>
  </section>
</template>
<style scoped>
.simulation { padding:24px; max-width:960px; } form,article div {display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:12px 0}
article {background:white;border:1px solid #dde1e7;padding:16px 20px;margin:12px 0;border-radius:8px}
h2 {font-size:17px;margin:0} input,button {padding:8px 12px} input {min-width:200px} p {color:#475569}
</style>
