import React, { useEffect, useRef } from "react";

interface ActiveTheoryCanvasProps {
  onEngineReady?: () => void;
}

export const ActiveTheoryCanvas: React.FC<ActiveTheoryCanvasProps> = ({
  onEngineReady,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef<boolean>(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    console.log(
      "[ActiveTheoryCanvas] Mounting authentic WebGL canvas container...",
    );

    // Boot ActiveTheory Hydra / WebGL2 Engine
    import("../engine")
      .then(({ initActiveTheoryEngine }) =>
        initActiveTheoryEngine({
          env: "production",
          enableDebug: false,
        }),
      )
      .then(() => {
        console.log(
          "[ActiveTheoryCanvas] ActiveTheory Engine booted successfully.",
        );
        onEngineReady?.();
      })
      .catch((err) => {
        console.error("[ActiveTheoryCanvas] Error initializing engine:", err);
      });

    const handleResize = () => {
      if ((window as any).Hydra?.Events) {
        (window as any).Hydra.Events.emit("resize");
      }
    };

    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, [onEngineReady]);

  return (
    <div
      id="ActiveTheoryStageContainer"
      ref={containerRef}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        overflow: "hidden",
        pointerEvents: "auto",
        zIndex: 1,
      }}
    />
  );
};

export default ActiveTheoryCanvas;
