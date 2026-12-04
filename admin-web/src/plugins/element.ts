import type { App } from "vue";
import { Expand, Fold } from "@element-plus/icons-vue";
import {
  ElCheckbox,
  ElCheckboxGroup,
  ElSwitch,
  ElDialog,
  ElDatePicker,
  ElAlert,
  ElButton,
  ElCard,
  ElForm,
  ElFormItem,
  ElInput,
  ElTable,
  ElTableColumn,
  ElSelect,
  ElOption,
  ElLoading,
  ElDrawer,
  ElTag,
  ElPagination,
  ElBreadcrumb,
  ElBreadcrumbItem,
  ElDescriptions,
  ElEmpty,
  ElTooltip,
  ElTabs,
  ElIcon
} from "element-plus";
import "element-plus/es/components/checkbox/style/css";
import "element-plus/es/components/checkbox-group/style/css";
import "element-plus/es/components/switch/style/css";
import "element-plus/es/components/dialog/style/css";
import "element-plus/es/components/date-picker/style/css";
import "element-plus/es/components/alert/style/css";
import "element-plus/es/components/button/style/css";
import "element-plus/es/components/card/style/css";
import "element-plus/es/components/form/style/css";
import "element-plus/es/components/form-item/style/css";
import "element-plus/es/components/input/style/css";
import "element-plus/es/components/table/style/css";
import "element-plus/es/components/table-column/style/css";
import "element-plus/es/components/select/style/css";
import "element-plus/es/components/option/style/css";
import "element-plus/es/components/loading/style/css";
import "element-plus/es/components/drawer/style/css";
import "element-plus/es/components/tag/style/css";
import "element-plus/es/components/pagination/style/css";
import "element-plus/es/components/breadcrumb/style/css";
import "element-plus/es/components/breadcrumb-item/style/css";
import "element-plus/es/components/descriptions/style/css";
import "element-plus/es/components/empty/style/css";
import "element-plus/es/components/tooltip/style/css";
import "element-plus/es/components/tabs/style/css";
import "element-plus/es/components/icon/style/css";
import "element-plus/es/components/message-box/style/css";
import "element-plus/es/components/message/style/css";

export function installElement(app: App) {
  for (const component of [
    ElCheckbox,
    ElCheckboxGroup,
    ElSwitch,
    ElDialog,
    ElDatePicker,
    ElAlert,
    ElButton,
    ElCard,
    ElForm,
    ElFormItem,
    ElInput,
    ElTable,
    ElTableColumn,
    ElSelect,
    ElOption,
    ElLoading,
    ElDrawer,
    ElTag,
    ElPagination,
    ElBreadcrumb,
    ElBreadcrumbItem,
    ElDescriptions,
    ElEmpty,
    ElTooltip,
    ElTabs,
    ElIcon
  ]) app.use(component);
  app.component("Expand", Expand);
  app.component("Fold", Fold);
}
