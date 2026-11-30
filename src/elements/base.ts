import { LitElement } from "lit";
import { route } from "../router";
import { favourite, lang, Watch } from "../store";

/** Light-DOM element that re-renders on language, favourite or route changes. */
export class AppElement extends LitElement {
  constructor() {
    super();
    new Watch(this, [lang, favourite, route] as never);
  }
  createRenderRoot() {
    return this;
  }
}
