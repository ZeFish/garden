<script>
  /**
   * @component Slider
   * @description A labelled range input with its value: a `<label>`, an `<input type="range">`
   * and an `<output>`. The track fill follows the value.
   *
   * @property {string} id - The id of the input, which the label and the output point at.
   * @property {string} label - The label.
   * @property {number} value - The current value.
   * @property {number} min - The lowest value.
   * @property {number} max - The highest value.
   * @property {number} step - The step.
   * @property {(value: number) => string} [format] - How the value is written. Defaults to two
   *   decimals.
   * @property {string} [title] - A tooltip on the label and the input.
   * @property {(event: Event) => void} [oninput] - Called as the value changes.
   */
    let { id, label, value, min, max, step, format = (v) => v.toFixed(2), title, oninput } = $props();
  const fill = $derived(((value - min) / (max - min)) * 100);
</script>

<div class="workshop-row">
  <label for={id} {title}>{label}</label>
  <input {id} type="range" {min} {max} {step} {value} {title} style="--slider-value: {fill}%" {oninput} />
  <output for={id}>{format(value)}</output>
</div>
