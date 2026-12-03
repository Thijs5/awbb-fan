import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-condensed/latin-400.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "./tokens.css";
import "./styles.css";
import "./elements/awbb-app";
import { startAnalytics } from "./analytics";
import { startPwa } from "./pwa";
import { route } from "./router";

startPwa();
startAnalytics(route);
