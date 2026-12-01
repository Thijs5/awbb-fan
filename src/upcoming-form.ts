import type { ReactiveControllerHost } from "lit";
import type { FormByTeam, Game } from "../shared/types";
import { api, Data } from "./data";

/** Load form independently so fixtures remain usable while standings load. */
export class UpcomingForm {
  private requests = new Map<number, Data<FormByTeam>>();

  constructor(private host: ReactiveControllerHost) {}

  use(games: Game[], limit: number) {
    const seriesIds = new Set(games.slice(0, limit).map((game) => game.seriesId));
    for (const [id, request] of this.requests) {
      if (seriesIds.has(id)) continue;
      request.hostDisconnected();
      this.host.removeController(request);
      this.requests.delete(id);
    }
    const forms = new Map<number, FormByTeam>();
    for (const id of seriesIds) {
      let request = this.requests.get(id);
      if (!request) {
        request = new Data<FormByTeam>(this.host);
        this.requests.set(id, request);
      }
      const form = request.use(api.seriesForm(id));
      if (form.state === "ready") forms.set(id, form.data);
    }
    return forms;
  }
}
