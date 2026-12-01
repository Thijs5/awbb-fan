import type { ReactiveController, ReactiveControllerHost } from "lit";
import { appPath } from "./paths";

const memory = new Map<string, Promise<unknown>>();

export function load<T>(url: string): Promise<T> {
  let p = memory.get(url) as Promise<T> | undefined;
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<T>;
    });
    p.catch(() => memory.delete(url));
    memory.set(url, p);
  }
  return p;
}

export type Loadable<T> =
  | { state: "loading" }
  | { state: "error"; notFound: boolean; retry: () => void }
  | { state: "ready"; data: T };

/** Loads JSON for a host element; call `use(url)` from render(). */
export class Data<T> implements ReactiveController {
  value: Loadable<T> = { state: "loading" };
  private url: string | null = null;

  constructor(private host: ReactiveControllerHost) {
    host.addController(this);
  }

  hostConnected() {}

  use(url: string): Loadable<T> {
    if (url !== this.url) {
      this.url = url;
      this.fetch();
    }
    return this.value;
  }

  private fetch() {
    const url = this.url!;
    this.value = { state: "loading" };
    load<T>(url).then(
      (data) => {
        if (url !== this.url) return;
        this.value = { state: "ready", data };
        this.host.requestUpdate();
      },
      (err: Error) => {
        if (url !== this.url) return;
        this.value = { state: "error", notFound: err.message === "404", retry: () => this.fetch() };
        this.host.requestUpdate();
      },
    );
    this.host.requestUpdate();
  }
}

export const api = {
  meta: appPath("/api/meta"),
  clubs: appPath("/api/clubs"),
  club: (id: number) => appPath(`/api/clubs/${id}`),
  team: (id: number) => appPath(`/api/teams/${id}`),
  seriesList: appPath("/api/series"),
  series: (id: number) => appPath(`/api/series/${id}`),
};
