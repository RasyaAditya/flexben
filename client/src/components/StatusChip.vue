<script setup>
import { statusTone } from '../format.js';
defineProps({ status: { type: String, required: true }, label: { type: String, required: true } });
</script>

<template>
  <span class="chip" :class="`chip-${statusTone(status)}`"><span class="dot" />{{ label }}</span>
</template>
