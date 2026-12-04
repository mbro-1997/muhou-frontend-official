<script setup lang="ts">
import { ref, onMounted } from "vue";
import { me } from "../../session/state";
import type { navigationGroups } from "../navigation";
defineProps<{ groups: ReturnType<typeof navigationGroups> }>();
const simulation = ref(false);
onMounted(async () => {
  if (me.value?.permissions.includes("admin:trade:merchant:sync")) {
    const { simulationEnabled } = await import("../../api/simulation");
    simulation.value = await simulationEnabled();
  }
});
const sideMenu = ref<HTMLElement>();
// 直接打开深层路由时定位一次。之后由用户决定目录的滚动位置。
onMounted(() => {
  const nav = sideMenu.value;
  const active = nav?.querySelector<HTMLElement>("a.router-link-exact-active");
  if (!nav || !active) return;
  const offset = active.getBoundingClientRect().bottom - nav.getBoundingClientRect().bottom;
  if (offset > 0) nav.scrollTop += offset;
});
</script>
<template>
  <aside class="app-side">
    <div class="app-brand">
      <span class="brand-mark">幕</span>
      幕间管理端
    </div>
    <nav ref="sideMenu" aria-label="管理端导航">
      <router-link v-if="simulation" to="/test/wechat" class="nav-item">微信渠道模拟</router-link>
      <section v-for="group in groups" :key="group.name">
        <div class="nav-group">{{ group.name }}</div>
        <router-link v-for="item in group.items" :key="item.id" :to="item.routePath!" class="nav-item">
          <span>{{ item.menuName }}</span>
          <span aria-hidden="true">›</span>
        </router-link>
      </section>
    </nav>
    <div class="side-user">
      当前管理员
      <br />
      <b>{{ me?.nickname }} · {{ me?.roles.map((r) => r.roleName).join(" / ") }}</b>
    </div>
  </aside>
</template>
