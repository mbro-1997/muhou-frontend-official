<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from "vue-router";

defineProps<{ to: RouteLocationRaw; primary?: boolean }>();
</script>

<template>
  <RouterLink :to="to" custom v-slot="{ href, navigate }">
    <el-button tag="a" :href="href" :class="{ 'desk-primary': primary }" @click="navigate">
      <slot />
    </el-button>
  </RouterLink>
</template>
