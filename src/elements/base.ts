import { LitElement } from "lit";
import { route } from "../router";
import { favouriteSettings, favouriteTeams, favourites, lang, Watch } from "../store";

/** Light-DOM element that re-renders on language, favourites or route changes. */
export class AppElement extends LitElement {
  constructor() {
    super();
    new Watch(this, [lang, favourites, favouriteTeams, favouriteSettings, route] as never);
  }
  createRenderRoot() {
    return this;
  }
}
