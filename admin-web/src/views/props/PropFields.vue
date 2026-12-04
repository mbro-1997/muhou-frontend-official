<script setup lang="ts">
import type { SkuRead, ImageLocator, Options } from "../../api/prop-types";
import { formatYuan } from "../../utils/format";
import AssetImages from "./AssetImages.vue";
const p = defineProps<{ fields: SkuRead; options: Options | null; grid?: boolean; hideImages?: boolean; canViewImages?: boolean }>();
const emit = defineEmits<{ view: [locator: ImageLocator] }>();
const label = (group: keyof Options, code: string) =>
  p.options?.[group].find((o) => o.code === code)?.label || code;
</script>
<template>
<dl class="prop-fields" :class="{grid}">
    <div><dt>名称</dt>
    <dd>{{ fields.propName }}</dd></div>
    <div><dt>类型 / 风格</dt>
    <dd>
      {{ fields.typeLabel }} /
      {{ fields.styleLabels.join("、") }}
    </dd></div>
    <div><dt>尺寸描述</dt>
    <dd>{{ fields.sizeDesc }}</dd></div>
    <div><dt>长 × 宽 × 高</dt>
    <dd>
      {{ fields.lengthCm }} × {{ fields.widthCm }} × {{ fields.heightCm }} cm
    </dd></div>
    <div><dt>材质 / 阻燃</dt>
    <dd>
      {{ fields.materialDesc }} /
      {{ fields.fireResistantLabel }}
    </dd></div>
    <div><dt>重量</dt>
    <dd>{{ fields.weightKg }} kg</dd></div>
    <div><dt>包装体积系数</dt><dd>{{ fields.packagingFactorBps == null ? "待补充" : fields.packagingFactorBps / 10000 }}</dd></div>
    <div><dt>运输建议</dt>
    <dd>{{ fields.transportSuggestion }}</dd></div>
    <div><dt>日租金 / 押金</dt>
    <dd>
      ¥{{ formatYuan(fields.dailyRentPriceFen) }} / ¥{{
        formatYuan(fields.depositAmountFen)
      }}
    </dd></div>
    <div><dt>备注</dt>
    <dd>{{ fields.remark || "—" }}</dd></div>
    <div v-if="!hideImages"><dt>图片</dt>
    <dd><AssetImages :images="fields.images" :can-view="!!canViewImages" @view="emit('view', $event)" /></dd></div>
  </dl>
</template>
