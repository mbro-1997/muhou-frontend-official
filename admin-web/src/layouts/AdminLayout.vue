<script setup lang="ts">
import { computed, ref } from "vue";
import { me, menus } from "../session/state";
import { navigationGroups } from "./navigation";
import AppSidebar from "./components/AppSidebar.vue";
import AppNavbar from "./components/AppNavbar.vue";
import AppMain from "./components/AppMain.vue";

const groups = computed(() => navigationGroups(menus.value, me.value?.permissions || []));
const collapsed = ref(false);
</script>
<template>
  <div class="app-shell" :class="{ 'sidebar-collapsed': collapsed }">
    <AppSidebar v-show="!collapsed" :groups="groups" />
    <main class="app-main">
      <AppNavbar :groups="groups" :collapsed="collapsed" @toggle-sidebar="collapsed = !collapsed" />
      <AppMain />
    </main>
  </div>
</template>
