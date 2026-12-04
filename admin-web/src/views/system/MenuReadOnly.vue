<script setup lang="ts">
import StatusTag from "../../components/StatusTag.vue";
import DeskTable from "../../components/DeskTable.vue";
import DeskFilters from "../../components/DeskFilters.vue";
import { ref, onMounted, computed, watch } from "vue";
import { useSessionView } from "../../session/view";
import { api, isStale } from "../../api/http";
import { explain, menuSearch, me, notice, type Menu } from "../../session/state";
import { router } from "../../router";
const typeLabels: Record<string, string> = {
  directory: "目录",
  menu: "菜单",
  button: "按钮",
};
import { branchIds, filterTree } from "../../utils/menu-tree";
import MenuEditor from "./MenuEditor.vue";
const editor = ref<string | null>(null);
const parent = ref<Menu | null>(null);
const expandedKeys = ref<string[]>([]);
function onExpandChange(row: Menu, expanded: boolean) {
  const keys = new Set(expandedKeys.value);
  if (expanded) keys.add(row.id);
  else keys.delete(row.id);
  expandedKeys.value = [...keys];
}
function openEditor(id: string, parentNode: Menu | null = null) {
  parent.value = parentNode;
  editor.value = id;
}
const data = ref<Menu[]>([]),
  busy = ref(false),
  type = ref(""),
  status = ref("");
const view = useSessionView(() => {
  data.value = [];
  editor.value = null;
  busy.value = false;
});
const filtered = computed(() => {
  const search = menuSearch.value.trim();
  return filterTree(data.value, node =>
    (!search || node.menuName.includes(search) || (node.permissionCode || "").includes(search)) &&
    (!type.value || node.menuType === type.value) &&
    (!status.value || String(node.enabled) === status.value)
  );
});
watch([menuSearch, type, status, data], () => {
  expandedKeys.value = menuSearch.value.trim() || type.value || status.value ? branchIds(filtered.value) : [];
});
watch(menuSearch, (v) => sessionStorage.setItem("mj.menuSearch", v));
async function load() {
  if (busy.value) return;
  const owner = view.capture();
  busy.value = true;
  try {
    const result = await api<Menu[]>("/api/admin/system/menus");
    if (!view.current(owner)) return;
    data.value = result;
    notice.value = "";
  } catch (e) {
    if (!view.current(owner) || isStale(e)) return;
    data.value = [];
    explain(e);
    if (!me.value)
      await router.replace({
        path: "/login",
        query: { return: "/system/menus" },
      });
  } finally {
    if (view.current(owner)) busy.value = false;
  }
}
onMounted(load);
function resetFilters() {
  menuSearch.value = "";
  type.value = "";
  status.value = "";
  return load();
}
</script>
<template>
  <section class="menu-workspace">
    <div class="page-head">
      <div>
        <h1>菜单权限</h1>
        <p class="muted">管理目录、页面和按钮标识；左侧菜单不保存业务数量</p>
      </div>
      <el-button v-if="me?.permissions.includes('admin:menu:manage') && editor === null" class="desk-primary" @click="openEditor('')">
        新增菜单
      </el-button>
    </div>
    <section class="panel">
      <div class="panel-head">
        <strong>菜单与按钮树</strong>
        <span>当前有效配置</span>
      </div>
      <DeskFilters :busy="busy" @search="load" @reset="resetFilters">
        <el-form-item label="节点类型">
          <el-select
            v-model="type"
            aria-label="节点类型"
            placeholder="全部类型"
            clearable
            popper-class="desk-select-menu">
            <el-option label="目录" value="directory" />
            <el-option label="菜单" value="menu" />
            <el-option label="按钮" value="button" />
          </el-select>
        </el-form-item>
        <el-form-item label="启用状态">
          <el-select
            v-model="status"
            aria-label="启用状态"
            placeholder="全部状态"
            clearable
            popper-class="desk-select-menu">
            <el-option label="启用" value="true" />
            <el-option label="停用" value="false" />
          </el-select>
        </el-form-item>
        <el-form-item label="筛选菜单">
          <el-input v-model="menuSearch" placeholder="菜单名称 / 权限标识" aria-label="筛选菜单" clearable />
        </el-form-item>
        <template #actions><el-button @click="expandedKeys = expandedKeys.length ? [] : branchIds(filtered)">{{ expandedKeys.length ? '全部折叠' : '全部展开' }}</el-button></template>
      </DeskFilters>
      <DeskTable
        scrollbar-always-on
        v-loading="busy"
        :data="filtered" :action-width="146"
        row-key="id"
        :empty-text="notice ? '当前配置无法显示' : '暂无匹配节点'"
        :expand-row-keys="expandedKeys"
        @expand-change="onExpandChange">
        <el-table-column prop="menuName" label="名称" min-width="180" />
        <el-table-column label="类型" width="90">
          <template #default="s">
            <span :class="['type-tag', s.row.menuType]">{{ typeLabels[s.row.menuType] }}</span>
          </template>
        </el-table-column>
        <el-table-column label="路由 / 权限标识" min-width="280">
          <template #default="s">
            <span class="path">
              {{ [s.row.routePath, s.row.permissionCode].filter(Boolean).join(" · ") || "—" }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="显示" width="70">
          <template #default="s">{{ s.row.visible ? "是" : "否" }}</template>
        </el-table-column>
        <el-table-column align="right" prop="sortNo" label="排序" width="70" />
        <el-table-column label="状态" width="90">
          <template #default="s">
            <StatusTag :code="s.row.enabled ? 'enabled' : 'disabled'" :label="s.row.enabled ? '启用' : '停用'" />
          </template>
        </el-table-column>
        <template #actions="s">
          <el-button v-if="me?.permissions.includes('admin:menu:manage') && s.row.menuType !== 'button'"
            link size="small" class="desk-row-link" @click="openEditor('', s.row)">新增下级</el-button>
          <el-button
            v-if="me?.permissions.includes('admin:menu:manage')"
            link
            class="desk-row-link"
            size="small"
            @click="openEditor(s.row.id)">
            编辑
          </el-button>
        </template>
      </DeskTable>
      <div class="panel-note">隐藏仅影响导航显示；停用会影响权限。保存前请核对节点及授权范围。</div>
    </section>
    <MenuEditor
      v-if="editor !== null"
      :id="editor" :parent="parent"
      :nodes="data"
      @saved="
        editor = null;
        load();
      "
      @close="editor = null" />
  </section>
</template>
