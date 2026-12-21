import type { ReactNode } from 'react'

// Shared geometry and theme tokens keep the scenes related to the app's mark.
// Decorative only: the surrounding Empty / welcome heading supplies the meaning.
const ink = 'var(--accent)'
const soft = 'var(--accent-soft)'
const paper = 'var(--surface)'
const line = 'var(--border)'
const quiet = 'var(--faint)'

function Scene({ children }: { children: ReactNode }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="176" height="141" viewBox="0 0 180 144" fill="none"
      aria-hidden="true" focusable="false" style={{ display: 'block', maxWidth: '100%', height: 'auto' }}>
      <path d="M27 83C19 51 47 22 86 21C120 19 155 44 156 79C157 110 129 125 91 123C55 123 34 112 27 83Z" fill={soft} />
      <path d="M31 124H149" stroke={line} strokeWidth="1.5" strokeLinecap="round" />
      {children}
    </svg>
  )
}

function Letter({ x = 0, y = 0, scale = 1 }: { x?: number; y?: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} stroke={ink} strokeWidth="1.8" strokeLinejoin="round">
      <rect width="60" height="40" rx="7" fill={paper} />
      <path d="M2 3L26 20Q30 23 34 20L58 3" />
      <path d="M3 37L20 24M57 37L40 24" opacity=".25" />
    </g>
  )
}

function KiteMark({ x = 0, y = 0, scale = 1, trail = false }: {
  x?: number; y?: number; scale?: number; trail?: boolean
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {trail && (
        <path
          d="M-12 96Q10 88 24 72"
          stroke={quiet}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="3 6"
          opacity=".75"
        />
      )}
      <path d="M88 12L14 45C11 46 11 50 14 51L44 61L88 12Z" fill={ink} />
      <path d="M88 12L44 61L54 91C55 94 59 94 60 91L88 12Z" fill={ink} opacity=".62" />
      <path d="M44 61L60 68L88 12L44 61Z" fill={ink} opacity=".38" />
    </g>
  )
}

export function InboxZero() {
  return (
    <Scene>
      <ellipse cx="86" cy="118" rx="40" ry="4.5" fill={line} opacity=".5" />
      <KiteMark x={42} y={24} scale={0.86} trail />
      <g transform="rotate(8 134 102)"><Letter x={112} y={90} scale={0.62} /></g>
      <circle cx="136" cy="36" r="14" fill={paper} stroke={line} strokeWidth="1.5" />
      <path d="M129 36L134 41L143 31" stroke={ink} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M28 34H35M31.5 30.5V37.5" stroke={quiet} strokeWidth="1.5" strokeLinecap="round" />
    </Scene>
  )
}

export function NoSelection() {
  return (
    <Scene>
      <g transform="rotate(-9 77 69)">
        <rect x="39" y="30" width="86" height="78" rx="10" fill="var(--surface-2)" stroke={line} strokeWidth="1.5" />
      </g>
      <rect x="51" y="35" width="89" height="80" rx="10" fill={paper} stroke={line} strokeWidth="1.5" />
      <circle cx="64" cy="47" r="2.5" fill={ink} />
      <path d="M74 47H96M108 47H126" stroke={quiet} strokeWidth="2" strokeLinecap="round" opacity=".6" />
      <Letter x={66} y={61} scale={0.94} />
      <path d="M132 91L133 119L140 111L151 109Z" fill={ink} stroke={paper} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="32" cy="81" r="3" fill={ink} opacity=".3" />
    </Scene>
  )
}

export function NoResults() {
  return (
    <Scene>
      <path d="M35 65V49Q35 42 42 42H62L71 51H125Q132 51 132 58V109H35Z" fill="var(--surface-2)" stroke={line} strokeWidth="1.5" strokeLinejoin="round" />
      <KiteMark x={54} y={24} scale={0.56} />
      <path d="M30 73Q29 68 35 68H69L76 74H134Q139 74 138 79L131 113Q130 118 124 118H45Q39 118 38 113Z" fill={paper} stroke={line} strokeWidth="1.5" />
      <path d="M51 94H70" stroke={quiet} strokeWidth="2" strokeLinecap="round" />
      <circle cx="122" cy="81" r="20" fill={soft} stroke={ink} strokeWidth="2.5" />
      <path d="M137 96L151 111" stroke={ink} strokeWidth="6" strokeLinecap="round" />
      <path d="M112 77Q116 69 124 70" stroke={paper} strokeWidth="3" strokeLinecap="round" />
    </Scene>
  )
}

export function NoDrafts() {
  return (
    <Scene>
      <g transform="rotate(-7 84 75)">
        <path d="M60 27H104L119 42V111Q119 117 113 117H60Q54 117 54 111V33Q54 27 60 27Z" fill={paper} stroke={line} strokeWidth="1.5" />
        <path d="M103 28V43H118" fill="var(--surface-2)" stroke={line} strokeWidth="1.5" strokeLinejoin="round" />
        <Letter x={67} y={47} scale={0.5} />
        <path d="M67 81H104M67 90H98M67 99H84" stroke={quiet} strokeWidth="2" strokeLinecap="round" opacity=".6" />
      </g>
      <g transform="rotate(32 127 84)">
        <rect x="122" y="50" width="10" height="56" rx="3" fill={ink} />
        <path d="M122 104L127 116L132 104" fill={paper} stroke={ink} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M123 60H131" stroke={paper} strokeWidth="2" />
      </g>
      <path d="M30 62H37M33.5 58.5V65.5" stroke={quiet} strokeWidth="1.5" strokeLinecap="round" />
    </Scene>
  )
}

export function NoScheduled() {
  return (
    <Scene>
      <circle cx="103" cy="67" r="40" fill={paper} stroke={line} strokeWidth="1.5" />
      <circle cx="103" cy="67" r="32" stroke={line} strokeWidth="1.5" strokeDasharray="1 7.38" />
      <path d="M103 44V67L120 77" stroke={ink} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="103" cy="67" r="3.5" fill={ink} />
      <g transform="rotate(-8 60 97)"><Letter x={31} y={78} scale={1.02} /></g>
      <path d="M140 109H146M143 106V112" stroke={quiet} strokeWidth="1.5" strokeLinecap="round" />
    </Scene>
  )
}

export function NoContact() {
  return (
    <Scene>
      <g transform="rotate(7 97 75)">
        <rect x="59" y="32" width="79" height="83" rx="9" fill="var(--surface-2)" stroke={line} strokeWidth="1.5" />
      </g>
      <rect x="42" y="33" width="86" height="84" rx="9" fill={paper} stroke={line} strokeWidth="1.5" />
      <path d="M128 48H133Q136 48 136 51V59Q136 62 133 62H128M128 69H133Q136 69 136 72V80Q136 83 133 83H128" fill={ink} opacity=".7" />
      <circle cx="85" cy="63" r="21" fill={soft} />
      <circle cx="85" cy="57" r="7" fill={ink} />
      <path d="M71 76C73 69 78 66 85 66C92 66 97 69 99 76" stroke={ink} strokeWidth="3.2" strokeLinecap="round" fill="none" />
      <path d="M67 96H103M74 104H96" stroke={quiet} strokeWidth="2" strokeLinecap="round" opacity=".6" />
      <path d="M38 52H47M38 71H47M38 90H47" stroke={ink} strokeWidth="3" strokeLinecap="round" />
      <circle cx="148" cy="88" r="3" fill={ink} opacity=".3" />
    </Scene>
  )
}

export function Welcome() {
  return (
    <Scene>
      <ellipse cx="90" cy="119" rx="44" ry="4.5" fill={line} opacity=".5" />
      <KiteMark x={46} y={20} scale={0.92} trail />
      <g transform="rotate(-14 34 52)"><Letter x={18} y={40} scale={0.48} /></g>
      <g transform="rotate(12 146 52)"><Letter x={130} y={42} scale={0.46} /></g>
      <path d="M134 90Q147 82 148 70M42 29Q50 22 60 22" stroke={quiet} strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 5" />
      <circle cx="122" cy="21" r="3" fill={ink} opacity=".45" />
    </Scene>
  )
}

export function AskAI() {
  return (
    <Scene>
      <KiteMark x={24} y={36} scale={0.76} trail />
      <path d="M103 25H147Q154 25 154 32V65Q154 72 147 72H117L102 83L105 72H103Q96 72 96 65V32Q96 25 103 25Z" fill={paper} stroke={line} strokeWidth="1.5" strokeLinejoin="round" />
      <Letter x={108} y={35} scale={0.42} />
      <g fill={ink}><circle cx="113" cy="62" r="1.8" /><circle cx="121" cy="62" r="1.8" /><circle cx="129" cy="62" r="1.8" /></g>
      <path d="M145 84Q145 96 157 96Q145 96 145 108Q145 96 133 96Q145 96 145 84Z" fill={ink} />
      <circle cx="35" cy="36" r="3" fill={ink} opacity=".3" />
    </Scene>
  )
}
