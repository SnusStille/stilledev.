import React, { useState } from "react";
import ActiveTheoryCanvas from "./components/ActiveTheoryCanvas";
import UIOverlay from "./components/UIOverlay";
import DDWXSignature from "./components/DDWXSignature";

export const App: React.FC = () => {
  const [engineReady, setEngineReady] = useState<boolean>(false);

  return (
    <div
      id="ActiveTheoryApp"
      style={{
        position: "relative",
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
        background: "#000000",
      }}
    >
      {/* Authentic WebGL Engine Stage */}
      <ActiveTheoryCanvas onEngineReady={() => setEngineReady(true)} />

      {/* React Interactive DOM Overlays */}
      <UIOverlay />

      {/* DDW-X Engineering Signature Badge */}
      <DDWXSignature />
    </div>
  );
};

export default App;
