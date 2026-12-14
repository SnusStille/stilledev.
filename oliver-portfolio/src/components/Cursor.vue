<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";
import { lerp } from "../utils/math";
import ArrowRightLong from "./icons/ArrowRightLong.vue";
import { path, projectId } from "../composables/useRouteObserver";
import { raycast } from "../three/utils/raycast";

type CursorType = "circle-black" | "arrow" | "arrow-external" | "circle-white";

const cursorWrapperRef = ref<HTMLElement | null>(null);
const cursorScaleRef = ref<HTMLElement | null>(null);
const cursorType = ref<CursorType | null>(null);
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const lerpSpeed = 0.1;

let mouseX = 0;
let mouseY = 0;
let currentX = 0;
let currentY = 0;
let visible = false;
let hoveringObject = false;
let detectedType: CursorType | null = null;
let lastTarget: Element | null = null;
let frame = 0;
let targetCheckFrame = 0;
let unsubscribeRaycast: (() => void) | null = null;

const writeTransform = () => {
  if (cursorWrapperRef.value) {
    cursorWrapperRef.value.style.transform = `translate(${currentX}px, ${currentY}px)`;
  }
};
const writeScale = () => {
  if (cursorScaleRef.value) cursorScaleRef.value.style.transform = `scale(${visible ? 1 : 0})`;
};

// Only animate while the cursor is catching up with the pointer. Once it is
// settled, there is no per-frame Vue/DOM work until the next input event.
const animate = () => {
  frame = 0;
  if (document.hidden) return;
  currentX = lerp(currentX, mouseX, lerpSpeed);
  currentY = lerp(currentY, mouseY, lerpSpeed);
  if (Math.abs(mouseX - currentX) < 0.1) currentX = mouseX;
  if (Math.abs(mouseY - currentY) < 0.1) currentY = mouseY;
  writeTransform();
  if (visible && (currentX !== mouseX || currentY !== mouseY)) wake();
};
function wake() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(animate);
}

const syncState = () => {
  const nextType: CursorType | null = hoveringObject ? "circle-black" : detectedType;
  const nextVisible = nextType !== null;
  if (nextVisible && !visible) {
    currentX = mouseX;
    currentY = mouseY;
    writeTransform();
  }
  const visibilityChanged = visible !== nextVisible;
  visible = nextVisible;
  if (cursorType.value !== nextType) cursorType.value = nextType;
  if (visibilityChanged) writeScale();
  if (visible) wake();
};

const checkIfHasCursorAttribute = (element: Element | null): CursorType | null => {
  const owner = element?.closest("[data-cursor]");
  if (!(owner instanceof HTMLElement)) return null;
  const cursor = owner.dataset.cursor;
  return cursor === "circle-black" || cursor === "arrow" || cursor === "arrow-external" || cursor === "circle-white"
    ? cursor
    : null;
};

const handleMouseMove = (event: MouseEvent) => {
  mouseX = event.clientX;
  mouseY = event.clientY;
  const target = event.target as Element | null;
  if (target !== lastTarget) {
    lastTarget = target;
    detectedType = checkIfHasCursorAttribute(target);
  }
  syncState();
};

// Scrolling can move a data-cursor target under a stationary pointer.
const checkPointerTarget = () => {
  targetCheckFrame = 0;
  if (document.hidden) return;
  const target = document.elementFromPoint(mouseX, mouseY);
  lastTarget = target;
  detectedType = checkIfHasCursorAttribute(target);
  syncState();
};
const scheduleTargetCheck = () => {
  if (!targetCheckFrame) targetCheckFrame = requestAnimationFrame(checkPointerTarget);
};
const onVisibility = () => {
  if (document.hidden) {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(targetCheckFrame);
    frame = 0;
    targetCheckFrame = 0;
  } else {
    scheduleTargetCheck();
    wake();
  }
};

onMounted(() => {
  if (!finePointer.matches) return;
  mouseX = window.innerWidth / 2;
  mouseY = window.innerHeight / 2;
  currentX = mouseX;
  currentY = mouseY;
  writeTransform();
  writeScale();

  unsubscribeRaycast = raycast.subscribe(box => {
    hoveringObject = Boolean(box);
    syncState();
  });
  window.addEventListener("mousemove", handleMouseMove, { passive: true });
  window.addEventListener("scroll", scheduleTargetCheck, { passive: true });
  window.addEventListener("resize", scheduleTargetCheck, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
});

watch(
  () => path.value,
  () => {
    visible = false;
    cursorType.value = null;
    lastTarget = null;
    writeScale();
    scheduleTargetCheck();
  },
);

onUnmounted(() => {
  cancelAnimationFrame(frame);
  cancelAnimationFrame(targetCheckFrame);
  unsubscribeRaycast?.();
  window.removeEventListener("mousemove", handleMouseMove);
  window.removeEventListener("scroll", scheduleTargetCheck);
  window.removeEventListener("resize", scheduleTargetCheck);
  document.removeEventListener("visibilitychange", onVisibility);
});
</script>

<template>
  <div ref="cursorWrapperRef" class="cursor-wrapper" :class="{ [`project-${projectId}`]: projectId !== null }">
    <div ref="cursorScaleRef" class="cursor-scale">
      <div class="cursor cursor-circle-black" :class="{ 'cursor-active': cursorType === 'circle-black' }" />
      <div class="cursor cursor-circle-white" :class="{ 'cursor-active': cursorType === 'circle-white' }" />
      <div class="cursor cursor-arrow" :class="{ 'cursor-active': cursorType === 'arrow' }">
        <ArrowRightLong class="cursor-arrow-icon" />
      </div>
      <div class="cursor cursor-arrow-external" :class="{ 'cursor-active': cursorType === 'arrow-external' }">
        <ArrowRightLong class="cursor-arrow-external-icon" />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.cursor-wrapper {
  position: fixed;
  top: 0;
  left: 0;
  pointer-events: none;
  z-index: 9999;
  will-change: transform;
  display: none;

  // Hide cursor on touch devices
  @include mixins.hover {
    display: block;
  }
}

.cursor-scale {
  position: relative;
  transform-origin: center;
  will-change: transform;
  transition: transform 0.1s ease-in-out;
}

.cursor {
  position: absolute;
  top: 0;
  left: 0;
  transform: translate(-50%, -50%);
  opacity: 0;
  transition: opacity 0.1s ease-in-out;

  &-active {
    opacity: 1;
  }

  &-circle-black {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    border: 4px solid var(--color-text-400);
  }

  &-circle-white {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    border: 4px solid var(--color-white-400);
  }

  &-arrow {
    width: 54px;
    height: 54px;
    transition:
      background-color 0.1s ease-in-out,
      opacity 0.1s ease-in-out;
    background-color: var(--color-accent-400, var(--color-orange-400));
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    //border: var(--stroke-md) solid var(--color-white-400);

    &-icon {
      color: var(--color-accent-text-400, var(--color-white-400));
      --icon-color: var(--color-accent-text-400, var(--color-white-400));
      width: 24px;
    }
  }

  &-arrow-external {
    width: 54px;
    height: 54px;
    transition:
      background-color 0.1s ease-in-out,
      opacity 0.1s ease-in-out;
    background-color: var(--color-accent-400, var(--color-orange-400));
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    //border: var(--stroke-md) solid var(--color-white-400);

    &-icon {
      color: var(--color-accent-text-400, var(--color-white-400));
      --icon-color: var(--color-accent-text-400, var(--color-white-400));
      width: 24px;
      transform: rotate(-45deg);
    }
  }
}
</style>
