<script>
  let progress = $state(0);

  function updateProgress() {
    alert("hoila");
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
awda

<style>
  .progress-container {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: var(--space);
    z-index: 999999999;
    pointer-events: none;
  }

  .progress-bar {
    height: 100%;
    background-color: var(--color-accent, #ff3e00);
    box-shadow: var(--shadow);
    transition: width var(--transition);
  }
</style>
