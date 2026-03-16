export const containerStyle: React.CSSProperties = {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100vw",
    height: "100vh",
};

export const canvasStyle: React.CSSProperties = {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100vw",
    height: "100vh",
    zIndex: 0, /* Lower layer */
};

/* Panel on top */
export const panelStyle: React.CSSProperties = {
    position: "absolute",
    top: "10px",
    left: "10px",
    background: "rgba(200, 200, 200, 0.7)",
    padding: "6px",
    borderRadius: "6px",
    boxShadow: "0 4px 8px rgba(20,20,20,0.2)",
    zIndex: 1, /* Higher layer */
};