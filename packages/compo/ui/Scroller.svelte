<script>
  let progress = $state(0);

  function updateProgress() {
    const scrollTop = window.scrollY;
    const docHeight =
      document.documentElement.scrollHeight - window.innerHeight;
    progress = (scrollTop / docHeight) * 100;
  }

  $effect(() => {
    window.addEventListener("scroll", updateProgress);
    return () => {
      window.removeEventListener("scroll", updateProgress);
    };
  });
</script>

<div class="progress-container">
  <div class="progress-bar" style="width: {progress}%"></div>
</div>

<style>
  .progress-container {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: var(--stroke-width-l);
    z-index: 9999;
    pointer-events: none;
  }

  .progress-bar {
    height: 100%;
    background-color: var(--color-accent, #ff3e00);
    box-shadow: var(--leading) 0px var(--space-half) var(--trim)
      var(--color-darker);
    transition: width 0.1s ease-out;
  }
</style>
