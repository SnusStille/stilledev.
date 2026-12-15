<template>
  <img class="logo" :src="mark" alt="Stilledev" width="56" />
</template>

<script setup lang="ts">
// The mark lives in assets/meta so the studio, the Labs header and the
// generated favicons all read the same file. It used to be a <use> pointing
// at a sprite symbol that no longer exists in the document, which rendered an
// empty box.
const mark = "/assets/meta/stilledev.svg?v=8";
</script>

<style scoped lang="scss">
.logo {
  display: block;
  width: 56px;
  height: auto;
  flex: none;
}
</style>
