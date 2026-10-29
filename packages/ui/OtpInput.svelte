<script>
  /**
   * @component OtpInput
   * @description The boxes of a one-time code: one character per box, focus moves on as you type, back
   * on Backspace, a pasted code fills them all. `value` is the code so far (bind it); `oncomplete` is
   * called once with the full code when the last box is filled. Digits only unless `numeric` is false.
   *
   * @property {number} [length] - How many characters (default 6).
   * @property {string} [value] - The code so far (bindable).
   * @property {boolean} [numeric] - Digits only (default true).
   * @property {string} [label] - What the group is called for screen readers.
   * @property {boolean} [disabled]
   * @property {(code: string) => void} [oncomplete]
   *
   * @example svelte
   * <OtpInput bind:value label="Login code" oncomplete={(code) => verify(code)} />
   */
  let { length = 6, value = $bindable(""), numeric = true, label = "One-time code", disabled = false, oncomplete } = $props();

  /** @type {HTMLInputElement[]} */
  let boxes = $state([]);

  const clean = (text) => (numeric ? text.replace(/\D/g, "") : text.replace(/\s/g, "")).slice(0, length);
  const chars = $derived(Array.from({ length }, (_, i) => value[i] ?? ""));

  function set(next) {
    const before = value;
    value = clean(next);
    if (value.length === length && before !== value) oncomplete?.(value);
  }

  function focusAt(index) {
    boxes[Math.max(0, Math.min(length - 1, index))]?.focus();
  }

  function oninput(event, index) {
    const typed = clean(event.currentTarget.value);
    if (!typed) {
      // The box was emptied.
      set(value.slice(0, index) + value.slice(index + 1));
      event.currentTarget.value = "";
      return;
    }
    // Several characters at once (autofill, a paste into one box) spread over the boxes from here.
    set(value.slice(0, index) + typed + value.slice(index + typed.length));
    focusAt(index + typed.length);
  }

  function onkeydown(event, index) {
    if (event.key === "Backspace" && !chars[index]) {
      event.preventDefault();
      set(value.slice(0, index - 1) + value.slice(index));
      focusAt(index - 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusAt(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focusAt(index + 1);
    }
  }

  function onpaste(event) {
    event.preventDefault();
    const pasted = clean(event.clipboardData?.getData("text") ?? "");
    if (!pasted) return;
    set(pasted);
    focusAt(pasted.length);
  }
</script>

<div class="otp" role="group" aria-label={label}>
  {#each chars as char, index (index)}
    <input
      bind:this={boxes[index]}
      type="text"
      inputmode={numeric ? "numeric" : "text"}
      autocomplete={index === 0 ? "one-time-code" : "off"}
      maxlength={length}
      aria-label="{label}, {index + 1} / {length}"
      value={char}
      {disabled}
      oninput={(event) => oninput(event, index)}
      onkeydown={(event) => onkeydown(event, index)}
      {onpaste}
      onfocus={(event) => event.currentTarget.select()}
    />
  {/each}
</div>

<style>
  .otp {
    display: flex;
    gap: var(--space-d3);
  }
  input {
    width: calc(var(--space) * 2);
    padding-inline: 0;
    text-align: center;
    font-family: var(--font-mono);
    font-size: var(--scale-2);
  }
</style>
