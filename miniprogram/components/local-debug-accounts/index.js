const debug = require("../../services/local-debug-accounts");
Component({
  options: { virtualHost: true },
  properties: { framed: Boolean },
  data: { visible: false, simulation: false, users: [], busy: false, message: "" },
  lifetimes: { async attached() {
    this.setData({ visible: debug.available() });
    this.setData({ simulation: await debug.simulation() });
  } },
  methods: {
    async create() {
      if (this.data.busy) return;
      this.setData({busy:true, message:""});
      try {
        const {rules} = await require("../../services/registration").rules();
        const agreed = await new Promise(resolve => wx.showModal({
          title:"创建新用户", content:rules.map(r=>r.title || r.documentName || r.ruleName || r.documentId).join("、"),
          confirmText:"同意并创建", success:r=>resolve(r.confirm), fail:()=>resolve(false),
        }));
        if (!agreed) return;
        const key = "mj.simulation.pendingCreate";
        const id = wx.getStorageSync(key) || await require("../../services/planning").uuid();
        wx.setStorageSync(key,id);
        await debug.newAccount(id,rules.map(({documentId,version})=>({documentId,version})));
        wx.removeStorageSync(key);
      } catch(e){ this.setData({message:e.message}); } finally {this.setData({busy:false});}
    },
    async loadUsers() {
      if (this.data.busy) return;
      this.setData({busy:true,message:""});
      try {
        const users = await debug.list();
        this.setData({users:users.map(u=>({...u,label:u.nickname+" · T"+String(u.number).padStart(3,"0")+" · "+({new:"未选身份",demander_bound:"租赁方",factory_bound:"工厂",factory_pending:"工厂审核中",factory_invite_locked:"已绑定邀请码",factory_rejected:"入驻待补正"}[u.stage] || u.stage)})),
          selecting:users.length>0,message:users.length?"":"尚未创建测试用户"});
      } catch(e){ this.setData({message:e.message}); } finally {this.setData({busy:false});}
    },
    closeUsers(){this.setData({selecting:false});},
    async resume(e){
      if(this.data.busy)return;
      this.setData({busy:true});
      try {await debug.resume(e.currentTarget.dataset.id);}
      catch(err){this.setData({message:err.message});}finally{this.setData({busy:false});}
    },
    async choose(e) {
      if (this.data.busy) return;
      this.setData({ busy: true, message: "" });
      const role = e.currentTarget.dataset.role;
      const label = role === "supplier" ? "工厂" : "租赁方";
      try {
        const slot = await new Promise((resolve, reject) => wx.showActionSheet({
          itemList: [label + "1", label + "2"],
          success: ({ tapIndex }) => resolve(tapIndex + 1),
          fail: error => error.errMsg?.includes("cancel") ? resolve(null) : reject(new Error("无法打开账号选择，请重试。")),
        }));
        if (slot !== null) await debug.switchAccount(role, { slot, logoutFirst: true });
      } catch (error) {
        this.setData({ message: error.message || "切换失败，请重试。" });
        this.triggerEvent("switchfailed");
      } finally {
        this.setData({ busy: false });
      }
    },
  },
});
