<template>
  <Teleport to="body">
    <div class="modal is-active">
      <div class="modal-background" @click.self="$emit('close-modal')"></div>
      <div class="modal-content">
        <div
          class="box"
          :class="{ 'box--titled': title }"
          :role="title ? 'dialog' : undefined"
          :aria-label="title || undefined"
        >
          <h2 v-if="title" class="modal-title">{{ title }}</h2>
          <button
            type="button"
            class="modal-close is-large"
            :aria-label="$t('common.close')"
            @click="$emit('close-modal')"
          ></button>
          <div v-if="title" class="modal-body"><slot /></div>
          <slot v-else />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script>
export default {
  name: 'Modal',
  emits: ['close-modal'],
  props: {
    title: { type: String, default: '' },
  },
  mounted() {
    document.documentElement.classList.add('is-clipped');
  },
  beforeUnmount() {
    document.documentElement.classList.remove('is-clipped');
  },
};
</script>

<style scoped>
.modal {
  z-index: 10000;
}

.modal-content {
  width: 500px;
  max-width: calc(100vw - 20px);
  max-height: calc(100vh - 40px);
  overflow-y: auto;
}

.box {
  position: relative;
}

.box--titled {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.75rem;
  align-items: start;
  padding: 1rem;
}

.modal-title {
  padding-block: 0.3125rem;
  margin: 0;
  color: var(--color-text);
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.modal-body {
  grid-column: 1 / -1;
  min-width: 0;
}

.modal-close {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  z-index: 1;
  background: var(--color-border, rgb(0 0 0 / 10%));
  border-radius: 50%;
}

.modal-close:hover {
  background: var(--color-text-muted, rgb(0 0 0 / 30%));
}

.box--titled .modal-close {
  position: relative;
  inset: auto;
  background: var(--color-surface-alt);
}

.box--titled .modal-close::before,
.box--titled .modal-close::after {
  background: var(--color-text-secondary);
}

.box--titled .modal-close:hover {
  background: var(--color-surface-hover);
}

.box--titled .modal-close:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
</style>
