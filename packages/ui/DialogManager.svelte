<script>
  import AlertDialog from "./AlertDialog.svelte";
  import { dialogState } from "./dialog.js";

  let state = $state({ open: false });

  // Sync store to local state
  $effect(() => {
    const unsub = dialogState.subscribe((s) => {
      state = s;
    });
    return unsub;
  });

  // Sync local open state back to store (when dialog closes internally)
  function handleOpenChange(isOpen) {
    if (!isOpen && state.open) {
      dialogState.update(s => ({ ...s, open: false }));
    }
  }
</script>

<AlertDialog
  open={state.open}
  title={state.title}
  description={state.description}
  confirmLabel={state.confirmLabel}
  cancelLabel={state.cancelLabel}
  intent={state.intent}
  onconfirm={state.onconfirm}
  oncancel={state.oncancel}
/>
