<script setup lang="ts">
import { ref, watch } from "vue";
import { useRoute } from "vue-router";
import { me, notice } from "../../session/state";
const route = useRoute();
const page = ref<HTMLElement>();
watch(() => route.path, () => {
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    page.value?.animate([{ opacity: 0.8 }, { opacity: 1 }], { duration: 120 });
}, { flush: "post" });
</script>
<template>
  <div ref="page" class="page">
    <el-alert v-if="notice" :title="notice" type="warning" :closable="false" class="notice" />
    <router-view v-if="me" :key="me.userId + route.path" />
  </div>
</template>
