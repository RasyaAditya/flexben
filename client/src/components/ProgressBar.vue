<script setup>
defineProps({ percent: { type: Number, default: 0 }, label: { type: String, default: 'Limit terpakai' } });
</script>

<template>
  <div class="bar" role="progressbar" :aria-label="label" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="percent">
    <div class="bar-fill" :style="{ width: `${Math.max(0, Math.min(100, percent))}%` }" />
  </div>
</template>

<style scoped>
.bar { height: 10px; border-radius: 999px; background: rgba(255, 255, 255, .22); overflow: hidden; }
.bar-fill { height: 100%; border-radius: inherit; background: #fff; transition: width .5s ease; }
</style>
