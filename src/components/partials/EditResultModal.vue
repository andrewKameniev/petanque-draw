<template>
  <Modal @close-modal="$emit('close')">
    <div class="edit-result">
      <div class="edit-result__header">
        <h2 class="edit-result__title">{{ title || $t('results.editResultTitle') }}</h2>
      </div>
      <div class="edit-result__body">
        <div class="edit-result__teams">
          <label class="edit-result__team">
            <span class="edit-result__label">{{ game.team_1 }}</span>
            <input
              ref="score1"
              class="edit-result__input"
              type="number"
              inputmode="numeric"
              min="0"
              :max="maxScore || undefined"
              :disabled="saving"
              v-model.number="score1"
              @keydown.enter="save"
            />
          </label>
          <span class="edit-result__separator" aria-hidden="true">:</span>
          <label class="edit-result__team">
            <span class="edit-result__label">{{ game.team_2 }}</span>
            <input
              class="edit-result__input"
              type="number"
              inputmode="numeric"
              min="0"
              :max="maxScore || undefined"
              :disabled="saving"
              v-model.number="score2"
              @keydown.enter="save"
            />
          </label>
        </div>
        <p v-if="error" class="edit-result__error" role="alert">{{ error }}</p>
      </div>
      <div class="edit-result__footer">
        <button type="button" class="edit-result__btn edit-result__btn--cancel" @click="$emit('close')">
          {{ $t('common.cancel') }}
        </button>
        <button type="button" class="edit-result__btn edit-result__btn--save" :disabled="saving" @click="save">
          {{ $t('results.saveResult') }}
        </button>
      </div>
    </div>
  </Modal>
</template>

<script>
import Modal from '@/components/Modal';
import { MATCH_RESULT_ERROR, validateMatchResult } from '@/services/results';

export default {
  name: 'EditResultModal',
  components: { Modal },
  props: {
    game: { type: Object, required: true },
    title: { type: String, default: '' },
    maxScore: { type: [Number, String], default: null },
    saving: { type: Boolean, default: false },
  },
  emits: ['close', 'save'],
  data() {
    return {
      score1: this.game.team_1_score,
      score2: this.game.team_2_score,
      error: '',
    };
  },
  mounted() {
    this.$nextTick(() => this.$refs.score1?.focus());
  },
  methods: {
    save() {
      if (this.saving) return;
      this.error = '';
      const error = validateMatchResult({ score1: this.score1, score2: this.score2 }, this.maxScore);
      if (error === MATCH_RESULT_ERROR.INVALID) {
        this.error = this.$t('games.resultsError');
        return;
      }
      if (error === MATCH_RESULT_ERROR.DRAW) {
        this.error = this.$t('games.noDrawsAllowed');
        return;
      }
      this.$emit('save', { score1: Number(this.score1), score2: Number(this.score2) });
    },
  },
};
</script>

<style scoped>
.edit-result__header {
  display: flex;
  align-items: center;
  min-height: 2.75rem;
  padding-inline-end: 2.75rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--color-border);
}

.edit-result__title {
  margin: 0;
  color: var(--color-text);
  font-size: 1.125rem;
  font-weight: 600;
  line-height: 1.3;
}

.edit-result__body {
  padding-block: 1.25rem;
}

.edit-result__teams {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: 0.75rem;
}

.edit-result__team {
  display: grid;
  grid-template-rows: 1fr auto;
  justify-items: center;
  gap: 0.625rem;
}

.edit-result__label {
  align-self: end;
  overflow-wrap: anywhere;
  color: var(--color-text);
  font-weight: 600;
  text-align: center;
  line-height: 1.3;
}

.edit-result__input {
  width: 4.5rem;
  max-width: 100%;
  height: 2.75rem;
  text-align: center;
  font-size: 1.25rem;
  font-weight: 700;
  border: 2px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-surface);
  color: var(--color-text);
  outline: none;
  transition: border-color 0.15s;
}

.edit-result__input:focus {
  border-color: var(--color-primary);
}

.edit-result__separator {
  align-self: end;
  font-size: 1.375rem;
  font-weight: 700;
  line-height: 2.75rem;
  color: var(--color-text-muted);
}

.edit-result__error {
  color: var(--color-error);
  text-align: center;
  margin-top: 0.75rem;
  font-size: 0.9rem;
}

.edit-result__footer {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 9rem));
  gap: 0.5rem;
  justify-content: end;
}

.edit-result__btn {
  min-height: 2.5rem;
  padding: 0.5rem 0.75rem;
  overflow-wrap: anywhere;
  font-size: 0.9375rem;
  font-weight: 500;
  border-radius: 6px;
  border: 1px solid;
  cursor: pointer;
  transition:
    background 0.15s,
    border-color 0.15s;
}

.edit-result__btn--cancel {
  background: transparent;
  border-color: var(--color-border);
  color: var(--color-text-secondary);
}

.edit-result__btn--cancel:hover {
  border-color: var(--color-text-muted);
  background: var(--color-surface-hover);
}

.edit-result__btn--save {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-btn-text);
}

.edit-result__btn--save:hover {
  opacity: 0.85;
}
</style>
