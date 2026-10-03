<script>
  // The Standard Garden loader: the four squares of the mark, planted one after
  // the other clockwise, then cleared. Sized in em so it sits in a line of text
  // or inside a button where a spinner used to be; colour is currentColor.
  let { class: className = "", label = "Loading" } = $props();
</script>

<svg
  class="stnd-loader {className}"
  viewBox="0 0 24 24"
  fill="currentColor"
  role="img"
  aria-label={label}
  xmlns="http://www.w3.org/2000/svg"
>
  <rect x="3" y="3" width="8" height="8" />
  <rect x="13" y="3" width="8" height="8" />
  <rect x="13" y="13" width="8" height="8" />
  <rect x="3" y="13" width="8" height="8" />
</svg>

<style>
  .stnd-loader {
    width: 1.2em;
    height: 1.2em;
    flex-shrink: 0;
    vertical-align: -0.2em;
  }
  .stnd-loader rect {
    opacity: 0.2;
    animation: stnd-loader-plant 1.2s ease-in-out infinite both;
  }
  .stnd-loader rect:nth-child(2) { animation-delay: 0.15s; }
  .stnd-loader rect:nth-child(3) { animation-delay: 0.3s; }
  .stnd-loader rect:nth-child(4) { animation-delay: 0.45s; }

  @keyframes stnd-loader-plant {
    0%, 100% { opacity: 0.2; }
    20%, 55% { opacity: 1; }
    80% { opacity: 0.2; }
  }

  @media (prefers-reduced-motion: reduce) {
    .stnd-loader rect { animation: none; opacity: 0.6; }
  }
</style>
