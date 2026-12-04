<script setup lang="ts">
import { ref } from "vue";
import { ElDialog } from "element-plus";

defineOptions({ inheritAttrs: false });
const props = defineProps<{ mode: "view" | "edit" | "confirm"; title: string; width?: string | number }>();
const widths = { view: "720px", edit: "540px", confirm: "440px" };
const dialog = ref<InstanceType<typeof ElDialog>>();
</script>
<template>
  <ElDialog ref="dialog" class="desk-dialog" :class="'desk-dialog--' + mode"
    align-center append-to-body destroy-on-close :title="title"
    :width="width ?? widths[props.mode]" v-bind="$attrs">
    <slot />
    <template #footer>
      <slot name="footer">
        <el-button @click="dialog?.handleClose()">{{ mode === 'view' ? '关闭' : '取消' }}</el-button>
      </slot>
    </template>
  </ElDialog>
</template>
