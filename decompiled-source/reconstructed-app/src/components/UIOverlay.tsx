import React, { useState } from "react";

export const UIOverlay: React.FC = () => {
  const [activeSection, setActiveSection] = useState<
    "work" | "about" | "contact" | "none"
  >("none");
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);

  const toggleSound = () => {
    setSoundEnabled(!soundEnabled);
    if ((window as any).Sound) {
      if (!soundEnabled) {
        (window as any).Sound.unmute?.();
      } else {
        (window as any).Sound.mute?.();
      }
    }
  };

  const navigateScene = (sceneName: string) => {
    console.log(`[UIOverlay] Navigating to scene: ${sceneName}`);
    if ((window as any).Container?.instance?.()?.goto) {
      (window as any).Container.instance().goto(sceneName);
    }
  };

  return (
    <div
      id="ActiveTheoryUIOverlay"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 10,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "30px 40px",
        fontFamily: "'nbarchitekt', sans-serif",
        color: "#ffffff",
      }}
    >
      {/* Top Header Bar */}
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          pointerEvents: "auto",
        }}
      >
        <div
          onClick={() => navigateScene("home")}
          style={{
            cursor: "pointer",
            fontSize: "14px",
            letterSpacing: "3px",
            fontWeight: 700,
            textTransform: "uppercase",
          }}
        >
          ACTIVE THEORY
        </div>

        <nav style={{ display: "flex", gap: "35px", alignItems: "center" }}>
          {(["work", "about", "contact"] as const).map((section) => (
            <button
              key={section}
              onClick={() => {
                setActiveSection(activeSection === section ? "none" : section);
                navigateScene(section);
              }}
              style={{
                background: "none",
                border: "none",
                color: activeSection === section ? "#00ffff" : "#ffffff",
                fontFamily: "'nbarchitekt', sans-serif",
                fontSize: "11px",
                letterSpacing: "2px",
                textTransform: "uppercase",
                cursor: "pointer",
                transition: "color 0.2s ease",
              }}
            >
              {section}
            </button>
          ))}

          <button
            onClick={toggleSound}
            style={{
              background: "none",
              border: "1px solid rgba(255, 255, 255, 0.2)",
              borderRadius: "20px",
              padding: "6px 14px",
              color: soundEnabled ? "#00ffff" : "rgba(255, 255, 255, 0.6)",
              fontFamily: "'nbarchitekt', sans-serif",
              fontSize: "10px",
              letterSpacing: "1.5px",
              textTransform: "uppercase",
              cursor: "pointer",
              transition: "all 0.2s ease",
            }}
          >
            {soundEnabled ? "SOUND ON" : "SOUND OFF"}
          </button>
        </nav>
      </header>

      {/* Bottom Scene Indicator & HUD */}
      <footer
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          pointerEvents: "auto",
          fontSize: "10px",
          letterSpacing: "1.5px",
          color: "rgba(255, 255, 255, 0.5)",
        }}
      >
        <div>
          <div>WEBGL2 / GPGPU PARTICLES / ZERO-GC ENGINE</div>
          <div style={{ marginTop: "4px", color: "rgba(255, 255, 255, 0.3)" }}>
            RECONSTRUCTED ARCHITECTURE · 100% ENGINE FIDELITY
          </div>
        </div>

        <div style={{ display: "flex", gap: "20px" }}>
          <span
            onClick={() => navigateScene("tree_room")}
            style={{ cursor: "pointer", hover: { color: "#ffffff" } } as any}
          >
            [ TREE ROOM ]
          </span>
          <span
            onClick={() => navigateScene("work")}
            style={{ cursor: "pointer" }}
          >
            [ WORK REEL ]
          </span>
          <span
            onClick={() => navigateScene("home")}
            style={{ cursor: "pointer" }}
          >
            [ AT_LOGO 3D ]
          </span>
        </div>
      </footer>
    </div>
  );
};

export default UIOverlay;
