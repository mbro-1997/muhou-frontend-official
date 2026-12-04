<script setup lang="ts">
import { computed, ref } from "vue";
import { me, menus } from "../../session/state";
import { navigationGroups } from "../../layouts/navigation";
import DeskPanel from "../../components/DeskPanel.vue";
import StatusTag from "../../components/StatusTag.vue";

const groups = computed(() => navigationGroups(menus.value, me.value?.permissions ?? []));
const permissionsOpen = ref(false);
</script>

<template>
  <div class="business-view">
    <header class="desk-head"><div><h1>本人信息</h1><p>查看当前登录管理员身份、已授权业务菜单及底层权限标识。</p></div></header>
    <DeskPanel title="账号资料">
      <div v-if="me" class="account-profile">
        <span class="account-avatar" aria-hidden="true">{{ (me.nickname || me.username).slice(0, 1) }}</span>
        <dl class="desk-facts">
          <div><dt>管理员</dt><dd>{{ me.nickname }}</dd></div>
          <div><dt>登录账号</dt><dd>{{ me.username }}</dd></div>
          <div><dt>当前角色</dt><dd>{{ me.roles.map(role => role.roleName).join("、") }}</dd></div>
        </dl>
        <div class="account-badges"><StatusTag code="active" label="当前会话有效" /><span>已授权限 {{ me.permissions.length }} 项</span></div>
      </div>
    </DeskPanel>
    <DeskPanel title="已授权菜单">
      <div class="desk-body">
        <div v-for="group in groups" :key="group.name" class="account-menu-row">
          <strong>{{ group.name }}</strong>
          <nav :aria-label="group.name">
            <router-link v-for="item in group.items" :key="item.id" :to="item.routePath!" class="account-menu-chip">{{ item.menuName }}</router-link>
          </nav>
        </div>
        <span v-if="!groups.length">暂无可访问的业务菜单</span>
      </div>
    </DeskPanel>
    <section class="desk-panel">
      <header class="desk-panel-head"><strong>权限标识（{{ me?.permissions.length ?? 0 }}）</strong>
        <el-button size="small" :aria-expanded="permissionsOpen" @click="permissionsOpen = !permissionsOpen">{{ permissionsOpen ? "收起权限标识" : "展开查看全部" }}</el-button>
      </header>
      <div v-if="permissionsOpen" class="account-permissions"><code v-for="permission in me?.permissions" :key="permission">{{ permission }}</code></div>
    </section>
  </div>
</template>
