import type { ValveStyle } from '../audio/tubaData';

/**
 * Shared tap-target coordinates so switching between Piston and Rotary keeps
 * fingers in essentially the same position. Tightly packed to fill the phone
 * screen width with big, easy-to-tap controls.
 */
const VALVE_XS = [86, 229, 372, 515] as const;
/** Subtle ergonomic stagger for 4th valve, identical for both styles */
const VALVE_Y_OFFSETS = [0, 0, 0, 12] as const;

/**
 * Clean wireframe / technical line-art 4-piston view (3/4 overhead angle):
 * - Oversized finger buttons for comfortable mobile touch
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
            <rect x="-66" y="20" width="132" height="128" />
          </clipPath>
        </defs>

        <!-- Vertical casing wireframe descending below the cap -->
        <g class="wf-casing">
          <path d="M -42 150 L -42 224 A 42 12 0 0 0 42 224 L 42 150" class="wf-line-dim" />
          <path d="M -42 209 A 42 12 0 0 0 42 209" class="wf-line-faint" />
          <ellipse cx="0" cy="224" rx="42" ry="12" class="wf-line-faint" />
        </g>

        <!-- Fixed top screw cap -->
        <g class="piston-cap-base">
          <path d="M -48 139 L -48 153 A 48 17 0 0 0 48 153 L 48 139" class="wf-fill-surface wf-line" />
          <ellipse cx="0" cy="139" rx="48" ry="17" class="wf-fill-base wf-line" />
          <ellipse cx="0" cy="139" rx="20" ry="7.5" class="wf-fill-bore wf-line-accent-dim" />
        </g>

        <!-- Moving piston assembly: stem BELOW button, clipped at bore opening -->
        <g clip-path="url(#${clipId})">
          <g class="piston-moving">
            <!-- Stem entering bore -->
            <rect x="-11" y="96" width="22" height="50" class="wf-fill-stem wf-line" />
            <line x1="-3.5" y1="98" x2="-3.5" y2="144" class="wf-line-faint" />
            <!-- Felt ring -->
            <ellipse cx="0" cy="120" rx="18" ry="5.5" class="wf-fill-surface wf-line-dim" />

            <!-- Large round finger button -->
            <g transform="translate(0, 88)">
              <path d="M -56 0 L -56 12 A 56 34 0 0 0 56 12 L 56 0" class="wf-fill-surface wf-line-button" />
              <ellipse cx="0" cy="0" rx="56" ry="34" class="wf-fill-button wf-line-button" />
              <ellipse cx="0" cy="0" rx="45" ry="26" class="wf-line-inner" />
              <text
                x="0"
                y="7"
                text-anchor="middle"
                class="valve-number-text piston-number"
              >${label}</text>
            </g>
          </g>
        </g>

        <!-- Index label below -->
        <text x="0" y="256" text-anchor="middle" class="valve-caption">0${label}</text>

        <!-- Unified oversized touch target (fills column width) -->
        <rect class="valve-hit" data-valve="${idx}" x="-70" y="20" width="140" height="242" rx="16" fill="transparent" />
      </g>
    `;
  }).join('');

  return `
    <svg class="valves-svg valves-piston" viewBox="0 0 600 268" role="group" aria-label="4ピストンバルブ">
      <!-- Technical horizontal axis & tubing lines -->
      <line x1="16" y1="180" x2="584" y2="180" class="wf-line-faint" stroke-dasharray="4 4" />
      <rect x="22" y="168" width="556" height="24" rx="12" class="wf-line-faint" fill="none" />
      <line x1="22" y1="151" x2="578" y2="151" class="wf-line-faint" />
      ${valvesMarkup}
    </svg>
  `;
}

/**
 * Clean wireframe / technical line-art 4-rotary view:
 * - Upper side: rotor housing circle & rotating spindle crosshair
 * - Lower side: oversized flat paddle levers for comfortable mobile touch
 */
export function renderRotaryValves(): string {
  const valvesMarkup = VALVE_XS.map((x, idx) => {
    const label = idx + 1;
    const yOffset = VALVE_Y_OFFSETS[idx];
    return `
      <g class="valve-unit rotary-unit" data-valve="${idx}" transform="translate(${x}, ${yOffset})">
        <!-- Upper rotor housing wireframe -->
        <g class="wf-casing">
          <path d="M -45 54 L -45 66 A 45 22 0 0 0 45 66 L 45 54" class="wf-fill-surface wf-line-dim" />
          <ellipse cx="0" cy="54" rx="45" ry="22" class="wf-fill-base wf-line" />
          <ellipse cx="0" cy="54" rx="30" ry="15" class="wf-line-faint" fill="none" />
        </g>

        <!-- Rotating spindle cap (stays centered inside rotor) -->
        <g class="rotor-spinner" style="transform-origin: 0px 54px;">
          <line x1="0" y1="54" x2="0" y2="34" class="wf-line-accent" />
          <circle cx="0" cy="54" r="9.5" class="wf-fill-button wf-line" />
          <line x1="-5.5" y1="54" x2="5.5" y2="54" class="wf-line" />
        </g>

        <!-- Moving linkage bar & oversized paddle lever -->
        <g class="rotor-paddle">
          <rect x="-4.5" y="70" width="9" height="26" rx="2" class="wf-fill-stem wf-line-dim" />
          <circle cx="0" cy="96" r="4.5" class="wf-fill-base wf-line" />
          <rect x="-52" y="109" width="104" height="98" rx="22" class="wf-fill-surface wf-line-faint" />
          <rect x="-52" y="102" width="104" height="96" rx="22" class="wf-fill-button wf-line-button" />
          <rect x="-41" y="112" width="82" height="76" rx="15" class="wf-line-inner" fill="none" />
          <line x1="-18" y1="170" x2="18" y2="170" class="wf-line-faint" />
          <line x1="-18" y1="177" x2="18" y2="177" class="wf-line-faint" />
          <text
            x="0"
            y="152"
            text-anchor="middle"
            class="valve-number-text rotor-number"
          >${label}</text>
        </g>

        <!-- Index label below -->
        <text x="0" y="256" text-anchor="middle" class="valve-caption">0${label}</text>

        <!-- Unified oversized touch target (fills column width) -->
        <rect class="valve-hit" data-valve="${idx}" x="-70" y="20" width="140" height="242" rx="16" fill="transparent" />
      </g>
    `;
  }).join('');

  return `
    <svg class="valves-svg valves-rotary" viewBox="0 0 600 268" role="group" aria-label="4ロータリーバルブ">
      <!-- Technical horizontal axis & pivot bar -->
      <line x1="16" y1="54" x2="584" y2="54" class="wf-line-faint" stroke-dasharray="4 4" />
      <rect x="22" y="93" width="556" height="6" rx="3" class="wf-line-faint" fill="none" />
      ${valvesMarkup}
    </svg>
  `;
}

export function renderValvesMarkup(style: ValveStyle): string {
  return style === 'piston' ? renderPistonValves() : renderRotaryValves();
}
