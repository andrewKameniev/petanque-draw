<template>
  <div class="add-team-card">
    <div
      v-if="!importHidden"
      class="add-team-card__row add-team-card__row--portal"
      :class="{ 'add-team-card__row--empty': !tournament.teams?.length }"
    >
      <input
        v-model="tournamentId"
        class="add-team-card__input"
        type="number"
        inputmode="numeric"
        min="1"
        data-testid="input-portal-id"
        :aria-label="$t('teams.tournamentId')"
        :placeholder="$t('teams.tournamentIdShort')"
        :disabled="importing"
        @keydown.enter.prevent="importList"
      />
      <button
        type="button"
        class="add-team-card__btn add-team-card__btn--import"
        data-testid="btn-import-portal"
        :aria-label="$t(importing ? 'teams.importing' : 'teams.importPortal')"
        :disabled="importing || !tournamentId"
        @click="importList"
      >
        <Download :size="16" aria-hidden="true" />
        <span v-if="importing">{{ $t('teams.importing') }}</span>
        <template v-else>
          <span class="add-team-card__label--full">{{ $t('teams.importPortal') }}</span>
          <span class="add-team-card__label--short">{{ $t('teams.importPortalShort') }}</span>
        </template>
      </button>
      <button
        v-if="tournament.teams?.length"
        type="button"
        class="add-team-card__btn add-team-card__btn--clear"
        :aria-label="$t('teams.clearTeams')"
        @click="onClearTeams"
      >
        <Trash2 :size="14" aria-hidden="true" />
        <span class="add-team-card__label--full">{{ $t('teams.clearTeams') }}</span>
        <span class="add-team-card__label--short">{{ $t('teams.clearTeamsShort') }}</span>
      </button>
    </div>
    <div class="add-team-card__row">
      <input
        v-model="teamTitle"
        @keyup.enter="addTeam(teamTitle, teamRating)"
        class="add-team-card__input add-team-card__input--name"
        type="text"
        data-testid="input-team-title"
        :placeholder="$t('teams.teamTitle')"
      />
      <input
        v-if="showDrawRating && tournament.useRating"
        v-model="teamRating"
        @keyup.enter="addTeam(teamTitle, teamRating)"
        class="add-team-card__input add-team-card__input--rating"
        type="number"
        :placeholder="$t('teams.rating')"
      />
      <button class="add-team-card__btn" data-testid="btn-add-team" @click="addTeam(teamTitle, teamRating)">
        {{ $t('teams.addTeam') }}
      </button>
      <button v-if="showRestore" type="button" class="add-team-card__restore" @click="$emit('restore')">
        {{ $t('teams.restoreTeams') }}
      </button>
    </div>
    <label v-if="showDrawRating" class="add-team-card__checkbox">
      <input type="checkbox" :checked="tournament.useRating" @change="changeDrawType($event.target.checked)" />
      {{ $t('teams.useTeamRating') }}
    </label>
  </div>
</template>

<script>
import { fetchPortalTournament } from '@/services/portal';
import { isPortalClubTournament } from '@/services/club-competition';
import { GRAND_ROUND_ROBIN } from '@/services/tournament-systems';
import { mapState, mapActions } from 'pinia';
import { useMainStore } from '@/stores/main';
import { Download, Trash2 } from 'lucide-vue-next';

export default {
  name: 'AddTeam',
  components: { Download, Trash2 },
  props: ['importHidden', 'showRestore'],
  data() {
    return {
      teamTitle: null,
      teamRating: null,
      tournamentId: null,
      importing: false,
    };
  },
  emits: ['add-team', 'change-draw-style', 'restore', 'club-import'],
  computed: {
    ...mapState(useMainStore, ['tournaments', 'currentTournamentIndex', 'currentTournament', 'activeTournament']),
    tournament() {
      return this.activeTournament || this.currentTournament;
    },
    showDrawRating() {
      return this.tournament.system !== GRAND_ROUND_ROBIN;
    },
  },
  methods: {
    ...mapActions(useMainStore, [
      'addTeamToStore',
      'clearTeams',
      'changeDrawType',
      'showMessage',
      'setTournamentIdFromPortal',
      'setTournamentInfoFromPortal',
      'syncTeams',
    ]),
    addTeam(title, rating, players = false, portalTeamId = null, club = null, coach = null) {
      if (title !== null && title !== '') {
        let teamExists = false;
        if (!this.tournament.teams) {
          this.tournament.teams = [];
        }
        this.tournament.teams.forEach((team) => {
          if (team.title === title) {
            teamExists = true;
          }
        });
        if (!teamExists) {
          const team = {
            title: title.trim(),
            rating: rating,
            players: players,
            club: club,
            coach: coach,
            portalTeamId: portalTeamId,
            wins: 0,
            buhgolts: 0,
            smallBuhgolts: 0,
            pointsPlus: 0,
            pointsMinus: 0,
            opponents: ['placeholder'],
            lanes: [],
          };
          this.addTeamToStore(team);
          this.syncTeams();
          this.teamTitle = null;
          this.teamRating = null;
        } else {
          this.showMessage({
            title: this.$t('messages.error'),
            text: this.$t('messages.teamExists'),
            type: 'error',
          });
        }
      } else {
        this.showMessage({
          title: this.$t('messages.error'),
          text: this.$t('messages.enterFields'),
          type: 'error',
        });
      }
    },
    async importList() {
      if (!this.tournamentId || this.importing) return;
      const portalId = String(this.tournamentId).trim();
      this.importing = true;
      try {
        const importedList = await fetchPortalTournament(portalId);
        if (isPortalClubTournament(importedList)) {
          this.$emit('club-import', { ...importedList, portalId });
          return;
        }
        importedList.teams.forEach((team) => {
          this.addTeam(team.name, +team.power, team.players, team.id, team.club, team.coach);
        });
        this.setTournamentInfoFromPortal(importedList.tournament);
        this.setTournamentIdFromPortal(portalId);
        this.syncTeams();
      } catch {
        this.showMessage({
          title: this.$t('messages.error'),
          text: this.$t('messages.tournamentNotFound'),
          type: 'error',
        });
      } finally {
        this.importing = false;
      }
    },
    onClearTeams() {
      this.clearTeams();
    },
  },
};
</script>

<style scoped>
.add-team-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 1.25rem 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.add-team-card__row {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.add-team-card__input {
  flex: 1;
  min-width: 0;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  font-size: 1rem;
  outline: none;
  transition: border-color 0.15s;
  background: var(--color-bg-input);
  color: var(--color-text);
}

.add-team-card__input:focus {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 2px var(--color-primary-shadow);
}

.add-team-card__input--name {
  flex: 2;
}

.add-team-card__input--rating {
  flex: 0 0 80px;
}

.add-team-card__btn {
  padding: 0.5rem 1rem;
  border: 1px solid var(--color-add-team-btn);
  background: var(--color-add-team-btn);
  color: var(--color-btn-text);
  border-radius: 8px;
  font-size: 1rem;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s;
}

.add-team-card__btn:hover {
  background: var(--color-add-team-btn-hover);
  border-color: var(--color-add-team-btn-hover);
}

.add-team-card__btn--clear {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  background: transparent;
  border-color: var(--color-border);
  color: var(--color-text-secondary);
}

.add-team-card__btn--import {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.add-team-card__label--short {
  display: none;
}

.add-team-card__btn:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.add-team-card__btn--clear:hover:not(:disabled) {
  background: var(--color-danger, #e53e3e);
  border-color: var(--color-danger, #e53e3e);
  color: #fff;
}

.add-team-card__btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.add-team-card__checkbox {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1rem;
  color: var(--color-text-secondary);
  cursor: pointer;
}

.add-team-card__restore {
  padding: 0.4rem 0.75rem;
  font-size: 1rem;
  font-weight: 500;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: transparent;
  color: var(--color-text-secondary);
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s;
}

.add-team-card__restore:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}

@media (max-width: 768px) {
  .add-team-card {
    padding: 1rem;
  }

  .add-team-card__row {
    flex-wrap: wrap;
  }

  .add-team-card__input--name {
    flex: 1 1 100%;
  }

  .add-team-card__input--rating {
    flex: 1;
  }
}

@media (max-width: 480px) {
  .add-team-card__row--portal {
    align-items: stretch;
    gap: 0.375rem;
  }

  .add-team-card__row--portal .add-team-card__input {
    flex: 0 0 auto;
    width: clamp(60px, 8ch, 78px);
    padding-inline: 0.5rem;
  }

  .add-team-card__row--portal .add-team-card__btn {
    flex: 0 0 auto;
    min-width: 0;
    max-width: 100%;
    justify-content: center;
    padding-inline: 0.5rem;
    white-space: normal;
    overflow-wrap: anywhere;
  }

  .add-team-card__row--portal .add-team-card__btn svg {
    flex-shrink: 0;
  }

  .add-team-card__row--empty .add-team-card__btn--import {
    flex: 1 1 0;
  }

  .add-team-card__label--full {
    display: none;
  }

  .add-team-card__label--short {
    display: inline;
  }

  .add-team-card__row--empty .add-team-card__label--full {
    display: inline;
  }

  .add-team-card__row--empty .add-team-card__label--short {
    display: none;
  }
}

@media (max-width: 360px) {
  .add-team-card__row--portal {
    gap: 0.25rem;
  }

  .add-team-card__row--portal .add-team-card__btn {
    padding-inline: 0.375rem;
  }

  .add-team-card__row--portal .add-team-card__btn svg {
    display: none;
  }
}
</style>
