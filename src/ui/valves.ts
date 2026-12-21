import type { ValveStyle } from '../audio/tubaData';

/**
 * Shared tap-target coordinates so switching between Piston and Rotary keeps
 * fingers in essentially the same position.
 */
const VALVE_XS = [112, 238, 364, 490] as const;
/** Subtle ergonomic stagger for 4th valve, identical for both styles */
const VALVE_Y_OFFSETS = [0, 0, 0, 12] as const;

/**
 * Clean wireframe / technical line-art 4-piston view (3/4 overhead angle):
 * - Large finger button sits higher up (center y = 96)
 * - Silver stem & felt ring appear directly BELOW the button
 * - Screw cap & cylindrical casing sit underneath
 * - Pressing moves the button DOWN (+16px), retracting stem into cap
 */
export function renderPistonValves(): string {
  const valvesMarkup = VALVE_XS.map((x, idx) => {
    const label = idx + 1;
    const yOffset = VALVE_Y_OFFSETS[idx];
    const clipId = `piston-stem-clip-${idx}`;
    return `
      <g class="valve-unit piston-unit" data-valve="${idx}" transform="translate(${x}, ${yOffset})">
        <defs>
          <clipPath id="${clipId}">
            <rect x="-54" y="40" width="108" height="106" />
          </clipPath>
        </defs>

        <!-- Vertical casing wireframe descending below the cap -->
        <g class="wf-casing">
          <path d="M -36 148 L -36 218 A 36 11 0 0 0 36 218 L 36 148" class="wf-line-dim" />
          <path d="M -36 204 A 36 11 0 0 0 36 204" class="wf-line-faint" />
          <ellipse cx="0" cy="218" rx="36" ry="11" class="wf-line-faint" />
        </g>

        <!-- Fixed top screw cap -->
        <g class="piston-cap-base">
          <path d="M -41 138 L -41 151 A 41 16 0 0 0 41 151 L 41 138" class="wf-fill-surface wf-line" />
          <ellipse cx="0" cy="138" rx="41" ry="16" class="wf-fill-base wf-line" />
          <ellipse cx="0" cy="138" rx="17" ry="6.8" class="wf-fill-bore wf-line-accent-dim" />
        </g>

        <!-- Moving piston assembly: stem BELOW button, clipped at bore opening -->
        <g clip-path="url(#${clipId})">
          <g class="piston-moving">
            <!-- Stem entering bore -->
            <rect x="-9" y="102" width="18" height="44" class="wf-fill-stem wf-line" />
            <line x1="-3" y1="104" x2="-3" y2="144" class="wf-line-faint" />
            <!-- Felt ring -->
            <ellipse cx="0" cy="121" rx="15" ry="5" class="wf-fill-surface wf-line-dim" />

            <!-- Large round finger button -->
            <g transform="translate(0, 96)">
              <path d="M -44 0 L -44 10 A 44 26 0 0 0 44 10 L 44 0" class="wf-fill-surface wf-line-button" />
              <ellipse cx="0" cy="0" rx="44" ry="26" class="wf-fill-button wf-line-button" />
              <ellipse cx="0" cy="0" rx="35" ry="20" class="wf-line-inner" />
              <text
                x="0"
                y="6"
                text-anchor="middle"
                class="valve-number-text piston-number"
              >${label}</text>
            </g>
          </g>
        </g>

        <!-- Index label below -->
        <text x="0" y="252" text-anchor="middle" class="valve-caption">0${label}</text>

        <!-- Unified generous touch target -->
        <rect class="valve-hit" data-valve="${idx}" x="-56" y="42" width="112" height="218" rx="16" fill="transparent" />
      </g>
    `;
  }).join('');

  return `
    <svg class="valves-svg valves-piston" viewBox="0 0 600 268" role="group" aria-label="4ピストンバルブ">
      <!-- Technical horizontal axis & tubing lines -->
      <line x1="36" y1="176" x2="564" y2="176" class="wf-line-faint" stroke-dasharray="4 4" />
      <rect x="48" y="164" width="504" height="24" rx="12" class="wf-line-faint" fill="none" />
      <line x1="48" y1="149" x2="552" y2="149" class="wf-line-faint" />
      ${valvesMarkup}
    </svg>
  `;
}

/**
 * Clean wireframe / technical line-art 4-rotary view:
 * - Upper side: rotor housing circle & rotating spindle crosshair
 * - Lower side: ergonomic flat paddle lever outlines
 */
export function renderRotaryValves(): string {
  const valvesMarkup = VALVE_XS.map((x, idx) => {
    const label = idx + 1;
    const yOffset = VALVE_Y_OFFSETS[idx];
    return `
      <g class="valve-unit rotary-unit" data-valve="${idx}" transform="translate(${x}, ${yOffset})">
        <!-- Upper rotor housing wireframe -->
        <g class="wf-casing">
          <path d="M -39 60 L -39 72 A 39 21 0 0 0 39 72 L 39 60" class="wf-fill-surface wf-line-dim" />
          <ellipse cx="0" cy="60" rx="39" ry="21" class="wf-fill-base wf-line" />
          <ellipse cx="0" cy="60" rx="26" ry="14" class="wf-line-faint" fill="none" />
        </g>

        <!-- Rotating spindle cap (stays centered inside rotor) -->
        <g class="rotor-spinner" style="transform-origin: 0px 60px;">
          <line x1="0" y1="60" x2="0" y2="41" class="wf-line-accent" />
          <circle cx="0" cy="60" r="8.5" class="wf-fill-button wf-line" />
          <line x1="-5" y1="60" x2="5" y2="60" class="wf-line" />
        </g>

        <!-- Moving linkage bar & paddle lever -->
        <g class="rotor-paddle">
          <rect x="-4" y="75" width="8" height="27" rx="2" class="wf-fill-stem wf-line-dim" />
          <circle cx="0" cy="102" r="4" class="wf-fill-base wf-line" />
          <rect x="-39" y="114" width="78" height="78" rx="20" class="wf-fill-surface wf-line-faint" />
          <rect x="-39" y="108" width="78" height="76" rx="20" class="wf-fill-button wf-line-button" />
          <rect x="-30" y="117" width="60" height="58" rx="14" class="wf-line-inner" fill="none" />
          <line x1="-14" y1="162" x2="14" y2="162" class="wf-line-faint" />
          <line x1="-14" y1="168" x2="14" y2="168" class="wf-line-faint" />
          <text
            x="0"
            y="148"
            text-anchor="middle"
            class="valve-number-text rotor-number"
          >${label}</text>
        </g>

        <!-- Index label below -->
        <text x="0" y="252" text-anchor="middle" class="valve-caption">0${label}</text>

        <!-- Unified generous touch target -->
        <rect class="valve-hit" data-valve="${idx}" x="-56" y="42" width="112" height="218" rx="16" fill="transparent" />
      </g>
    `;
  }).join('');

  return `
    <svg class="valves-svg valves-rotary" viewBox="0 0 600 268" role="group" aria-label="4ロータリーバルブ">
      <!-- Technical horizontal axis & pivot bar -->
      <line x1="36" y1="60" x2="564" y2="60" class="wf-line-faint" stroke-dasharray="4 4" />
      <rect x="48" y="99" width="504" height="6" rx="3" class="wf-line-faint" fill="none" />
      ${valvesMarkup}
    </svg>
  `;
}

export function renderValvesMarkup(style: ValveStyle): string {
  return style === 'piston' ? renderPistonValves() : renderRotaryValves();
}
