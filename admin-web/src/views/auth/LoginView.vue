<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useRoute } from "vue-router";
import { api, refreshCsrf, isStale } from "../../api/http";
import { lastUsername, notice, login, authBusy, explain } from "../../session/state";
import { useSessionView } from "../../session/view";
import { router, safeReturn } from "../../router";
const password = ref(""),
  busy = ref(false),
  ready = ref(false);
const route = useRoute();
const view = useSessionView(() => {
  password.value = "";
  busy.value = false;
  ready.value = false;
});
const challenge = ref<{ captchaId: string; imageData: string } | null>(null),
  answer = ref("");
let generation = 0;
const captchaError = ref("");
async function connect() {
  const owner = view.capture();
  const round = ++generation;
  try {
    ready.value = false;
    answer.value = "";
    challenge.value = null;
    await refreshCsrf();
    if (round !== generation || !view.current(owner)) return;
    const result = await api<{ captchaId: string; imageData: string }>("/api/admin/auth/captcha");
    if (round !== generation || !view.current(owner)) return;
    if (captchaError.value && notice.value === captchaError.value) notice.value = "";
    captchaError.value = "";
    challenge.value = result;
    ready.value = true;
  } catch (e) {
    if (round === generation && view.current(owner) && !isStale(e)) {
      explain(e);
      captchaError.value = notice.value;
    }
  }
}
onMounted(connect);
async function submit() {
  if (busy.value || authBusy.value || !challenge.value || !answer.value.trim()) return;
  const value = password.value;
  sessionStorage.setItem("mj.lastUsername", lastUsername.value);
  // login在同步部分建立新代次并清空所有旧身份；随后记录本视图归属。
  const pending = login(
    lastUsername.value.trim().toLowerCase(),
    value,
    challenge.value.captchaId,
    answer.value
  );
  const owner = view.capture();
  busy.value = true;
  try {
    const completed = await pending;
    if (view.current(completed)) await router.replace(safeReturn(route.query.return));
  } catch (e) {
    if (view.current(owner) && !isStale(e)) {
      password.value = "";
      await connect();
    }
  } finally {
    if (view.current(owner)) busy.value = false;
  }
}
</script>
<template>
  <main class="login-page">
    <section class="login-brand">
      <div>
        <span class="brand-mark">幕</span>
        <h2>幕间管理端</h2>
        <p>统一处理客服、履约、物流费用、索赔仲裁、资金结算、资质审核和运营配置。</p>
        <p>管理员身份与租赁方、工厂方身份互斥。</p>
      </div>
      <div class="login-facts">
        <div>
          <b>统一案件</b>
          <br />
          人工任务集中查看
        </div>
        <div>
          <b>业务核验</b>
          <br />
          按实际权限执行
        </div>
        <div>
          <b>操作审计</b>
          <br />
          追溯业务操作
        </div>
      </div>
    </section>
    <section class="login-form">
      <div class="login-box">
        <h1>登录管理后台</h1>
        <p>使用管理员账号密码登录。首期使用平台管理员角色，后续可按角色扩展菜单权限。</p>
        <el-alert v-if="notice" :title="notice" type="warning" :closable="false" class="notice" />
        <el-form @submit.prevent="submit" label-position="top">
          <el-form-item label="管理员账号">
            <el-input
              v-model="lastUsername"
              placeholder="请输入用户名"
              autocomplete="username"
              maxlength="64" />
          </el-form-item>
          <el-form-item label="密码">
            <el-input
              v-model="password"
              placeholder="请输入登录密码"
              type="password"
              autocomplete="current-password"
              show-password />
          </el-form-item>
          <el-form-item label="安全验证">
            <el-input v-model="answer" placeholder="请输入图形验证码" maxlength="32" autocomplete="off" />
            <button v-if="challenge" type="button" :disabled="busy" @click="connect" aria-label="更换验证码">
              <img :src="challenge.imageData" alt="登录验证码" />
            </button>
            <small v-if="challenge" class="captcha-hint">点击验证码图片可换一张</small>
          </el-form-item>
          <el-button
            native-type="submit"
            type="primary"
            :loading="busy"
            :disabled="authBusy || !ready || !lastUsername || !password || !answer.trim()"
            class="submit">
            登录
          </el-button>
        </el-form>
        <p class="login-note">登录操作写入安全日志。闲置 4 小时需重新登录，连续失败将临时限制登录。</p>
        <el-button v-if="!ready" @click="connect">重试连接</el-button>
      </div>
    </section>
  </main>
</template>
