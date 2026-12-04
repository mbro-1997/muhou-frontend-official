<script setup lang="ts">
import { ref, watch } from "vue";
import type { DeskQuestion } from "../plugins/modal";
import DeskDialog from "./DeskDialog.vue";

const props = defineProps<{ question?: DeskQuestion }>();
const emit = defineEmits<{ finish: [accepted: boolean, reason?: string] }>();
const reason = ref("");
watch(() => props.question, () => { reason.value = ""; }, { flush: "sync" });
</script>
<template>
  <DeskDialog v-if="question" mode="confirm" :title="question.title" :model-value="true" @close="emit('finish', false)">
    <p>{{ question.message }}</p>
    <el-form v-if="question.reasonLimit" label-position="top" @submit.prevent>
      <el-form-item label="操作原因" required>
        <el-input v-model="reason" type="textarea" :rows="3" :maxlength="question.reasonLimit" show-word-limit />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="emit('finish', false)">取消</el-button>
      <el-button :type="question.tone" :disabled="!!question.reasonLimit && !reason.trim()" @click="emit('finish', true, reason.trim())">
        {{ question.action }}
      </el-button>
    </template>
  </DeskDialog>
</template>
