<template>
  <div class="content tabs-content">
    <section v-if="isClub && !isForProtocol">
      <label
        >{{ $t('common.round') }}
        <select v-model="selectedRound" class="input">
          <option :value="-1">{{ $t('results.all') }}</option>
          <option v-for="(_, index) in tournament.games || []" :key="index" :value="index">
            {{ getRoundLabel(index) }}
          </option>
          <option v-if="tournament.cadrage?.length" value="cadrage">{{ $t('games.cadrage') }}</option>
          <option v-if="hasPlayOffResults" value="playoff">{{ $t('games.playOff') }}</option>
        </select>
      </label>
      <div v-for="entry in clubEntries" :key="entry.key" class="mt-4">
        <h3>{{ entry.label }}</h3>
        <ClubEncounter
          :game="entry.game"
          :tournament="tournament"
          :locator="entry.locator"
          :phase="entry.phase"
          :read-only="!user || !!previewTournament"
        />
      </div>
    </section>
    <div v-else-if="tournament.games?.length || hasPlayOffResults">
      <div>
        <div
          v-if="!isForProtocol && (tournament.games?.length || tournament.cadrage?.length || hasPlayOffResults)"
          class="round-tabs-row mb-4"
        >
          <div class="round-tabs">
            <button
              v-for="(round, index) in allDisplayRounds"
              :key="index"
              class="button is-small mr-1 mb-1"
              :class="{ 'is-purple': selectedRound === index, 'is-outlined': !isRoundPlayed(index) }"
              @click="selectedRound = index"
            >
              {{ getRoundLabel(index) }}
            </button>
            <button
              v-if="tournament.cadrage?.length"
              class="button is-small mr-1 mb-1"
              :class="{ 'is-purple': selectedRound === 'cadrage' }"
              @click="selectedRound = 'cadrage'"
            >
              {{ $t('games.cadrage') }}
            </button>
            <button
              v-if="hasPlayOffResults && !onlyQualifying"
              class="button is-small mr-1 mb-1"
              :class="{ 'is-purple': selectedRound === 'playoff' }"
              @click="selectedRound = 'playoff'"
            >
              {{ $t('games.playOff') }}
            </button>
            <button
              class="button is-small mr-1 mb-1"
              :class="{ 'is-purple': selectedRound === -1 }"
              @click="selectedRound = -1"
            >
              {{ $t('results.all') }}
            </button>
          </div>
          <button
            v-if="
              hasPlayOffResults &&
              !isForProtocol &&
              !hideBracketButton &&
              tournament.playOffBracket?.format !== 'double'
            "
            class="button is-small btn-purple-outline mb-1"
            @click="showBracket = true"
          >
            <GitFork
              :size="16"
              :stroke-width="2"
              style="transform: rotate(90deg); margin-right: 0.3rem; min-width: 16px"
            />
            <span class="is-hidden-mobile">{{ $t('games.showBracket') }}</span>
          </button>
        </div>
        <div
          v-if="hasGroupsColumn && !isForProtocol && selectedRound !== 'playoff' && selectedRound !== 'cadrage'"
          class="group-tabs mb-4"
        >
          <button
            v-for="(group, gIndex) in tournament.groups"
            :key="gIndex"
            class="group-tabs__btn"
            :class="{ 'group-tabs__btn--active': selectedGroup === gIndex }"
            @click="selectedGroup = gIndex"
          >
            {{ $t('common.group') }} {{ groupsNames[gIndex] }}
          </button>
        </div>
        <div v-if="selectedRound !== 'playoff' && selectedRound !== 'cadrage' && cardView" class="results-card-list">
          <template v-for="(round, index) in filteredSortedRounds" :key="index">
            <template v-if="selectedRound === -1 || selectedRound === index">
              <div v-if="selectedRound === -1" class="results-card-round-label">
                {{ getRoundLabel(index) }}
              </div>
              <Game
                v-for="(game, i) in round"
                :key="i"
                :active-tournament="tournament"
                :game="game"
                :game-index="i"
                :active-round="index"
                :compact-view="true"
                :public-view="true"
                :highlighted-team="highlightedTeam || ''"
                :team-club-map="teamClubMap || {}"
                :tournament-finished="
                  tournament.tournamentIsFinished || (!isRoundActive(index) && game.team_1_score != null)
                "
              />
            </template>
          </template>
        </div>
        <template v-else-if="selectedRound !== 'playoff' && isForProtocol">
          <div v-for="(round, index) in allSortedRounds" :key="'pr' + index" class="pdf-page-break">
            <h3 v-if="index === 0 && sectionTitle" class="text-center is-size-4 mb-2">
              {{ sectionTitle }}
            </h3>
            <table
              class="table is-bordered round-chunk protocol-round-results-table"
              :data-docx-column-widths="isGrandRoundRobin ? '4155,2790,4155' : '900,3735,2790,3735'"
            >
              <colgroup>
                <col v-if="!isGrandRoundRobin" style="width: 8.06%" />
                <col style="width: 33.47%" />
                <col style="width: 25%" />
                <col style="width: 33.47%" />
              </colgroup>
              <thead>
                <tr>
                  <th v-if="!isGrandRoundRobin">Раунд</th>
                  <th class="has-text-right">Команда 1</th>
                  <th class="has-text-centered">Рахунок</th>
                  <th>Команда 2</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(game, i) in round" :key="i">
                  <td v-if="!isGrandRoundRobin" class="round-group-cell">
                    <small class="round-badge">{{ getRoundLabel(index) }}</small>
                  </td>
                  <td class="has-text-right">{{ teamTitles[game.team_1] }}</td>
                  <td class="has-text-centered">
                    <strong v-if="game.team_1_score != null">{{ game.team_1_score }} : {{ game.team_2_score }}</strong>
                    <span v-else class="score-empty">-- : --</span>
                  </td>
                  <td>{{ teamTitles[game.team_2] }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
        <div class="table-container" v-else-if="selectedRound !== 'playoff'">
          <table
            class="table"
            :class="{
              'is-striped': !isForProtocol,
              'is-bordered': isForProtocol,
              'is-fullwidth': !isForProtocol,
            }"
          >
            <tbody>
              <template v-for="(round, index) in filteredSortedRounds" :key="index">
                <template v-if="selectedRound === -1 || selectedRound === index">
                  <tr v-for="(game, i) in round" :key="i" :class="{ 'search-highlight': isGameHighlighted(game) }">
                    <td v-if="selectedRound === -1" class="is-narrow round-group-cell">
                      <small class="round-badge">{{ getRoundLabel(index) }}</small>
                      <small v-if="hasGroupsColumn && game.group != null" class="group-label">{{
                        groupsNames[game.group]
                      }}</small>
                    </td>
                    <td v-if="hasGroupsColumn" class="group-cell-desktop">
                      <template v-if="game.group != null"
                        ><small>{{ $t('common.group') }}</small> {{ groupsNames[game.group] }}</template
                      >
                    </td>
                    <td
                      class="has-text-right"
                      :class="{ 'has-text-weight-bold': game.team_1_score > game.team_2_score }"
                    >
                      {{ game.team_1 }}
                    </td>
                    <td class="has-text-centered is-narrow">
                      <strong v-if="game.team_1_score != null"
                        >{{ game.team_1_score }} : {{ game.team_2_score }}</strong
                      >
                      <span v-else class="score-empty">-- : --</span>
                    </td>
                    <td :class="{ 'has-text-weight-bold': game.team_2_score > game.team_1_score }">
                      {{ game.team_2 }}
                    </td>
                    <td v-if="canEditResults" class="is-narrow edit-cell">
                      <button
                        class="edit-result-btn"
                        :title="$t('results.editResult')"
                        @click="openEditModal(game, index)"
                      >
                        <Pencil :size="14" />
                      </button>
                    </td>
                  </tr>
                </template>
              </template>
            </tbody>
          </table>
        </div>
        <div
          v-if="
            hasPlayOffResults &&
            !onlyQualifying &&
            (isForProtocol || selectedRound === -1 || selectedRound === 'playoff')
          "
          :class="{ 'pdf-page-break': isForProtocol, 'playoff-section': true }"
        >
          <h3 v-if="isForProtocol && sectionTitle" class="text-center is-size-4 mb-2">{{ sectionTitle }}</h3>
          <template v-if="cardView && !isForProtocol">
            <template v-for="(stage, index) in tournament.playOffBracket.stages" :key="'po' + index">
              <template v-if="stageHasContent(stage) && stage.stageLabel !== 'cadrage' && stage.stageLabel !== 1">
                <div class="results-card-round-label">
                  {{ playoffStageLabel(stage) }}
                </div>
                <div class="results-card-list">
                  <Game
                    v-for="(game, i) in stage.teams"
                    :key="'s' + index + 'g' + i"
                    v-show="!game.isBye"
                    :active-tournament="tournament"
                    :game="game"
                    :game-index="i"
                    :active-round="index"
                    :compact-view="true"
                    :public-view="true"
                    :is-playoff="true"
                    :lane-number="stage.laneOrder?.[i] ?? i"
                    :highlighted-team="highlightedTeam || ''"
                    :team-club-map="teamClubMap || {}"
                    :tournament-finished="tournament.tournamentIsFinished"
                  />
                </div>
              </template>
            </template>
            <template
              v-if="
                tournament.playOffBracket.thirdPlace && Object.keys(tournament.playOffBracket.thirdPlace).length !== 0
              "
            >
              <div class="results-card-round-label">{{ $t('games.thirdPlace') }}</div>
              <div class="results-card-list">
                <Game
                  :active-tournament="tournament"
                  :game="tournament.playOffBracket.thirdPlace"
                  :game-index="1"
                  :active-round="tournament.playOffBracket.stages.length - 1"
                  :compact-view="true"
                  :public-view="true"
                  :is-third="true"
                  :lane-number="1"
                  :highlighted-team="highlightedTeam || ''"
                  :team-club-map="teamClubMap || {}"
                  :tournament-finished="tournament.tournamentIsFinished"
                />
              </div>
            </template>
            <template v-for="(stage, index) in tournament.playOffBracket.stages" :key="'po-final' + index">
              <template v-if="stageHasContent(stage) && stage.stageLabel === 1">
                <div class="results-card-round-label">{{ $t('games.final') }}</div>
                <div class="results-card-list">
                  <Game
                    v-for="(game, i) in stage.teams"
                    :key="'sf' + index + 'g' + i"
                    v-show="!game.isBye"
                    :active-tournament="tournament"
                    :game="game"
                    :game-index="i"
                    :active-round="index"
                    :compact-view="true"
                    :public-view="true"
                    :is-playoff="true"
                    :lane-number="stage.laneOrder?.[i] ?? i"
                    :highlighted-team="highlightedTeam || ''"
                    :team-club-map="teamClubMap || {}"
                    :tournament-finished="tournament.tournamentIsFinished"
                  />
                </div>
              </template>
            </template>
          </template>
          <template v-else>
            <template v-for="(stage, index) in tournament.playOffBracket.stages" :key="'po' + index">
              <template v-if="stageHasContent(stage) && stage.stageLabel !== 'cadrage' && stage.stageLabel !== 1">
                <div class="playoff-stage-label">
                  {{ playoffStageLabel(stage) }}
                </div>
                <div v-for="(game, i) in stage.teams" :key="'s' + index + 'g' + i" class="playoff-game">
                  <span
                    class="playoff-team playoff-team-right"
                    :class="{
                      'has-text-weight-bold': !isForProtocol && Number(game.team_1_score) > Number(game.team_2_score),
                    }"
                    >{{ isForProtocol ? teamTitles[game.team_1] : game.team_1 }}</span
                  >
                  <span class="playoff-score"
                    ><strong
                      >{{ game.team_1_score != null ? game.team_1_score : '--' }} :
                      {{ game.team_2_score != null ? game.team_2_score : '--' }}</strong
                    ></span
                  >
                  <span
                    class="playoff-team"
                    :class="{
                      'has-text-weight-bold': !isForProtocol && Number(game.team_2_score) > Number(game.team_1_score),
                    }"
                    >{{ isForProtocol ? teamTitles[game.team_2] : game.team_2 }}</span
                  >
                </div>
              </template>
            </template>
            <template
              v-if="
                tournament.playOffBracket.thirdPlace && Object.keys(tournament.playOffBracket.thirdPlace).length !== 0
              "
            >
              <div class="playoff-stage-label">{{ $t('games.thirdPlace') }}</div>
              <div class="playoff-game">
                <span
                  class="playoff-team playoff-team-right"
                  :class="{
                    'has-text-weight-bold':
                      !isForProtocol &&
                      Number(tournament.playOffBracket.thirdPlace.team_1_score) >
                        Number(tournament.playOffBracket.thirdPlace.team_2_score),
                  }"
                  >{{
                    isForProtocol
                      ? teamTitles[tournament.playOffBracket.thirdPlace.team_1]
                      : tournament.playOffBracket.thirdPlace.team_1
                  }}</span
                >
                <span class="playoff-score"
                  ><strong
                    >{{
                      tournament.playOffBracket.thirdPlace.team_1_score != null
                        ? tournament.playOffBracket.thirdPlace.team_1_score
                        : '--'
                    }}
                    :
                    {{
                      tournament.playOffBracket.thirdPlace.team_2_score != null
                        ? tournament.playOffBracket.thirdPlace.team_2_score
                        : '--'
                    }}</strong
                  ></span
                >
                <span
                  class="playoff-team"
                  :class="{
                    'has-text-weight-bold':
                      !isForProtocol &&
                      Number(tournament.playOffBracket.thirdPlace.team_2_score) >
                        Number(tournament.playOffBracket.thirdPlace.team_1_score),
                  }"
                  >{{
                    isForProtocol
                      ? teamTitles[tournament.playOffBracket.thirdPlace.team_2]
                      : tournament.playOffBracket.thirdPlace.team_2
                  }}</span
                >
                <button
                  v-if="canEditPlayoff"
                  class="edit-result-btn"
                  :title="$t('results.editResult')"
                  @click="openEditPlayoffModal(tournament.playOffBracket.thirdPlace, 'thirdPlace')"
                >
                  <Pencil :size="14" />
                </button>
              </div>
            </template>
            <template v-for="(stage, index) in tournament.playOffBracket.stages" :key="'po-final' + index">
              <template v-if="stageHasContent(stage) && stage.stageLabel === 1">
                <div class="playoff-stage-label">{{ $t('games.final') }}</div>
                <div v-for="(game, i) in stage.teams" :key="'sf' + index + 'g' + i" class="playoff-game">
                  <span
                    class="playoff-team playoff-team-right"
                    :class="{
                      'has-text-weight-bold': !isForProtocol && Number(game.team_1_score) > Number(game.team_2_score),
                    }"
                    >{{ isForProtocol ? teamTitles[game.team_1] : game.team_1 }}</span
                  >
                  <span class="playoff-score"
                    ><strong
                      >{{ game.team_1_score != null ? game.team_1_score : '--' }} :
                      {{ game.team_2_score != null ? game.team_2_score : '--' }}</strong
                    ></span
                  >
                  <span
                    class="playoff-team"
                    :class="{
                      'has-text-weight-bold': !isForProtocol && Number(game.team_2_score) > Number(game.team_1_score),
                    }"
                    >{{ isForProtocol ? teamTitles[game.team_2] : game.team_2 }}</span
                  >
                  <button
                    v-if="canEditPlayoff"
                    class="edit-result-btn"
                    :title="$t('results.editResult')"
                    @click="openEditPlayoffModal(game, 'final', index, i)"
                  >
                    <Pencil :size="14" />
                  </button>
                </div>
              </template>
            </template>
          </template>
        </div>
      </div>
      <div
        v-if="
          tournament.cadrage &&
          (isForProtocol || selectedRound === -1 || selectedRound === 'cadrage') &&
          selectedRound !== 'playoff'
        "
      >
        <div class="mb-5">
          <h3 class="has-text-centered mt-4" v-if="selectedRound === -1 || isForProtocol">
            {{ $t('games.cadrage') }}
          </h3>
          <div v-if="cardView && !isForProtocol" class="results-card-list">
            <Game
              v-for="(game, index) in tournament.cadrage"
              :key="'cad-' + index"
              :active-tournament="tournament"
              :game="game"
              :game-index="index"
              :active-round="0"
              :compact-view="true"
              :public-view="true"
              :highlighted-team="highlightedTeam || ''"
              :team-club-map="teamClubMap || {}"
              :tournament-finished="tournament.tournamentIsFinished"
            />
          </div>
          <div v-else class="table-container">
            <table class="table" :class="{ 'is-striped': !isForProtocol, 'is-bordered': isForProtocol }">
              <tbody>
                <tr
                  v-for="(game, index) in tournament.cadrage"
                  :key="index"
                  :class="{ 'search-highlight': isGameHighlighted(game) }"
                >
                  <td
                    class="has-text-right"
                    :class="{
                      'has-text-weight-bold': !isForProtocol && game.team_1_score > game.team_2_score,
                    }"
                  >
                    {{ isForProtocol ? teamTitles[game.team_1] : game.team_1 }}
                  </td>
                  <td class="has-text-centered" :class="{ 'is-narrow': !isForProtocol }">
                    <strong v-if="game.team_1_score != null">{{ game.team_1_score }} : {{ game.team_2_score }}</strong>
                    <span v-else class="score-empty">-- : --</span>
                  </td>
                  <td
                    :class="{
                      'has-text-weight-bold': !isForProtocol && game.team_2_score > game.team_1_score,
                    }"
                  >
                    {{ isForProtocol ? teamTitles[game.team_2] : game.team_2 }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
    <div v-else class="results-empty">
      <List :size="40" class="results-empty__icon" />
      <p class="results-empty__text">{{ $t('games.noGames') }}</p>
    </div>
    <Bracket
      v-if="showBracket && tournament.playOffBracket?.format !== 'double'"
      :bracket="tournament.playOffBracket"
      @close-modal="showBracket = false"
    />
    <EditResultModal v-if="editingGame" :game="editingGame" @save="saveEditedResult" @close="closeEditModal" />
    <EditResultModal
      v-if="editingPlayoffGame"
      :game="editingPlayoffGame"
      @save="saveEditedPlayoffResult"
      @close="editingPlayoffGame = null"
    />
  </div>
</template>

<script>
import { defineAsyncComponent } from 'vue';
import ClubEncounter from '@/components/clubs/ClubEncounter.vue';
import { isClubCompetition, CLUB_PHASE } from '@/services/club-encounter';
import { mapState, mapActions } from 'pinia';
import { useMainStore } from '@/stores/main';
import { tournamentNames } from '@/helpers';
import {
  getDefaultSelectedRound,
  hasPlayOffResults as checkPlayOffResults,
  sortGamesByGroup,
} from '@/services/results';
import { saveResultsForRound } from '@/services/draw';
import Game from '@/components/partials/Game.vue';
import { GRAND_ROUND_ROBIN } from '@/services/tournament-systems';
import { GitFork, List, Pencil } from 'lucide-vue-next';

const Bracket = defineAsyncComponent(() => import('@/components/partials/Bracket.vue'));
const EditResultModal = defineAsyncComponent(() => import('@/components/partials/EditResultModal.vue'));

export default {
  name: 'Results',
  components: {
    ClubEncounter,
    Bracket,
    EditResultModal,
    Game,
    GitFork,
    List,
    Pencil,
  },
  props: [
    'previewTournament',
    'isForProtocol',
    'onlyQualifying',
    'onlyPlayOff',
    'teamTitles',
    'highlightedTeam',
    'teamClubMap',
    'cardView',
    'sectionTitle',
    'hideBracketButton',
  ],
  data() {
    return {
      selectedRound: -1,
      selectedGroup: 0,
      showBracket: false,
      editingGame: null,
      editingGameMeta: null,
      editingPlayoffGame: null,
      editingPlayoffMeta: null,
    };
  },
  created() {
    const t = this.previewTournament || this.activeTournament || this.currentTournament;
    if (this.onlyQualifying) {
      this.selectedRound = -1;
    } else {
      this.selectedRound = getDefaultSelectedRound(t);
    }
  },
  watch: {
    previewTournament(newVal) {
      if (this.onlyQualifying) {
        this.selectedRound = -1;
      } else {
        this.selectedRound = getDefaultSelectedRound(newVal || this.activeTournament || this.currentTournament);
      }
    },
    hasPlayOffResults(val) {
      if (val && !this.onlyQualifying) this.selectedRound = 'playoff';
    },
  },
  computed: {
    isGrandRoundRobin() {
      return this.tournament.system === GRAND_ROUND_ROBIN;
    },
    isClub() {
      return isClubCompetition(this.tournament);
    },
    clubEntries() {
      const entries = [];
      const add = (game, key, locator, label, phase) => {
        if ((game.team_1 && game.team_2) || game.clubAbsence) entries.push({ game, key, locator, label, phase });
      };
      (this.tournament.games || []).forEach((round, roundIndex) => {
        if (this.selectedRound !== -1 && this.selectedRound !== roundIndex) return;
        round.forEach((game, gameIndex) =>
          add(
            game,
            `r-${roundIndex}-${gameIndex}`,
            { kind: 'round', roundIndex, gameIndex },
            this.getRoundLabel(roundIndex),
            CLUB_PHASE.QUALIFICATION,
          ),
        );
      });
      if (this.selectedRound === -1 || this.selectedRound === 'cadrage')
        (this.tournament.cadrage || []).forEach((game, gameIndex) =>
          add(game, `c-${gameIndex}`, { kind: 'cadrage', gameIndex }, this.$t('games.cadrage'), CLUB_PHASE.PLAYOFF),
        );
      if (!this.onlyQualifying && (this.selectedRound === -1 || this.selectedRound === 'playoff')) {
        (this.tournament.playOffBracket?.stages || []).forEach((stage, stageIndex) =>
          stage.teams.forEach((game, gameIndex) =>
            add(
              game,
              `p-${stageIndex}-${gameIndex}`,
              { kind: 'playoff', stageIndex, gameIndex },
              this.playoffStageLabel(stage),
              CLUB_PHASE.PLAYOFF,
            ),
          ),
        );
        const third = this.tournament.playOffBracket?.thirdPlace;
        if (third) add(third, 'third', { kind: 'thirdPlace' }, this.$t('games.playOff'), CLUB_PHASE.PLAYOFF);
      }
      return entries;
    },
    ...mapState(useMainStore, [
      'tournaments',
      'currentTournamentIndex',
      'currentTournament',
      'activeTournament',
      'user',
      'isOwnerOrAdmin',
    ]),
    canEditResults() {
      return (
        this.isOwnerOrAdmin && !this.previewTournament && !this.isForProtocol && this.tournament.system === 'groups'
      );
    },
    canEditPlayoff() {
      return (
        !!this.user &&
        !this.previewTournament &&
        !this.isForProtocol &&
        this.tournament.playOffBracket?.format !== 'double'
      );
    },
    tournament() {
      return this.previewTournament || this.activeTournament || this.currentTournament;
    },
    hasPlayOffResults() {
      return checkPlayOffResults(this.tournament);
    },
    groupsNames() {
      return tournamentNames;
    },
    hasGroupsColumn() {
      if (this.tournament.barrage && this.tournament.barrage.groups?.length > 1) return true;
      if (this.tournament?.groups?.length > 1) return true;
      return false;
    },
    sortedGames() {
      return sortGamesByGroup(this.tournament.games, this.hasGroupsColumn);
    },
    allDisplayRounds() {
      if (this.tournament.groupSchedule) {
        const games = this.tournament.games || [];
        if (games.length > this.tournament.groupSchedule.length) {
          return [...this.tournament.groupSchedule, ...games.slice(this.tournament.groupSchedule.length)];
        }
        return this.tournament.groupSchedule;
      }
      return this.tournament.games || [];
    },
    allSortedRounds() {
      let rounds;
      if (this.tournament.groupSchedule) {
        const played = this.sortedGames || [];
        const scheduleLength = this.tournament.groupSchedule.length;
        if (played.length < scheduleLength) {
          const scheduled = this.tournament.groupSchedule.slice(played.length);
          rounds = [...played, ...sortGamesByGroup(scheduled, this.hasGroupsColumn)];
        } else {
          rounds = played;
        }
      } else {
        rounds = this.sortedGames;
      }
      return (rounds || []).map((round) => {
        const finished = round.filter((g) => g.status === 'finished');
        const inProgress = round.filter((g) => g.status === 'in_progress');
        const upcoming = round.filter((g) => !g.status || g.status === 'not_started');
        return [...finished, ...inProgress, ...upcoming];
      });
    },
    filteredSortedRounds() {
      if (!this.hasGroupsColumn) return this.allSortedRounds;
      return this.allSortedRounds.map((round) => round.filter((g) => (g.group ?? 0) === this.selectedGroup));
    },
    colCount() {
      return this.hasGroupsColumn ? 5 : 4;
    },
  },
  methods: {
    ...mapActions(useMainStore, ['showMessage', 'syncBracketMatch', 'syncHistoricalResultEdit']),
    stageHasContent(stage) {
      return stage.teams?.some((g) => g.team_1 || g.team_2);
    },
    playoffStageLabel(stage) {
      if (this.tournament.playOffBracket?.format !== 'double') {
        return '1/' + stage.stageLabel + ' ' + this.$t('games.ofFinal');
      }
      if (stage.bracket === 'upper') {
        const upperStages = this.tournament.playOffBracket.stages.filter((candidate) => candidate.bracket === 'upper');
        if (stage.id === upperStages[upperStages.length - 1]?.id) return this.$t('doubleElimination.winnersFinal');
        return this.$t('doubleElimination.upperRound', { round: stage.round });
      }
      if (stage.bracket === 'lower') {
        const lowerStages = this.tournament.playOffBracket.stages.filter((candidate) => candidate.bracket === 'lower');
        if (stage.id === lowerStages[lowerStages.length - 1]?.id) return this.$t('doubleElimination.losersFinal');
        return this.$t('doubleElimination.lowerRound', { round: stage.round });
      }
      return stage.round === 1 ? this.$t('doubleElimination.grandFinal') : this.$t('doubleElimination.resetFinal');
    },
    openEditModal(game, roundIndex) {
      if (!this.canEditResults) return;
      const gameIndex = this.tournament.games?.[roundIndex]?.indexOf(game) ?? -1;
      if (gameIndex === -1) return;
      this.editingGame = game;
      this.editingGameMeta = { roundIndex, gameIndex };
    },
    closeEditModal() {
      this.editingGame = null;
      this.editingGameMeta = null;
    },
    async saveEditedResult({ score1, score2 }) {
      if (!this.editingGameMeta) return;
      const { roundIndex, gameIndex } = this.editingGameMeta;
      const actualGame = this.tournament.games?.[roundIndex]?.[gameIndex];
      if (!actualGame) return;
      actualGame.team_1_score = score1;
      actualGame.team_2_score = score2;
      actualGame.winner = score1 > score2 ? actualGame.team_1 : actualGame.team_2;
      actualGame.status = 'finished';
      actualGame.updated_at = new Date().toISOString();

      this.recalculateStandings();
      try {
        await this.syncHistoricalResultEdit({ roundIndex, gameIndex });
        this.closeEditModal();
        this.showMessage({ title: this.$t('messages.success'), text: this.$t('results.resultUpdated') });
      } catch {
        this.showMessage({
          title: this.$t('messages.error'),
          text: this.$t('messages.failedSaving'),
          type: 'error',
        });
      }
    },
    openEditPlayoffModal(game, type, stageIndex, gameIndex) {
      if (!this.canEditPlayoff) return;
      this.editingPlayoffGame = game;
      this.editingPlayoffMeta = { type, stageIndex, gameIndex };
    },
    saveEditedPlayoffResult({ score1, score2 }) {
      const { type, stageIndex } = this.editingPlayoffMeta;
      const bracket = this.tournament.playOffBracket;
      const game = this.editingPlayoffGame;

      game.team_1_score = score1;
      game.team_2_score = score2;
      game.winner = score1 > score2 ? game.team_1 : game.team_2;
      game.status = 'finished';
      game.updated_at = new Date().toISOString();

      if (type === 'thirdPlace') {
        this.syncBracketMatch('thirdPlace', game);
      } else {
        const gameIndex = bracket.stages[stageIndex].teams.indexOf(game);
        this.syncBracketMatch(`stages/${stageIndex}/teams/${gameIndex}`, game);
      }

      this.editingPlayoffGame = null;
      this.editingPlayoffMeta = null;
      this.showMessage({ title: this.$t('messages.success'), text: this.$t('results.resultUpdated') });
    },
    recalculateStandings() {
      this.tournament.teams.forEach((team) => {
        team.wins = 0;
        team.opponents = [];
        team.pointsPlus = 0;
        team.pointsMinus = 0;
      });
      for (let i = 0; i < this.tournament.games.length; i++) {
        saveResultsForRound(this.tournament, i);
      }
    },
    getRoundLabel(index) {
      const barrage = this.tournament.barrage;
      if (barrage && index >= barrage.startIndex) {
        return `B${index - barrage.startIndex + 1}`;
      }
      return `R${index + 1}`;
    },
    isTeamHighlighted(name) {
      if (!this.highlightedTeam) return false;
      if (this.highlightedTeam === name) return true;
      return this.teamClubMap && this.teamClubMap[name] === this.highlightedTeam;
    },
    isGameHighlighted(game) {
      return this.isTeamHighlighted(game.team_1) || this.isTeamHighlighted(game.team_2);
    },
    isRoundPlayed(index) {
      if (index >= this.tournament.games.length) return false;
      const round = this.tournament.games[index];
      return round && round.some((g) => g.team_1_score != null && g.team_2_score != null);
    },
    isRoundActive(index) {
      return index === (this.tournament.games?.length || 0) - 1 && this.tournament.roundIsActive;
    },
  },
};
</script>

<style scoped>
.round-tabs-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
}

.playoff-section {
  max-width: 100%;
  margin: 1.5rem 0 0;
}

.playoff-stage-label {
  font-size: 1.2rem;
  font-weight: 700;
  text-align: center;
  margin-top: 1.5rem;
  margin-bottom: 0.5rem;
}

.playoff-stage-label:first-child {
  margin-top: 0;
}

.playoff-game {
  display: flex;
  align-items: center;
  padding: 0.5rem 0.75rem;
  background: var(--color-surface-hover);
  border-radius: 6px;
  margin-bottom: 0.4rem;
  position: relative;
}

.playoff-team {
  flex: 1 1 0;
}

.playoff-team-right {
  text-align: right;
}

.playoff-score {
  flex: 0 0 auto;
  text-align: center;
  min-width: 70px;
  padding: 0 0.75rem;
}

.round-group-cell {
  vertical-align: middle;
}

.round-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  padding: 2px 6px;
  font-size: 1rem;
  font-weight: 600;
  border-radius: 4px;
  background: var(--color-surface-hover);
  color: var(--color-text-muted);
}

.group-label {
  display: none;
}

@media screen and (max-width: 768px) {
  .round-group-cell {
    display: flex;
    flex-direction: column;
    align-items: center;
    line-height: 1.2;
  }

  .group-label {
    display: block;
  }

  .group-cell-desktop {
    display: none;
  }
}

.score-empty {
  color: var(--color-text-muted);
  font-weight: 400;
}

.btn-purple-outline {
  background: transparent;
  border: 2px solid var(--color-primary);
  color: var(--color-primary);
}

.btn-purple-outline:hover {
  background: var(--color-primary);
  color: var(--color-btn-text);
}

.btn-bracket {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.search-highlight td {
  background: var(--color-search-highlight-bg) !important;
}

.search-highlight td:first-child {
  border-left: 3px solid var(--color-search-highlight-border);
}

.results-card-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.results-card-round-label {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--color-text-muted);
  padding: 0.5rem 0 0.2rem;
  text-transform: uppercase;
}

.edit-cell {
  padding: 0 0.25rem;
}

.edit-result-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition:
    background 0.15s,
    color 0.15s;
}

.edit-result-btn:hover {
  background: var(--color-primary-bg);
  color: var(--color-primary);
}

.edit-result-btn--card {
  flex-shrink: 0;
  margin-left: auto;
}

.results-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 3rem 1rem;
  text-align: center;
}

.results-empty__icon {
  color: var(--color-text-muted);
  opacity: 0.5;
  margin-bottom: 0.75rem;
}

.results-empty__text {
  color: var(--color-text-muted);
  font-size: 1rem;
  margin: 0;
}

.group-tabs {
  display: flex;
  width: 100%;
}

.group-tabs__btn {
  flex: 1;
  padding: 8px 4px;
  font-size: 14px;
  font-weight: 600;
  border: 1.5px solid var(--color-border, #d1d5db);
  background: var(--color-surface, #fff);
  color: var(--color-text, #374151);
  cursor: pointer;
  transition:
    background 0.15s,
    color 0.15s,
    border-color 0.15s;
  margin-left: -1.5px;
}

.group-tabs__btn:first-child {
  border-radius: 6px 0 0 6px;
  margin-left: 0;
}

.group-tabs__btn:last-child {
  border-radius: 0 6px 6px 0;
}

.group-tabs__btn--active {
  background: var(--color-primary);
  color: #fff;
  border-color: var(--color-primary);
  z-index: 1;
}
</style>
