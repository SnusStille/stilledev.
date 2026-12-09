import React from "react";

export const DDWXSignature: React.FC = () => {
  const openContact = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const contactLink = document.querySelector<HTMLElement>(
      '[aria-label="Contact"]',
    );
    if (contactLink) {
      contactLink.click();
      return;
    }
    const contactButton = Array.from(
      document.querySelectorAll<HTMLButtonElement>(
        "#ActiveTheoryUIOverlay button",
      ),
    ).find((button) => button.textContent?.trim().toLowerCase() === "contact");
    contactButton?.click();
  };

  return (
    <a
      href="#"
      onClick={openContact}
      style={{
        position: "fixed",
        bottom: "15px",
        right: "20px",
        zIndex: 999999,
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        fontFamily: "'nbarchitekt', sans-serif",
        fontSize: "10px",
        color: "rgba(230, 245, 243, 0.62)",
        textDecoration: "none",
        letterSpacing: 0,
        textTransform: "uppercase",
        pointerEvents: "auto",
        background: "rgba(5, 10, 11, 0.72)",
        border: "1px solid rgba(134, 237, 224, 0.32)",
        padding: "7px 10px",
        borderRadius: "999px",
        backdropFilter: "blur(8px)",
        transition: "color 0.2s ease, background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.color = "#ffffff";
        e.currentTarget.style.borderColor = "rgba(134, 237, 224, 0.62)";
        e.currentTarget.style.background = "rgba(5, 10, 11, 0.88)";
        e.currentTarget.style.boxShadow = "0 0 16px rgba(83, 238, 216, 0.12)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.color = "rgba(230, 245, 243, 0.62)";
        e.currentTarget.style.borderColor = "rgba(134, 237, 224, 0.32)";
        e.currentTarget.style.background = "rgba(5, 10, 11, 0.72)";
        e.currentTarget.style.boxShadow = "none";
      }}
    >
      <span>developed by</span>
      <strong style={{ color: "rgba(183, 255, 244, 0.92)", fontWeight: 700 }}>
        stilledev
      </strong>
    </a>
  );
};

export default DDWXSignature;
