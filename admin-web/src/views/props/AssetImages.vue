<script setup lang="ts">
import PropMaterialImage from "./PropMaterialImage.vue";
import type { ImageRead, ImageLocator } from "../../api/prop-types";

defineProps<{ images: ImageRead[]; canView: boolean }>();
defineEmits<{ view: [locator: ImageLocator] }>();
</script>

<template>
  <p v-if="!images.length" class="asset-note">暂无图片</p>
  <div v-else class="asset-images">
    <figure v-for="({ locator }, index) in images" :key="locator.index">
      <button
        v-if="canView"
        type="button"
        :aria-label="'查看图片 ' + (index + 1) + ' 原图'"
        @click="$emit('view', locator)"
      >
        <PropMaterialImage :locator="locator" :alt="'道具图片 ' + (index + 1)" />
      </button>
      <span v-else class="asset-image-restricted">无图片查看权限</span>
      <figcaption>图片 {{ index + 1 }}</figcaption>
    </figure>
  </div>
</template>
