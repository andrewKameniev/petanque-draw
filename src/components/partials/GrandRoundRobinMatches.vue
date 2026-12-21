<template>
  <section :aria-label="$t('grandRoundRobin.matches')">
    <div class="match-filters mb-4">
      <label>
        <span class="label">{{ $t('grandRoundRobin.participant') }}</span>
        <span class="select is-fullwidth">
          <select v-model="participant" name="participant">
            <option value="">{{ $t('common.all') }}</option>
            <option v-for="{ title, label } in participants" :key="title" :value="title">{{ label }}</option>
          </select>
        </span>
      </label>
      <label>
        <span class="label">{{ $t('grandRoundRobin.opponent') }}</span>
        <span class="select is-fullwidth">
          <select v-model="opponent" name="opponent" :disabled="!participant">
            <option value="">{{ $t('common.all') }}</option>
            <option v-for="{ title, label } in opponents" :key="title" :value="title">{{ label }}</option>
          </select>
        </span>
      </label>
    </div>
    <PublicGameCard
      v-for="game in visibleMatches"
      :key="JSON.stringify([game.team_1, game.team_2])"
      :game="game"
      :hide-lane="true"
    >
      <template v-if="canEdit" #actions>
        <button
          type="button"
          class="button is-small btn-purple-outline"
          :aria-label="`${scoreAction(game)} · ${game.team_1} / ${game.team_2}`"
          @click="openEditor(game, $event.currentTarget)"
        >
          {{ scoreAction(game) }}
        </button>
      </template>
    </PublicGameCard>
    <p v-if="!visibleMatches.length" class="has-text-centered">
      {{ $t('grandRoundRobin.noMatchesFound') }}
    </p>
    <EditResultModal
      v-if="editingMatch && canEdit"
      :game="editingMatch"
      :title="scoreAction(editingMatch)"
      :max-score="maxScore"
      :saving="saving"
      @close="closeEditor"
      @save="saveResult"
    />
  </section>
</template>

<script>
import { defineAsyncComponent } from 'vue';
import { mapActions } from 'pinia';
import { useMainStore } from '@/stores/main';
import PublicGameCard from '@/components/partials/PublicGameCard.vue';
import { GRAND_ROUND_ROBIN_MAX_SCORE } from '@/services/tournament-systems';

const EditResultModal = defineAsyncComponent(() => import('@/components/partials/EditResultModal.vue'));

export default {
  name: 'GrandRoundRobinMatches',
  components: { EditResultModal, PublicGameCard },
  props: {
    tournament: { type: Object, required: true },
    readOnly: { type: Boolean, default: true },
  },
  data() {
    return {
      participant: '',
      opponent: '',
      editingFixture: null,
      editorTrigger: null,
      saving: false,
      maxScore: GRAND_ROUND_ROBIN_MAX_SCORE,
    };
  },
  computed: {
    matches() {
      return this.tournament.games?.[0] || [];
    },
    participants() {
      const teams = new Map((this.tournament.teams || []).map((team) => [team.title, team]));
      const titles = new Set(this.matches.flatMap((game) => [game.team_1, game.team_2]));
      const locale = this.$i18n?.locale === 'ua' ? 'uk' : this.$i18n?.locale;
      const collator = new Intl.Collator(locale);
      return [...titles]
        .map((title) => {
          const player = teams.get(title)?.players?.[0];
          const label = [player?.surname, player?.name].filter(Boolean).join(' ').trim() || title;
          return { title, label };
        })
        .sort((a, b) => collator.compare(a.label, b.label) || collator.compare(a.title, b.title));
    },
    opponents() {
      if (!this.participant) return [];
      const titles = new Set();
      for (const game of this.matches) {
        if (game.team_1 === this.participant) titles.add(game.team_2);
        if (game.team_2 === this.participant) titles.add(game.team_1);
      }
      return this.participants.filter(({ title }) => title !== this.participant && titles.has(title));
    },
    visibleMatches() {
      return this.matches.filter((game) => {
        const teams = [game.team_1, game.team_2];
        return (
          (!this.participant || teams.includes(this.participant)) && (!this.opponent || teams.includes(this.opponent))
        );
      });
    },
    canEdit() {
      return !this.readOnly && !this.tournament.tournamentIsFinished;
    },
    editingIndex() {
      if (!this.editingFixture) return -1;
      const { team_1, team_2 } = this.editingFixture;
      return this.matches.findIndex((match) => match.team_1 === team_1 && match.team_2 === team_2);
    },
    editingMatch() {
      return this.matches[this.editingIndex];
    },
  },
  watch: {
    participant() {
      this.opponent = '';
    },
    participants(participants) {
      if (this.participant && !participants.some(({ title }) => title === this.participant)) this.participant = '';
    },
    opponents(opponents) {
      if (this.opponent && !opponents.some(({ title }) => title === this.opponent)) this.opponent = '';
    },
    editingMatch(match) {
      if (!match) this.closeEditor();
    },
  },
  mounted() {
    if (!this.readOnly) this.subscribeTournament();
  },
  beforeUnmount() {
    if (!this.readOnly) this.unsubscribeTournament();
  },
  methods: {
    ...mapActions(useMainStore, ['subscribeTournament', 'unsubscribeTournament', 'saveGrandRoundRobinResult']),
    scoreAction(game) {
      return this.$t(game.status === 'finished' ? 'results.editResult' : 'grandRoundRobin.enterScore');
    },
    openEditor(game, trigger) {
      this.editingFixture = { team_1: game.team_1, team_2: game.team_2 };
      this.editorTrigger = trigger;
    },
    closeEditor() {
      if (this.saving) return;
      this.editingFixture = null;
      this.editorTrigger?.focus();
      this.editorTrigger = null;
    },
    async saveResult(scores) {
      if (this.saving) return;
      this.saving = true;
      const saved = await this.saveGrandRoundRobinResult(this.editingIndex, scores);
      this.saving = false;
      if (saved || !this.editingMatch) this.closeEditor();
    },
  },
};
</script>

<style scoped>
.match-filters .select.is-fullwidth:not(.is-multiple, .is-loading)::after {
  border-color: var(--color-text-secondary);
}

.match-filters .select.is-fullwidth:has(select:disabled)::after {
  border-color: var(--color-text-muted);
}

.match-filters {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}
</style>
