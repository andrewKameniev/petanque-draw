<template>
  <Modal :title="title" @close-modal="$emit('cancel')">
    <div class="confirm-dialog" :class="{ 'confirm-dialog--titled': title }">
      <p class="confirm-dialog__text">{{ message }}</p>
      <slot />
      <div class="confirm-dialog__actions">
        <button type="button" class="confirm-dialog__btn confirm-dialog__btn--cancel" @click="$emit('cancel')">
          {{ cancelLabel }}
        </button>
        <button
          type="button"
          class="confirm-dialog__btn confirm-dialog__btn--confirm"
          :data-testid="confirmTestId"
          @click="$emit('confirm')"
        >
          {{ confirmLabel }}
        </button>
      </div>
    </div>
  </Modal>
</template>

<script>
import Modal from '@/components/Modal';

export default {
  name: 'ConfirmDialog',
  components: { Modal },
  emits: ['confirm', 'cancel'],
  props: {
    title: { type: String, default: '' },
    message: { type: String, required: true },
    confirmLabel: { type: String, required: true },
    cancelLabel: { type: String, required: true },
    confirmTestId: { type: String, default: null },
  },
};
</script>

<style scoped>
.confirm-dialog {
  padding: 0.5rem 0;
}

.confirm-dialog__text {
  font-size: 1rem;
  color: var(--color-text);
  line-height: 1.5;
  margin-bottom: 1.25rem;
}

.confirm-dialog--titled {
  display: grid;
  gap: 0.875rem;
  padding: 0;
}

.confirm-dialog--titled .confirm-dialog__text {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 0.9375rem;
  line-height: 1.4;
}

.confirm-dialog__actions {
  display: flex;
  gap: 0.5rem;
  justify-content: flex-end;
}

.confirm-dialog__btn {
  padding: 0.5rem 1.25rem;
  font-size: 1rem;
  font-weight: 500;
  border-radius: 6px;
  border: 1px solid;
  cursor: pointer;
  transition: all 0.15s;
}

.confirm-dialog__btn--cancel {
  background: transparent;
  border-color: var(--color-border);
  color: var(--color-text-secondary);
}

.confirm-dialog__btn--cancel:hover {
  border-color: var(--color-text-muted);
  background: var(--color-surface-hover);
}

.confirm-dialog__btn--confirm {
  background: var(--color-btn-dark);
  border-color: var(--color-btn-dark);
  color: var(--color-btn-text);
}

.confirm-dialog__btn--confirm:hover {
  background: var(--color-btn-dark-hover);
  border-color: var(--color-btn-dark-hover);
}

@media (max-width: 420px) {
  .confirm-dialog--titled .confirm-dialog__btn {
    flex: 1;
    min-width: 0;
    padding-inline: 0.5rem;
    overflow-wrap: anywhere;
  }
}
</style>
