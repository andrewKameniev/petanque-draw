<template>
  <section :aria-label="$t('grandRoundRobin.matches')">
    <input
      v-model.trim="query"
      class="input mb-4"
      type="search"
      :aria-label="$t('grandRoundRobin.findMatches')"
      :placeholder="$t('grandRoundRobin.findMatches')"
    />
    <PublicGameCard v-for="{ game, index } in visibleMatches" :key="index" :game="game" :hide-lane="true">
      <template v-if="canEdit" #actions>
        <button
          type="button"
          class="button is-small btn-purple-outline"
          :aria-label="`${scoreAction(game)} · ${game.team_1} / ${game.team_2}`"
          @click="openEditor(index, $event.currentTarget)"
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
      query: '',
      editingIndex: null,
      editorTrigger: null,
      saving: false,
      maxScore: GRAND_ROUND_ROBIN_MAX_SCORE,
    };
  },
  computed: {
    matches() {
      return this.tournament.games?.[0] || [];
    },
    visibleMatches() {
      const query = this.query.toLocaleLowerCase();
      return this.matches
        .map((game, index) => ({ game, index }))
        .filter(({ game }) => [game.team_1, game.team_2].some((name) => name.toLocaleLowerCase().includes(query)));
    },
    canEdit() {
      return !this.readOnly && !this.tournament.tournamentIsFinished;
    },
    editingMatch() {
      return this.matches[this.editingIndex];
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
    openEditor(index, trigger) {
      this.editingIndex = index;
      this.editorTrigger = trigger;
    },
    closeEditor() {
      if (this.saving) return;
      this.editingIndex = null;
      this.editorTrigger?.focus();
      this.editorTrigger = null;
    },
    async saveResult(scores) {
      if (this.saving) return;
      this.saving = true;
      const saved = await this.saveGrandRoundRobinResult(this.editingIndex, scores);
      this.saving = false;
      if (saved) this.closeEditor();
    },
  },
};
</script>
