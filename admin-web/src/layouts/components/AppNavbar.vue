<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { me, logout } from "../../session/state";
import { isCurrent } from "../../session/boundary";
import { router } from "../../router";
import type { navigationGroups } from "../navigation";
const props = defineProps<{ groups: ReturnType<typeof navigationGroups>; collapsed: boolean }>();
defineEmits<{ toggleSidebar: [] }>();
const route = useRoute();
const section = computed(() => props.groups.find((g) => g.items.some((m) => m.routePath === route.path)));
const current = computed(() => section.value?.items.find((m) => m.routePath === route.path)?.menuName);
const search = ref("");
const popup = ref("");
const matches = computed(() =>
  props.groups.flatMap((g) => g.items).filter((m) => m.menuName.includes(search.value.trim()))
);
watch(
  () => route.fullPath,
  () => {
    search.value = "";
    popup.value = "";
  }
);
function onBlur(e: FocusEvent) {
  if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) popup.value = "";
}
async function exit() {
  const owner = await logout();
  if (owner !== null && isCurrent(owner)) await router.replace("/login");
}
</script>
<template>
  <header class="app-top">
      <el-button text :aria-label="collapsed ? '展开导航' : '收起导航'" :aria-expanded="!collapsed" @click="$emit('toggleSidebar')">
        <el-icon><Expand v-if="collapsed" /><Fold v-else /></el-icon>
      </el-button>
      <el-breadcrumb class="crumb" separator="/">
        <el-breadcrumb-item>管理端</el-breadcrumb-item>
        <el-breadcrumb-item>{{ route.path === "/test/wechat" ? "测试工具" : section?.name || "账号" }}</el-breadcrumb-item>
        <el-breadcrumb-item>{{ route.path === "/test/wechat" ? "微信渠道模拟" : current || "本人信息" }}</el-breadcrumb-item>
      </el-breadcrumb>
      <div
        class="top-actions"
        @keydown.esc="
          popup = '';
          search = '';
        "
        @focusout="onBlur">
        <el-input
          class="top-search"
          v-model="search"
          aria-label="搜索已授权菜单"
          placeholder="搜索已授权菜单"
          @focus="popup = 'search'"
          @input="popup = 'search'" />
        <div v-if="popup === 'search' && search.trim()" class="top-pop search-results">
          <router-link v-for="item in matches" :key="item.id" :to="item.routePath!">
            {{ item.menuName }}
          </router-link>
          <span v-if="!matches.length">未找到匹配的菜单</span>
        </div>
        <el-button
          text
          class="help"
          :aria-expanded="popup === 'help'"
          @click="popup = popup === 'help' ? '' : 'help'">
          帮助
        </el-button>
        <el-button
          circle
          class="avatar"
          aria-label="管理员账号"
          :aria-expanded="popup === 'account'"
          @click="popup = popup === 'account' ? '' : 'account'">
          {{ me?.nickname?.slice(0, 1) || "管" }}
        </el-button>
        <div v-if="popup === 'help'" class="top-pop">
          在左侧选择业务，或按菜单名称搜索。当前账号可见的入口由平台授权。
        </div>
        <div v-if="popup === 'account'" class="top-pop">
          <b>{{ me?.nickname }}</b>
          <router-link to="/?view=account">本人信息</router-link>
          <el-button text @click="exit">退出登录</el-button>
        </div>
      </div>
    </header>
</template>
