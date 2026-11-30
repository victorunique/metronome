import { PATTERNS, type Subdivision } from '../model';
/** Vector notation uses the selected beat unit, not platform-dependent emoji. */
export function PatternNotation({ pattern, denominator }: { pattern: Subdivision; denominator: number }) {
  const steps = PATTERNS[pattern];
  const triplet = pattern.startsWith('triplets');
  return (
    <svg className="pattern-notation" viewBox="0 0 144 64" aria-hidden="true">
      {steps.map((step, i) => {
        const x = 18 + i * (108 / Math.max(1, steps.length - 1));
        const duration = (steps[i + 1]?.offset ?? 1) - step.offset;
        const dotted = duration === 0.75;
        const value = denominator / (dotted ? duration / 1.5 : triplet ? 0.5 : duration);
        const beams = Math.max(0, Math.round(Math.log2(value / 4)));
        return (
          <g key={i} transform={`translate(${steps.length === 1 ? 58 : x} 0)`}>
            {step.audible ? (
              <>
                <ellipse
                  cx="0"
                  cy="43"
                  rx="6"
                  ry="4"
                  transform="rotate(-20 0 43)"
                  fill={value <= 2 ? 'none' : 'currentColor'}
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <path d="M5 42V15" fill="none" stroke="currentColor" strokeWidth="2" />
                {Array.from({ length: beams }, (_, j) => (
                  <path
                    key={j}
                    d={`M5 ${16 + j * 6}q12 3 8 12`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                ))}
                {dotted && <circle cx="13" cy="42" r="2" />}
              </>
            ) : (
              <g fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m-3 24 7 8-7 7 7 9" />
                {Array.from({ length: Math.max(1, beams) }, (_, j) => (
                  <circle key={j} cx="-2" cy={23 + j * 5} r="2" />
                ))}
              </g>
            )}
          </g>
        );
      })}
      {triplet && (
        <>
          <path d="M16 11V6H61M83 6H132V11" fill="none" stroke="currentColor" />
          <text x="72" y="11" textAnchor="middle" fontSize="13">
            3
          </text>
        </>
      )}
    </svg>
  );
}
