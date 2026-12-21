import type { ValveStyle } from '../audio/tubaData';

/**
 * Shared tap-target coordinates so switching between Piston and Rotary keeps
 * fingers in essentially the same position.
 */
const VALVE_XS = [112, 238, 364, 490] as const;
/** Subtle ergonomic stagger for 4th valve, identical for both styles */
const VALVE_Y_OFFSETS = [0, 0, 0, 12] as const;

/**
 * Generates shared brass/pearl SVG defs for realistic matte-lacquered tuba hardware.
 */
function renderDefs(): string {
  return `
    <defs>
      <linearGradient id="brass-cyl" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#5a4217" />
        <stop offset="16%" stop-color="#b58d3b" />
        <stop offset="35%" stop-color="#f0d998" />
        <stop offset="56%" stop-color="#c69d49" />
        <stop offset="82%" stop-color="#765820" />
        <stop offset="100%" stop-color="#433010" />
      </linearGradient>

      <linearGradient id="brass-casing-side" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#4f3a13" />
        <stop offset="20%" stop-color="#c09743" />
        <stop offset="38%" stop-color="#f2dc9f" />
        <stop offset="68%" stop-color="#a88032" />
        <stop offset="100%" stop-color="#3f2e0f" />
      </linearGradient>

      <linearGradient id="brass-horiz" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#644a19" />
        <stop offset="28%" stop-color="#ebd28f" />
        <stop offset="60%" stop-color="#b88e3d" />
        <stop offset="100%" stop-color="#4c3712" />
      </linearGradient>

      <linearGradient id="brass-rim" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#f6e6b8" />
        <stop offset="48%" stop-color="#c89f4b" />
        <stop offset="100%" stop-color="#654a18" />
      </linearGradient>

      <linearGradient id="brass-rim-side" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#5c4417" />
        <stop offset="25%" stop-color="#d8b45e" />
        <stop offset="50%" stop-color="#f0d998" />
        <stop offset="75%" stop-color="#9e782e" />
        <stop offset="100%" stop-color="#4c3712" />
      </linearGradient>

      <radialGradient id="pearl-inlay" cx="38%" cy="32%" r="72%">
        <stop offset="0%" stop-color="#fffdf9" />
        <stop offset="48%" stop-color="#eee8dc" />
        <stop offset="78%" stop-color="#cfc5b3" />
        <stop offset="100%" stop-color="#9b907b" />
      </radialGradient>

      <radialGradient id="pearl-sheen" cx="72%" cy="76%" r="55%">
        <stop offset="0%" stop-color="#fff8e8" stop-opacity="0.45" />
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
      </radialGradient>

      <radialGradient id="rotor-cap" cx="38%" cy="30%" r="74%">
        <stop offset="0%" stop-color="#f2dc9f" />
        <stop offset="48%" stop-color="#c59b47" />
        <stop offset="84%" stop-color="#7f5f22" />
        <stop offset="100%" stop-color="#4d3812" />
      </radialGradient>

      <linearGradient id="steel-stem" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#5b5c5e" />
        <stop offset="32%" stop-color="#e8e8e5" />
        <stop offset="68%" stop-color="#9a9b9d" />
        <stop offset="100%" stop-color="#454648" />
      </linearGradient>

      <linearGradient id="paddle-face" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#f2dc9e" />
        <stop offset="42%" stop-color="#cb9f4b" />
        <stop offset="100%" stop-color="#7b5c22" />
      </linearGradient>

      <linearGradient id="felt-ring" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#3a211d" />
        <stop offset="50%" stop-color="#7a3b31" />
        <stop offset="100%" stop-color="#2b1714" />
      </linearGradient>

      <filter id="soft-shadow" x="-18%" y="-18%" width="136%" height="145%">
        <feDropShadow dx="0" dy="7" stdDeviation="7" flood-color="#000000" flood-opacity="0.52" />
      </filter>

      <filter id="button-shadow" x="-20%" y="-20%" width="140%" height="150%">
        <feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#000000" flood-opacity="0.45" />
      </filter>
    </defs>
  `;
}

/**
 * Natural 3/4 view looking slightly down at 4 tuba pistons:
 * - Large pearl finger button sits higher up (centered at y = 96)
 * - Silver valve stem & felt ring are visible directly BELOW the button
 * - Threaded brass top cap and cylindrical casing sit underneath
 * - Pressing moves the button DOWN (+16px), retracting the stem into the cap
 */
export function renderPistonValves(): string {
  const valvesMarkup = VALVE_XS.map((x, idx) => {
    const label = idx + 1;
    const yOffset = VALVE_Y_OFFSETS[idx];
    const clipId = `piston-stem-clip-${idx}`;
    return `
      <g class="valve-unit piston-unit" data-valve="${idx}" transform="translate(${x}, ${yOffset})">
        <defs>
          <!-- Clips the retracting stem right at the top cap bore opening -->
          <clipPath id="${clipId}">
            <rect x="-54" y="40" width="108" height="108" />
          </clipPath>
        </defs>

        <!-- Vertical brass casing descending below the top cap -->
        <g filter="url(#soft-shadow)">
          <!-- Bottom cap lip -->
          <ellipse cx="0" cy="222" rx="38" ry="12" fill="#463311" />
          <path
            d="M -38 148 L -38 220 A 38 12 0 0 0 38 220 L 38 148 Z"
            fill="url(#brass-casing-side)"
          />
          <path
            d="M -38 205 A 38 11.5 0 0 0 38 205"
            fill="none"
            stroke="#3f2d0e"
            stroke-width="1.8"
            opacity="0.55"
          />
        </g>

        <!-- Fixed top threaded screw cap (stem enters the bore hole in its center) -->
        <g class="piston-cap-base">
          <!-- Side wall of top screw cap -->
          <path
            d="M -42 138 L -42 152 A 42 17 0 0 0 42 152 L 42 138 Z"
            fill="url(#brass-rim-side)"
          />
          <!-- Top face of screw cap -->
          <ellipse cx="0" cy="138" rx="42" ry="17" fill="url(#brass-rim)" stroke="#5c4316" stroke-width="1" />
          <!-- Recessed bore opening where silver stem enters -->
          <ellipse cx="0" cy="138" rx="18" ry="7.5" fill="#231b0e" stroke="#7c5d22" stroke-width="1.2" />
        </g>

        <!-- Moving piston assembly: silver stem BELOW button, clipped at bore hole -->
        <g clip-path="url(#${clipId})">
          <g class="piston-moving">
            <!-- Silver steel stem extending downward into the top cap -->
            <rect x="-10" y="102" width="20" height="44" rx="2" fill="url(#steel-stem)" />
            <!-- Reddish-brown felt cushion ring resting on top of the cap shoulder -->
            <ellipse cx="0" cy="119" rx="16" ry="5.5" fill="url(#felt-ring)" />

            <!-- Large ergonomic pearl finger button positioned cleanly above the stem -->
            <g filter="url(#button-shadow)" transform="translate(0, 96)">
              <!-- Button side skirt -->
              <path
                d="M -46 0 L -46 11 A 46 28 0 0 0 46 11 L 46 0 Z"
                fill="url(#brass-rim-side)"
              />
              <!-- Beveled brass top rim -->
              <ellipse cx="0" cy="0" rx="46" ry="28" fill="url(#brass-rim)" stroke="#5a4116" stroke-width="1" />
              <ellipse cx="0" cy="0" rx="40" ry="23.5" fill="#7c5d23" opacity="0.45" />
              <!-- Pearl inlay -->
              <ellipse cx="0" cy="0" rx="37" ry="21.5" fill="url(#pearl-inlay)" />
              <ellipse cx="0" cy="0" rx="37" ry="21.5" fill="url(#pearl-sheen)" />
              <ellipse cx="0" cy="-1.5" rx="30" ry="16.5" fill="none" stroke="#ffffff" stroke-width="1" opacity="0.5" />
              <!-- Engraved valve number -->
              <text
                x="0"
                y="6"
                text-anchor="middle"
                class="valve-number-text piston-number"
                fill="#4b4234"
              >${label}</text>
            </g>
          </g>
        </g>

        <!-- Active outline ring around finger button zone -->
        <ellipse class="valve-active-ring" cx="0" cy="98" rx="50" ry="33" fill="none" />

        <!-- Subtle fixed index label below casing -->
        <text x="0" y="252" text-anchor="middle" class="valve-caption">${label}</text>

        <!-- Unified generous touch target -->
        <rect class="valve-hit" data-valve="${idx}" x="-56" y="42" width="112" height="218" rx="22" fill="transparent" />
      </g>
    `;
  }).join('');

  return `
    <svg class="valves-svg valves-piston" viewBox="0 0 600 268" role="group" aria-label="4ピストンバルブ（斜め上視点）">
      ${renderDefs()}
      <!-- Connecting horizontal tubing behind casings -->
      <rect x="44" y="172" width="512" height="24" rx="12" fill="url(#brass-horiz)" opacity="0.78" />
      <rect x="58" y="146" width="484" height="11" rx="5.5" fill="url(#brass-horiz)" opacity="0.52" />
      <rect x="48" y="148" width="14" height="58" rx="5" fill="url(#brass-cyl)" opacity="0.65" />
      <rect x="538" y="148" width="14" height="58" rx="5" fill="url(#brass-cyl)" opacity="0.65" />
      ${valvesMarkup}
    </svg>
  `;
}

/**
 * 3/4 overhead angled view of 4 rotary valves:
 * - Upper side: round brass rotor housing & rotating linkage arm
 * - Lower side: ergonomic brass paddle levers
 */
export function renderRotaryValves(): string {
  const valvesMarkup = VALVE_XS.map((x, idx) => {
    const label = idx + 1;
    const yOffset = VALVE_Y_OFFSETS[idx];
    return `
      <g class="valve-unit rotary-unit" data-valve="${idx}" transform="translate(${x}, ${yOffset})">
        <!-- Angled rotor housing at top -->
        <g filter="url(#soft-shadow)">
          <path
            d="M -40 60 L -40 73 A 40 22 0 0 0 40 73 L 40 60 Z"
            fill="url(#brass-rim-side)"
          />
          <ellipse cx="0" cy="60" rx="40" ry="22" fill="url(#rotor-cap)" stroke="#5b4316" stroke-width="1.3" />
          <ellipse cx="0" cy="60" rx="25" ry="13.5" fill="none" stroke="#6c501b" stroke-width="1" opacity="0.5" />
        </g>

        <!-- Rotating spindle cap & screw slot inside rotor housing -->
        <g class="rotor-spinner" style="transform-origin: 0px 60px;">
          <line x1="0" y1="60" x2="0" y2="42" stroke="#4f3912" stroke-width="3" stroke-linecap="round" opacity="0.55" />
          <circle cx="0" cy="60" r="8.5" fill="url(#brass-rim)" stroke="#4f3912" stroke-width="1.1" />
          <line x1="-5.5" y1="60" x2="5.5" y2="60" stroke="#4f3912" stroke-width="1.8" />
        </g>

        <!-- Moving linkage stem & paddle lever (moves cleanly downward with lever) -->
        <g class="rotor-paddle">
          <!-- Vertical brass/steel linkage connecting rotor center to pivot bar -->
          <rect x="-4" y="74" width="8" height="28" rx="3" fill="url(#steel-stem)" />
          <circle cx="0" cy="102" r="4.8" fill="#dfdcd5" stroke="#4d4a44" stroke-width="1" />
          <rect x="-8" y="102" width="16" height="18" rx="5" fill="url(#brass-cyl)" />
          <g filter="url(#button-shadow)">
            <rect x="-40" y="118" width="80" height="82" rx="26" fill="url(#brass-rim-side)" />
            <rect x="-40" y="111" width="80" height="79" rx="25" fill="url(#paddle-face)" stroke="#624818" stroke-width="1" />
            <rect x="-33" y="118" width="66" height="65" rx="19" fill="none" stroke="#fff3cf" stroke-width="1" opacity="0.38" />
            <!-- Subtle finger grip grooves -->
            <line x1="-18" y1="164" x2="18" y2="164" stroke="#654b1a" stroke-width="1.4" opacity="0.45" />
            <line x1="-18" y1="172" x2="18" y2="172" stroke="#654b1a" stroke-width="1.4" opacity="0.45" />
          </g>
          <!-- Engraved valve number -->
          <text
            x="0"
            y="150"
            text-anchor="middle"
            class="valve-number-text rotor-number"
            fill="#3d2c0e"
          >${label}</text>
        </g>

        <!-- Active outline ring aligned around paddle -->
        <rect class="valve-active-ring" x="-46" y="106" width="92" height="90" rx="28" fill="none" />

        <!-- Subtle fixed index label below paddle -->
        <text x="0" y="252" text-anchor="middle" class="valve-caption">${label}</text>

        <!-- Unified generous touch target -->
        <rect class="valve-hit" data-valve="${idx}" x="-56" y="42" width="112" height="218" rx="22" fill="transparent" />
      </g>
    `;
  }).join('');

  return `
    <svg class="valves-svg valves-rotary" viewBox="0 0 600 268" role="group" aria-label="4ロータリーバルブ（斜め上視点）">
      ${renderDefs()}
      <!-- Connecting horizontal tubing behind rotors -->
      <rect x="44" y="52" width="512" height="22" rx="11" fill="url(#brass-horiz)" opacity="0.82" />
      <!-- Horizontal pivot rod -->
      <rect x="50" y="98" width="500" height="8" rx="4" fill="url(#steel-stem)" opacity="0.82" />
      <rect x="46" y="91" width="12" height="22" rx="3" fill="url(#brass-rim)" />
      <rect x="542" y="91" width="12" height="22" rx="3" fill="url(#brass-rim)" />
      ${valvesMarkup}
    </svg>
  `;
}

export function renderValvesMarkup(style: ValveStyle): string {
  return style === 'piston' ? renderPistonValves() : renderRotaryValves();
}
