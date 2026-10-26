<script>
  /** A labelled range input with its value: <label> · <input type="range"> · <output>. The track fill is the framework's (`--slider-value`). */
  let { id, label, value, min, max, step, format = (v) => v.toFixed(2), title, oninput } = $props();
  const fill = $derived(((value - min) / (max - min)) * 100);
</script>

<div class="workshop-row">
  <label for={id} {title}>{label}</label>
  <input {id} type="range" {min} {max} {step} {value} {title} style="--slider-value: {fill}%" {oninput} />
  <output for={id}>{format(value)}</output>
</div>
