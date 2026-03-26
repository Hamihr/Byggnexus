export default function TreTrinnsPyramide() {
  // Triangle: apex=(250,22), base=(78,282)–(422,282)
  // Division at y≈109 (1/3) and y≈196 (2/3)
  // x_left(y) = 250 - 172*(y-22)/260, x_right(y) = 250 + 172*(y-22)/260
  // y=109: t=87/260=0.335 → xl=192, xr=308
  // y=196: t=174/260=0.669 → xl=135, xr=365

  return (
    <div
      style={{
        backgroundColor: "var(--color-surface-lowest)",
        borderRadius: "1.5rem",
        padding: "1.5rem",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <p
        className="section-label"
        style={{ marginBottom: "1rem", textAlign: "center" }}
      >
        3-trinns strategi for lokal overvannshåndtering
      </p>
      <svg
        viewBox="0 0 500 340"
        width="100%"
        style={{ display: "block", maxWidth: "480px", margin: "0 auto" }}
        aria-label="3-trinns strategi pyramide"
      >
        {/* Band 3 top — Flomvei */}
        <polygon points="250,22 308,109 192,109" fill="#ffcdd2" />
        {/* Band 2 middle — Fordrøyning */}
        <polygon points="192,109 308,109 365,196 135,196" fill="#fff3e0" />
        {/* Band 1 bottom — Infiltrasjon */}
        <polygon points="135,196 365,196 422,282 78,282" fill="#c2ebe3" />

        {/* Outer border */}
        <polyline
          points="250,22 422,282 78,282 250,22"
          fill="none"
          stroke="#bcc9c6"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Band dividers */}
        <line x1="192" y1="109" x2="308" y2="109" stroke="#bcc9c6" strokeWidth="1" />
        <line x1="135" y1="196" x2="365" y2="196" stroke="#bcc9c6" strokeWidth="1" />

        {/* Text — Trinn 3 */}
        <text
          x="250" y="70"
          textAnchor="middle"
          fontSize="12"
          fontWeight="800"
          fill="#b71c1c"
          fontFamily="Manrope, sans-serif"
        >
          Trinn 3: Flomvei
        </text>
        <text
          x="250" y="88"
          textAnchor="middle"
          fontSize="10"
          fill="#c62828"
          fontFamily="Manrope, sans-serif"
        >
          Ekstremregn · 100-årsregn
        </text>

        {/* Text — Trinn 2 */}
        <text
          x="250" y="144"
          textAnchor="middle"
          fontSize="12"
          fontWeight="800"
          fill="#bf360c"
          fontFamily="Manrope, sans-serif"
        >
          Trinn 2: Fordrøyning
        </text>
        <text
          x="250" y="162"
          textAnchor="middle"
          fontSize="10"
          fill="#e65100"
          fontFamily="Manrope, sans-serif"
        >
          Middels regn · 20-årsregn
        </text>

        {/* Text — Trinn 1 */}
        <text
          x="250" y="228"
          textAnchor="middle"
          fontSize="12"
          fontWeight="800"
          fill="#004d40"
          fontFamily="Manrope, sans-serif"
        >
          Trinn 1: Infiltrasjon
        </text>
        <text
          x="250" y="246"
          textAnchor="middle"
          fontSize="10"
          fill="#00695c"
          fontFamily="Manrope, sans-serif"
        >
          Småregn · 2–5-årsregn
        </text>

        {/* Side labels */}
        <text
          x="18" y="266"
          fontSize="9"
          fill="#6d7a77"
          fontFamily="Manrope, sans-serif"
          transform="rotate(-55 18 266)"
        >
          Økt hyppighet
        </text>
        <text
          x="455" y="80"
          fontSize="9"
          fill="#6d7a77"
          fontFamily="Manrope, sans-serif"
          transform="rotate(55 455 80)"
        >
          Økt intensitet
        </text>
      </svg>

      {/* Legend */}
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          gap: "1.5rem",
          marginTop: "1rem",
          flexWrap: "wrap",
        }}
      >
        {[
          { color: "#c2ebe3", label: "Infiltrasjon (trinn 1)" },
          { color: "#fff3e0", label: "Fordrøyning (trinn 2)" },
          { color: "#ffcdd2", label: "Flomvei (trinn 3)" },
        ].map(({ color, label }) => (
          <div key={label} style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
            <div
              style={{
                width: "0.875rem",
                height: "0.875rem",
                borderRadius: "0.25rem",
                backgroundColor: color,
                flexShrink: 0,
              }}
            />
            <span style={{ fontSize: "0.75rem", color: "var(--color-on-surface-variant)" }}>
              {label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
