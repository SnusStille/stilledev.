import { Howl } from "howler";


import trackAbout from "../../../assets/music/ambient-pads.ogg";

import type { MusicTrack } from "../types";

export const musicTracks = {
  luci: new Howl({ src: ["/assets/music/tropic-love.mp3", "/assets/music/stilledev-after-hours.mp3"], loop: true, volume: 0, preload: false }),
  about: new Howl({ src: [trackAbout, "/assets/music/oliver-ambient-pads.mp3"], loop: true, volume: 0, preload: false }),
} as const;

export const BASE_VOLUMES = {
  luci: 0.2,
  about: 0.3,
} as const satisfies Record<MusicTrack, number>;
