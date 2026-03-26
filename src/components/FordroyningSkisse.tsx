export default function FordroyningSkisse() {
  return (
    <div
      style={{
        backgroundColor: "var(--color-surface-lowest)",
        borderRadius: "1.5rem",
        padding: "1.5rem",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <p className="section-label" style={{ marginBottom: "1rem" }}>
        Prinsippskisse: fordrøyningsmagasin (tverrsnitt)
      </p>
      <svg
        viewBox="0 0 600 260"
        width="100%"
        style={{ display: "block" }}
        aria-label="Prinsippskisse fordrøyningsmagasin"
      >
        {/* ── Ground surface ── */}
        <rect x="0" y="0" width="600" height="55" fill="#f0f4f8" />
        <line x1="0" y1="55" x2="600" y2="55" stroke="#6d7a77" strokeWidth="2" />
        <text x="300" y="32" textAnchor="middle" fontSize="10" fill="#6d7a77" fontFamily="Manrope, sans-serif" fontWeight="600">
          Terreng / bakkenivå
        </text>

        {/* ── Excavation fill (soil) ── */}
        <polygon points="90,55 140,200 460,200 510,55" fill="#e8dcc8" opacity="0.6" />

        {/* ── Water / storage volume ── */}
        <polygon points="116,140 140,200 460,200 484,140" fill="#b3e0f2" opacity="0.7" />

        {/* ── Basin walls (concrete/liner) ── */}
        {/* Left wall */}
        <line x1="90" y1="55" x2="140" y2="200" stroke="#3d4947" strokeWidth="3" strokeLinecap="round" />
        {/* Right wall */}
        <line x1="510" y1="55" x2="460" y2="200" stroke="#3d4947" strokeWidth="3" strokeLinecap="round" />
        {/* Bottom */}
        <line x1="140" y1="200" x2="460" y2="200" stroke="#3d4947" strokeWidth="3" strokeLinecap="round" />

        {/* ── Water level (dashed) ── */}
        <line x1="116" y1="140" x2="484" y2="140" stroke="#0277bd" strokeWidth="1.5" strokeDasharray="6 4" />
        <text x="490" y="144" fontSize="9" fill="#0277bd" fontFamily="Manrope, sans-serif" fontWeight="600">
          HRV
        </text>
        <text x="490" y="155" fontSize="8" fill="#0277bd" fontFamily="Manrope, sans-serif">
          (høyeste regulerte
        </text>
        <text x="490" y="165" fontSize="8" fill="#0277bd" fontFamily="Manrope, sans-serif">
          vannstand)
        </text>

        {/* ── Inlet pipe (left) ── */}
        <line x1="0" y1="108" x2="110" y2="108" stroke="#3d4947" strokeWidth="8" strokeLinecap="round" />
        <line x1="0" y1="108" x2="110" y2="108" stroke="#aecbcc" strokeWidth="5" />
        <polygon points="108,102 128,108 108,114" fill="#3d4947" />
        <text x="10" y="96" fontSize="10" fill="#3d4947" fontFamily="Manrope, sans-serif" fontWeight="700">Innløp</text>
        <text x="10" y="107" fontSize="9" fill="#6d7a77" fontFamily="Manrope, sans-serif">(Q_dim)</text>

        {/* ── Outlet weir (right) ── */}
        {/* Weir wall */}
        <rect x="430" y="140" width="8" height="60" fill="#3d4947" />
        {/* Outlet pipe below weir */}
        <line x1="440" y1="185" x2="600" y2="185" stroke="#3d4947" strokeWidth="8" strokeLinecap="round" />
        <line x1="440" y1="185" x2="600" y2="185" stroke="#aecbcc" strokeWidth="5" />
        <text x="540" y="174" fontSize="10" fill="#3d4947" fontFamily="Manrope, sans-serif" fontWeight="700">Utløp</text>
        <text x="527" y="184" fontSize="9" fill="#6d7a77" fontFamily="Manrope, sans-serif">(kontrollert)</text>

        {/* ── Storage volume label ── */}
        <text x="290" y="175" textAnchor="middle" fontSize="11" fill="#01579b" fontFamily="Manrope, sans-serif" fontWeight="700">
          Lagringsvolum
        </text>
        <text x="290" y="189" textAnchor="middle" fontSize="10" fill="#0277bd" fontFamily="Manrope, sans-serif">
          V = Q_inn · t − Q_ut · t
        </text>

        {/* ── Overflow indicator (top of weir) ── */}
        <path d="M 425 140 Q 434 132 443 140" stroke="#e65100" strokeWidth="1.5" fill="none" />
        <text x="350" y="128" fontSize="9" fill="#e65100" fontFamily="Manrope, sans-serif">
          Overflod (overflow weir)
        </text>
        <line x1="420" y1="132" x2="410" y2="128" stroke="#e65100" strokeWidth="1" />
      </svg>
      <p style={{ fontSize: "0.75rem", color: "var(--color-outline)", marginTop: "0.75rem", textAlign: "center" }}>
        Figur: Forenklet prinsippskisse. HRV = høyeste regulerte vannstand.
      </p>
    </div>
  );
}
