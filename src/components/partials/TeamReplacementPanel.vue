<template>
  <section class="team-replacement-panel" data-testid="team-replacement-panel">
    <h3 class="team-replacement-panel__title">{{ $t('teams.portalSync') }}</h3>
    <form
      v-if="showRosterRefresh"
      class="team-replacement-panel__row"
      @submit.prevent="$emit('refresh-roster', rosterPortalId)"
    >
      <p class="team-replacement-panel__copy">{{ $t('grandRoundRobin.refreshPortalRosterHint') }}</p>
      <div class="team-replacement-panel__controls">
        <input
          v-if="!portalTournamentId"
          v-model.trim="rosterPortalId"
          class="team-replacement__control"
          type="text"
          inputmode="numeric"
          pattern="[1-9][0-9]*"
          required
          :disabled="refreshingRoster"
          :aria-label="$t('common.portalTournamentId')"
          :placeholder="$t('common.portalTournamentId')"
        />
        <button
          class="team-replacement-panel__button"
          type="submit"
          data-testid="btn-refresh-portal-roster"
          :disabled="refreshingRoster"
        >
          <RefreshCw :size="16" aria-hidden="true" />
          {{ $t(refreshingRoster ? 'teams.importing' : 'grandRoundRobin.refreshPortalRoster') }}
        </button>
      </div>
    </form>
    <div class="team-replacement-panel__row">
      <p class="team-replacement-panel__copy">{{ $t('teams.replaceTeamHint') }}</p>
      <button
        class="team-replacement-panel__button team-replacement__button--secondary"
        type="button"
        data-testid="team-replacement-open"
        @click="openDialog"
      >
        {{ $t('teams.replaceTeam') }}
      </button>
    </div>
  </section>

  <Modal v-if="dialogOpen && !confirmOpen" :title="$t('teams.replaceTeamDialogTitle')" @close-modal="closeDialog">
    <form class="team-replacement" data-testid="team-replacement-modal" @submit.prevent="loadPortalTeams">
      <p class="team-replacement__description">{{ $t('teams.replaceTeamDialogHint') }}</p>

      <label class="team-replacement__label" for="team-replacement-portal-id">
        {{ $t('teams.replacePortalId') }}
      </label>
      <div class="team-replacement__portal-row">
        <input
          id="team-replacement-portal-id"
          v-model.trim="portalId"
          class="team-replacement__control"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          data-testid="team-replacement-portal-id"
          :placeholder="$t('teams.tournamentId')"
          :disabled="loading"
          @input="clearPortalResults"
        />
        <button
          class="team-replacement__button team-replacement__button--secondary"
          type="submit"
          data-testid="team-replacement-fetch"
          :disabled="loading || !portalId"
        >
          <span v-if="loading" class="team-replacement__spinner" aria-hidden="true"></span>
          {{ loading ? $t('teams.loadingPortalTeams') : $t('teams.loadPortalTeams') }}
        </button>
      </div>

      <p v-if="loadError" class="team-replacement__error" data-testid="team-replacement-fetch-error">
        {{ loadError }}
      </p>
      <p v-else-if="portalTeamsLoaded" class="team-replacement__loaded" data-testid="team-replacement-loaded">
        {{ $t('teams.portalTeamsLoaded', { count: portalTeams.length }) }}
      </p>

      <template v-if="portalTeamsLoaded">
        <label class="team-replacement__label" for="team-replacement-old-team">
          {{ $t('teams.selectExistingTeam') }}
        </label>
        <select
          id="team-replacement-old-team"
          v-model="selectedOldTitle"
          class="team-replacement__control"
          data-testid="team-replacement-old-select"
        >
          <option value="" disabled>{{ $t('teams.selectTeamPlaceholder') }}</option>
          <option v-for="team in teams" :key="team.title" :value="team.title">
            {{ team.title }}
          </option>
        </select>

        <label class="team-replacement__label" for="team-replacement-portal-team">
          {{ $t('teams.selectPortalTeam') }}
        </label>
        <select
          id="team-replacement-portal-team"
          v-model="selectedPortalIndex"
          class="team-replacement__control"
          data-testid="team-replacement-portal-select"
        >
          <option value="" disabled>{{ $t('teams.selectTeamPlaceholder') }}</option>
          <option
            v-for="(team, index) in portalTeams"
            :key="portalTeamKey(team, index)"
            :value="String(index)"
            :disabled="isPortalTeamUnavailable(team)"
          >
            {{ portalTeamTitle(team)
            }}{{ isPortalTeamUnavailable(team) ? ` — ${$t('teams.portalTeamAlreadyUsed')}` : '' }}
          </option>
        </select>

        <div
          v-if="selectedOldTitle && selectedPortalTeam"
          class="team-replacement__preview"
          data-testid="team-replacement-preview"
        >
          <span class="team-replacement__preview-label">{{ $t('teams.replacementPreview') }}</span>
          <div class="team-replacement__names">
            <span>{{ selectedOldTitle }}</span>
            <span class="team-replacement__arrow" aria-hidden="true">→</span>
            <strong>{{ portalTeamTitle(selectedPortalTeam) }}</strong>
          </div>
          <div class="team-replacement__meta">
            <span v-if="portalTeamIdentifier(selectedPortalTeam) != null">
              {{ $t('teams.portalTeamId') }}: {{ portalTeamIdentifier(selectedPortalTeam) }}
            </span>
            <span>{{ $t('teams.rating') }}: {{ portalTeamRating(selectedPortalTeam) }}</span>
          </div>
          <div class="team-replacement__players">
            <span class="team-replacement__preview-label">{{ $t('teams.portalPlayers') }}</span>
            <span>{{ portalPlayersLabel(selectedPortalTeam) }}</span>
          </div>
        </div>

        <p v-if="portalTeams.length === 0" class="team-replacement__empty">
          {{ $t('teams.noPortalTeams') }}
        </p>
      </template>

      <div class="team-replacement__actions">
        <button class="team-replacement__button team-replacement__button--cancel" type="button" @click="closeDialog">
          {{ $t('common.cancel') }}
        </button>
        <button
          class="team-replacement__button team-replacement__button--primary"
          type="button"
          data-testid="team-replacement-submit"
          :disabled="!canReplace"
          @click="confirmOpen = true"
        >
          {{ $t('teams.replaceTeam') }}
        </button>
      </div>
    </form>
  </Modal>

  <ConfirmDialog
    v-if="confirmOpen"
    :title="$t('teams.replaceTeamDialogTitle')"
    :message="confirmationMessage"
    :confirm-label="$t('teams.confirmTeamReplacement')"
    :cancel-label="$t('common.cancel')"
    confirm-test-id="team-replacement-confirm"
    @confirm="emitReplacement"
    @cancel="confirmOpen = false"
  />
</template>

<script>
import { RefreshCw } from 'lucide-vue-next';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/partials/ConfirmDialog';
import { fetchPortalTeams } from '@/services/portal';
import { formatTeamRating } from '@/services/tournament-presentation';

export default {
  name: 'TeamReplacementPanel',
  components: { ConfirmDialog, Modal, RefreshCw },
  props: {
    teams: { type: Array, default: () => [] },
    portalTournamentId: { type: [String, Number], default: null },
    showRosterRefresh: { type: Boolean, default: false },
    refreshingRoster: { type: Boolean, default: false },
  },
  emits: ['replace', 'refresh-roster'],
  data() {
    return {
      dialogOpen: false,
      confirmOpen: false,
      loading: false,
      loadError: '',
      rosterPortalId: '',
      portalId: this.portalTournamentId == null ? '' : String(this.portalTournamentId),
      portalTeams: [],
      portalTeamsLoaded: false,
      selectedOldTitle: '',
      selectedPortalIndex: '',
    };
  },
  computed: {
    selectedPortalTeam() {
      if (this.selectedPortalIndex === '') return null;
      return this.portalTeams[Number(this.selectedPortalIndex)] || null;
    },
    canReplace() {
      return (
        !!this.selectedOldTitle && !!this.selectedPortalTeam && !this.isPortalTeamUnavailable(this.selectedPortalTeam)
      );
    },
    confirmationMessage() {
      return this.$t('teams.replaceTeamConfirm', {
        oldTeam: this.selectedOldTitle,
        newTeam: this.selectedPortalTeam ? this.portalTeamTitle(this.selectedPortalTeam) : '',
      });
    },
  },
  watch: {
    portalTournamentId(value) {
      this.portalId = value == null ? '' : String(value);
      this.clearPortalResults();
    },
    selectedOldTitle() {
      if (this.selectedPortalTeam && this.isPortalTeamUnavailable(this.selectedPortalTeam)) {
        this.selectedPortalIndex = '';
      }
    },
  },
  methods: {
    openDialog() {
      this.dialogOpen = true;
      this.confirmOpen = false;
      this.loadError = '';
    },
    closeDialog() {
      this.dialogOpen = false;
      this.confirmOpen = false;
    },
    clearPortalResults() {
      this.portalTeams = [];
      this.portalTeamsLoaded = false;
      this.selectedPortalIndex = '';
      this.loadError = '';
    },
    async loadPortalTeams() {
      if (!this.portalId || this.loading) return;

      this.loading = true;
      this.loadError = '';
      this.portalTeamsLoaded = false;
      this.selectedPortalIndex = '';

      try {
        this.portalTeams = await fetchPortalTeams(this.portalId);
        this.portalTeamsLoaded = true;
      } catch {
        this.portalTeams = [];
        this.loadError = this.$t('teams.portalTeamsLoadError');
      } finally {
        this.loading = false;
      }
    },
    portalTeamTitle(team) {
      return String(team?.name ?? team?.title ?? '').trim();
    },
    portalTeamIdentifier(team) {
      return team?.id ?? team?.portalTeamId ?? null;
    },
    portalTeamRating(team) {
      return formatTeamRating(team?.power ?? team?.rating, this.$i18n?.locale);
    },
    portalTeamKey(team, index) {
      return this.portalTeamIdentifier(team) ?? `${this.portalTeamTitle(team)}-${index}`;
    },
    isPortalTeamUnavailable(portalTeam) {
      const portalId = this.portalTeamIdentifier(portalTeam);
      const portalTitle = this.portalTeamTitle(portalTeam);

      return this.teams.some((team) => {
        if (team.title === this.selectedOldTitle) return false;

        const samePortalId =
          portalId != null && team.portalTeamId != null && String(team.portalTeamId) === String(portalId);
        return samePortalId || team.title === portalTitle;
      });
    },
    portalPlayersLabel(team) {
      if (!Array.isArray(team?.players) || team.players.length === 0) {
        return this.$t('teams.noPortalPlayers');
      }

      return team.players
        .map((player) => [player.surname, player.name].filter(Boolean).join(' '))
        .filter(Boolean)
        .join(', ');
    },
    emitReplacement() {
      if (!this.canReplace) {
        this.confirmOpen = false;
        return;
      }

      this.$emit('replace', {
        oldTitle: this.selectedOldTitle,
        portalTeam: this.selectedPortalTeam,
      });
      this.confirmOpen = false;
      this.dialogOpen = false;
    },
  },
};
</script>

<style scoped>
.team-replacement-panel {
  padding: 0.875rem 1rem;
  margin-bottom: 1rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
}

.team-replacement-panel .team-replacement-panel__title {
  margin: 0 0 0.625rem;
  color: var(--color-text);
  font-size: 1rem;
  font-weight: 700;
}

.team-replacement-panel__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(12rem, 35%);
  gap: 0.75rem 1.25rem;
  align-items: center;
}

.team-replacement-panel__row + .team-replacement-panel__row {
  padding-top: 0.75rem;
  margin-top: 0.75rem;
  border-top: 1px solid var(--color-border-light);
}

.team-replacement-panel__controls {
  display: grid;
  gap: 0.5rem;
}

.team-replacement-panel__row .team-replacement-panel__copy {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 0.9rem;
  line-height: 1.4;
}

.team-replacement-panel__button,
.team-replacement__button {
  padding: 0.55rem 0.9rem;
  color: var(--color-btn-text);
  font-size: 0.9rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  background: var(--color-primary);
  border: 1px solid var(--color-primary);
  border-radius: 8px;
  transition:
    background-color 0.15s,
    border-color 0.15s,
    opacity 0.15s;
}

.team-replacement-panel__button:not(.team-replacement__button--secondary):hover:not(:disabled),
.team-replacement__button--primary:hover:not(:disabled) {
  background: var(--color-primary-light);
  border-color: var(--color-primary-light);
}

.team-replacement-panel__button {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  justify-content: center;
  min-height: 2.5rem;
  white-space: normal;
}

.team-replacement-panel__button svg {
  flex-shrink: 0;
}

.team-replacement {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.team-replacement__description {
  margin: 0 0 0.35rem;
  color: var(--color-text-secondary);
  font-size: 0.9rem;
  line-height: 1.45;
}

.team-replacement__label {
  margin-top: 0.25rem;
  color: var(--color-text);
  font-size: 0.85rem;
  font-weight: 600;
}

.team-replacement__portal-row {
  display: flex;
  gap: 0.5rem;
}

.team-replacement__control {
  width: 100%;
  min-width: 0;
  padding: 0.55rem 0.7rem;
  color: var(--color-text);
  font-size: 0.95rem;
  background: var(--color-bg-input);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  outline: none;
}

.team-replacement__control:focus {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 2px var(--color-primary-shadow);
}

.team-replacement__portal-row .team-replacement__control {
  flex: 1;
}

.team-replacement-panel__button:disabled,
.team-replacement__button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.team-replacement__button--secondary,
.team-replacement__button--cancel {
  color: var(--color-text);
  background: transparent;
  border-color: var(--color-border);
}

.team-replacement__button--secondary:hover:not(:disabled),
.team-replacement__button--cancel:hover {
  background: var(--color-surface-hover);
}

.team-replacement__spinner {
  display: inline-block;
  width: 0.8rem;
  height: 0.8rem;
  margin-right: 0.3rem;
  vertical-align: -0.1rem;
  border: 2px solid currentcolor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: team-replacement-spin 0.7s linear infinite;
}

.team-replacement__error,
.team-replacement__loaded,
.team-replacement__empty {
  margin: 0;
  font-size: 0.82rem;
}

.team-replacement__error {
  color: var(--color-danger, #d33);
}

.team-replacement__loaded {
  color: var(--color-text-secondary);
}

.team-replacement__empty {
  padding: 0.65rem;
  color: var(--color-text-secondary);
  text-align: center;
}

.team-replacement__preview {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0.75rem;
  margin-top: 0.25rem;
  color: var(--color-text);
  background: var(--color-surface-hover);
  border: 1px solid var(--color-border);
  border-radius: 8px;
}

.team-replacement__preview-label {
  color: var(--color-text-secondary);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}

.team-replacement__names {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: 0.5rem;
  align-items: center;
}

.team-replacement__names span,
.team-replacement__names strong {
  overflow-wrap: anywhere;
}

.team-replacement__arrow {
  color: var(--color-primary);
  font-size: 1.1rem;
}

.team-replacement__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 1rem;
  color: var(--color-text-secondary);
  font-size: 0.8rem;
}

.team-replacement__players {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  font-size: 0.85rem;
}

.team-replacement__actions {
  display: flex;
  gap: 0.5rem;
  justify-content: flex-end;
  padding-top: 0.5rem;
}

@keyframes team-replacement-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 600px) {
  .team-replacement-panel__row {
    grid-template-columns: minmax(0, 1fr);
    gap: 0.5rem;
  }

  .team-replacement__portal-row {
    flex-direction: column;
  }

  .team-replacement__names {
    grid-template-columns: 1fr;
  }

  .team-replacement__arrow {
    width: 1.1rem;
    justify-self: start;
    transform: rotate(90deg);
  }

  .team-replacement__actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .team-replacement__button {
    width: 100%;
    padding-inline: 0.5rem;
    overflow-wrap: anywhere;
    white-space: normal;
  }
}
</style>
