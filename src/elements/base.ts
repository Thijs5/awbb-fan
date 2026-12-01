import { LitElement } from "lit";
import { route } from "../router";
import { favouriteTeams, favourites, lang, Watch } from "../store";

/** Light-DOM element that re-renders on language, favourites or route changes. */
export class AppElement extends LitElement {
  constructor() {
    super();
    new Watch(this, [lang, favourites, favouriteTeams, route] as never);
  }
  createRenderRoot() {
    return this;
  }
}
