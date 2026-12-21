import type { ValveStyle } from '../audio/tubaData';

/**
 * Shared tap-target coordinates packed edge-to-edge to maximize physical
 * button size on 6.7-inch phones in landscape.
 */
const VALVE_XS = [76, 225, 375, 524] as const;
/** Subtle ergonomic stagger for 4th valve, identical for both styles */
const VALVE_Y_OFFSETS = [0, 0, 0, 10] as const;

/**
 * Clean wireframe / technical line-art 4-piston view (3/4 overhead angle):
 * - Oversized finger buttons for near-real-instrument spacing
 * - Silver stem & felt ring directly BELOW the button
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
            <rect x="-74" y="10" width="148" height="134" />
          </clipPath>
        </defs>

        <!-- Vertical casing wireframe descending below the cap -->
        <g class="wf-casing">
          <path d="M -46 146 L -46 218 A 46 12 0 0 0 46 218 L 46 146" class="wf-line-dim" />
          <path d="M -46 203 A 46 12 0 0 0 46 203" class="wf-line-faint" />
          <ellipse cx="0" cy="218" rx="46" ry="12" class="wf-line-faint" />
        </g>

        <!-- Fixed top screw cap -->
        <g class="piston-cap-base">
          <path d="M -52 135 L -52 149 A 52 17 0 0 0 52 149 L 52 135" class="wf-fill-surface wf-line" />
          <ellipse cx="0" cy="135" rx="52" ry="17" class="wf-fill-base wf-line" />
          <ellipse cx="0" cy="135" rx="22" ry="7.5" class="wf-fill-bore wf-line-accent-dim" />
        </g>

        <!-- Moving piston assembly: stem BELOW button, clipped at bore opening -->
        <g clip-path="url(#${clipId})">
          <g class="piston-moving">
            <!-- Stem entering bore -->
            <rect x="-12" y="88" width="24" height="54" class="wf-fill-stem wf-line" />
            <line x1="-4" y1="90" x2="-4" y2="140" class="wf-line-faint" />
            <!-- Felt ring -->
            <ellipse cx="0" cy="114" rx="20" ry="6" class="wf-fill-surface wf-line-dim" />

            <!-- Large round finger button -->
            <g transform="translate(0, 76)">
              <path d="M -64 0 L -64 13 A 64 38 0 0 0 64 13 L 64 0" class="wf-fill-surface wf-line-button" />
              <ellipse cx="0" cy="0" rx="64" ry="38" class="wf-fill-button wf-line-button" />
              <ellipse cx="0" cy="0" rx="52" ry="30" class="wf-line-inner" />
              <text
                x="0"
                y="8"
                text-anchor="middle"
                class="valve-number-text piston-number"
              >${label}</text>
            </g>
          </g>
        </g>

        <!-- Index label below -->
        <text x="0" y="246" text-anchor="middle" class="valve-caption">0${label}</text>

        <!-- Unified full-width touch target -->
        <rect class="valve-hit" data-valve="${idx}" x="-74" y="12" width="148" height="238" rx="14" fill="transparent" />
      </g>
    `;
  }).join('');

  return `
    <svg class="valves-svg valves-piston" viewBox="0 16 600 240" preserveAspectRatio="xMidYMid meet" role="group" aria-label="4ピストンバルブ">
      <!-- Technical horizontal axis & tubing lines -->
      <line x1="6" y1="176" x2="594" y2="176" class="wf-line-faint" stroke-dasharray="4 4" />
      <rect x="8" y="164" width="584" height="24" rx="12" class="wf-line-faint" fill="none" />
      <line x1="8" y1="147" x2="592" y2="147" class="wf-line-faint" />
      ${valvesMarkup}
    </svg>
  `;
}

/**
 * Clean wireframe / technical line-art 4-rotary view:
 * - Upper side: rotor housing circle & rotating spindle crosshair
 * - Lower side: oversized flat paddle levers packed edge-to-edge
 */
export function renderRotaryValves(): string {
  const valvesMarkup = VALVE_XS.map((x, idx) => {
    const label = idx + 1;
    const yOffset = VALVE_Y_OFFSETS[idx];
    return `
      <g class="valve-unit rotary-unit" data-valve="${idx}" transform="translate(${x}, ${yOffset})">
        <!-- Upper rotor housing wireframe -->
        <g class="wf-casing">
          <path d="M -48 50 L -48 62 A 48 22 0 0 0 48 62 L 48 50" class="wf-fill-surface wf-line-dim" />
          <ellipse cx="0" cy="50" rx="48" ry="22" class="wf-fill-base wf-line" />
          <ellipse cx="0" cy="50" rx="32" ry="15" class="wf-line-faint" fill="none" />
        </g>

        <!-- Rotating spindle cap (stays centered inside rotor) -->
        <g class="rotor-spinner" style="transform-origin: 0px 50px;">
          <line x1="0" y1="50" x2="0" y2="30" class="wf-line-accent" />
          <circle cx="0" cy="50" r="10" class="wf-fill-button wf-line" />
          <line x1="-6" y1="50" x2="6" y2="50" class="wf-line" />
        </g>

        <!-- Moving linkage bar & oversized paddle lever -->
        <g class="rotor-paddle">
          <rect x="-5" y="66" width="10" height="24" rx="2" class="wf-fill-stem wf-line-dim" />
          <circle cx="0" cy="90" r="4.5" class="wf-fill-base wf-line" />
          <rect x="-62" y="102" width="124" height="112" rx="24" class="wf-fill-surface wf-line-faint" />
          <rect x="-62" y="95" width="124" height="110" rx="24" class="wf-fill-button wf-line-button" />
          <rect x="-50" y="105" width="100" height="90" rx="17" class="wf-line-inner" fill="none" />
          <line x1="-22" y1="176" x2="22" y2="176" class="wf-line-faint" />
          <line x1="-22" y1="183" x2="22" y2="183" class="wf-line-faint" />
          <text
            x="0"
            y="153"
            text-anchor="middle"
            class="valve-number-text rotor-number"
          >${label}</text>
        </g>

        <!-- Index label below -->
        <text x="0" y="246" text-anchor="middle" class="valve-caption">0${label}</text>

        <!-- Unified full-width touch target -->
        <rect class="valve-hit" data-valve="${idx}" x="-74" y="12" width="148" height="238" rx="14" fill="transparent" />
      </g>
    `;
  }).join('');

  return `
    <svg class="valves-svg valves-rotary" viewBox="0 16 600 240" preserveAspectRatio="xMidYMid meet" role="group" aria-label="4ロータリーバルブ">
      <!-- Technical horizontal axis & pivot bar -->
      <line x1="6" y1="50" x2="594" y2="50" class="wf-line-faint" stroke-dasharray="4 4" />
      <rect x="8" y="87" width="584" height="6" rx="3" class="wf-line-faint" fill="none" />
      ${valvesMarkup}
    </svg>
  `;
}

export function renderValvesMarkup(style: ValveStyle): string {
  return style === 'piston' ? renderPistonValves() : renderRotaryValves();
}
