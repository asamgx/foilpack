import type { Theme } from "vitepress";
import DefaultTheme from "vitepress/theme-without-fonts";
import "@fontsource-variable/libre-caslon-condensed/wght.css";
import "@fontsource-variable/martian-mono/wght.css";
import "@fontsource-variable/red-hat-text/wght.css";
import "./site.css";
import Front from "./Front.vue";
import Styles from "./Styles.vue";

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component("Front", Front);
    app.component("Styles", Styles);
  },
} satisfies Theme;
