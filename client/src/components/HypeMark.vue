<script setup>
/** AXA HyPE text mark. Size follows the font-size of the parent so the splash and header logos are identical apart from scale. */
</script>

<template>
  <span class="hype-mark" aria-hidden="true">
    <span class="hm-axa">AXA</span>
    <span class="hm-hype">HyPE</span>
  </span>
</template>

<style scoped>
.hype-mark { width: 2.6em; height: 2.6em; border-radius: .32em; display: inline-flex; flex-direction: column; align-items: center; justify-content: center; gap: .04em; background: linear-gradient(145deg, #ffffff, #e3e8ff); color: #00008f; line-height: 1; box-sizing: border-box; }
.hm-axa { font-size: .5em; font-weight: 800; letter-spacing: .28em; text-indent: .28em; }
.hm-hype { font-size: .86em; font-weight: 800; letter-spacing: -.02em; }
</style>
