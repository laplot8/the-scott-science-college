export function AcademicGraphic() {
  return (
    <div
      className="academic-graphic"
      aria-label="Abstract illustration of intersecting paths and scientific discovery"
      role="img"
    >
      <svg viewBox="0 0 540 480" fill="none" aria-hidden="true">
        <path d="M-50 340 560 0M-30 440 590 95" stroke="#b4c9d8" />
        <circle cx="305" cy="180" r="121" stroke="#718fa6" />
        <circle cx="305" cy="180" r="85" stroke="#718fa6" />
        <ellipse
          cx="305"
          cy="180"
          rx="165"
          ry="48"
          transform="rotate(-35 305 180)"
          stroke="var(--blue)"
          strokeWidth="1.5"
        />
        <ellipse
          cx="305"
          cy="180"
          rx="165"
          ry="48"
          transform="rotate(35 305 180)"
          stroke="var(--blue)"
          strokeWidth="1.5"
        />
        <circle cx="305" cy="180" r="12" fill="var(--blue)" />
        <circle cx="442" cy="99" r="7" fill="var(--navy)" />
        <path d="M65 58h35M82.5 40.5v35M440 290h35M457.5 272.5v35" stroke="#718fa6" />
        <path d="M70 96h150M70 104h100" stroke="#b4c9d8" />
      </svg>
      <div className="graphic-title">
        A world of
        <br />
        possibility.
      </div>
      <div className="graphic-caption">
        <span>Curiosity · Discovery</span>
        <span>Scott</span>
      </div>
    </div>
  );
}
