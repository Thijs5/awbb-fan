import { html, nothing } from "lit";
import type { Club, ClubDetail } from "../../shared/types";
import { Data, api } from "../data";
import { clubName } from "../favourite-names";
import { clubTeams, teamRows } from "../club-teams";
import { navigate } from "../router";
import { t } from "../store";
import { appPath } from "../paths";
import { awaitData, clubRowSubtitle, icons, linkedRow, logo } from "../templates";
import { AppElement } from "./base";

/**
 * A club row that opens in place to show the club's teams, below a link to the club.
 * The teams load when first opened; a club without teams opens its page instead.
 */
export class ClubDisclosure extends AppElement {
  static properties = {
    club: { attribute: false },
    open: { state: true },
  };

  club!: Club;
  open = false;
  private data = new Data<ClubDetail>(this);

  updated() {
    // A club without teams this season has nothing to show here: open the club instead.
    const d = this.open ? this.data.use(api.club(this.club.id)) : null;
    if (d?.state === "ready" && clubTeams(d.data).length === 0) navigate(appPath(`/club/${this.club.id}`));
  }

  render() {
    const { club } = this;
    const name = clubName(club);
    return html`<details class="club-disclosure" ?open=${this.open} @toggle=${(e: Event) => (this.open = (e.currentTarget as HTMLDetailsElement).open)}>
      <summary class="row" data-testid="search-result">
        ${logo(club.id, club.logo, name, 36)}
        <span class="row-text">
          <span class="row-title">${name}</span>
          ${clubRowSubtitle(club) ? html`<span class="row-sub">${clubRowSubtitle(club)}</span>` : nothing}
        </span>
        <span class="disclosure-chevron">${icons.chevron()}</span>
      </summary>
      ${this.open ? html`<div class="club-disclosure-body">
        ${awaitData(this.data.use(api.club(club.id)), (detail) => html`<ul class="list list-nested" data-testid="search-teams">
          <li>${linkedRow({
            href: `/club/${club.id}`,
            title: t("openClub"),
            subtitle: t("openClubHint"),
            leading: html`<span class="row-icon">${icons.clubs()}</span>`,
            compact: true,
            testId: "search-open-club",
          })}</li>
          ${teamRows(clubTeams(detail))}
        </ul>`)}
      </div>` : nothing}
    </details>`;
  }
}

customElements.define("club-disclosure", ClubDisclosure);
