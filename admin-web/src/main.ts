import { createApp } from "vue";
import { installElement } from "./plugins/element";
import App from "./App.vue";
import { router } from "./router";
import { installActivityReporting } from "./session/activity";
import "./styles/tokens.css";
import "./styles/layout.css";
import "./styles/utilities.css";
import "./styles/element-overrides.css";

const app = createApp(App);
installElement(app);
app.use(router).mount("#app");
installActivityReporting();
