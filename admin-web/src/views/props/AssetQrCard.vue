<script setup lang="ts">
import DeskCode from "../../components/DeskCode.vue";
import StatusTag from "../../components/StatusTag.vue";
import ImagePreview from "../../components/ImagePreview.vue";
import type { Qr } from "../../api/prop-types";
import { ref, watch } from "vue";
import { names } from "../../api/props";
const props = defineProps<{ qr: Qr; manage: boolean; renew: (id: string) => Promise<Qr | undefined> }>();
const renewed = ref(false);
watch(() => props.qr.id, () => { renewed.value = false; });
function expired() {
  return !props.qr.image || Date.parse(props.qr.image.expiresAt) <= Date.now();
}
function retryFailedImage() {
  if (!renewed.value) {
    renewed.value = true;
    void props.renew(props.qr.id);
  }
}
async function openOriginal(event: MouseEvent) {
  if (!expired()) return;
  event.preventDefault();
  const tab = window.open("about:blank", "_blank");
  if (tab) tab.opener = null;
  const fresh = await props.renew(props.qr.id);
  if (tab && fresh?.status === "bound" && fresh.imageStatus === "ready" && fresh.image && Date.parse(fresh.image.expiresAt) > Date.now())
    tab.location.replace(fresh.image.url);
  else tab?.close();
}
defineEmits<{ register: []; issue: []; refresh: []; retry: [] }>();
</script>

<template>
  <section class="qr-record">
    <header><strong>{{ qr.propName }}</strong><StatusTag :code="qr.status" /></header>
    <div class="qr-content">
      <div v-if="qr.status === 'bound'" class="qr-preview">
        <ImagePreview class="qr-code-image" v-if="qr.imageStatus === 'ready' && qr.image" :key="qr.image?.expiresAt" :urls="[qr.image.url]" referrerpolicy="no-referrer" @load="renewed = false" @error="retryFailedImage" alt="微信小程序码" fit="contain">
          <template #error>标签图片加载失败</template>
        </ImagePreview>
        <span v-else>{{ qr.imageStatus === 'failed' ? '图片生成失败' : '标签图片生成中…' }}</span>
      </div>
      <dl>
        <dt>SKU 编码</dt><dd><DeskCode :value="qr.skuCode" /></dd>
        <template v-if="qr.snCode"><dt>SN 编号</dt><dd><DeskCode :value="qr.snCode" /></dd></template>
        <dt>标签编码</dt><dd><DeskCode :value="qr.qrCode" /></dd>
        <template v-if="qr.instanceStatus"><dt>实物状态</dt><dd><StatusTag :code="qr.instanceStatus" :label="names[qr.instanceStatus]" /></dd></template>
      </dl>
    </div>
    <footer>
      <el-button @click="$emit('refresh')">刷新码状态</el-button>
      <template v-if="qr.status === 'bound'">
        <el-button v-if="qr.canRetryImage" @click="$emit('retry')">重试图片</el-button>
        <el-button v-if="manage" @click="$emit('register')">登记二维码异常</el-button>
        <el-button v-if="qr.imageStatus === 'ready' && qr.image" type="primary" tag="a" :href="qr.image.url" @click="openOriginal" target="_blank" rel="noopener noreferrer">查看 / 下载原标签</el-button>
      </template>
      <el-button v-else-if="manage" type="primary" @click="$emit('issue')">独立正常发码</el-button>
    </footer>
  </section>
</template>
