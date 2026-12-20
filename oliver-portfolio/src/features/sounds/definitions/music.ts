// The ambient track is owned by the shared HTML player. Howler only plays effects.
declare global {
  interface Window {
    StilledevMusic?: {
      toggle(): void;
      play(): Promise<void>;
      isPlaying(): boolean;
      pulse(): number;
      setEnvironment(name: string, active: boolean): void;
    };
  }
}
export const transport = () => window.StilledevMusic;
