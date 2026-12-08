/**
 * Static fallback of the 3D mascot (reduced motion, no WebGL, or before it loads):
 * a faceted side view of the same sleek songbird, facing right, feet at the bottom.
 */
export function Bird() {
  return (
    <svg viewBox="0 0 120 100" fill="none" aria-hidden="true" className="story-bird-art">
      <ellipse cx="60" cy="95" rx="22" ry="2.6" fill="#062b20" opacity=".18" />
      {/* legs */}
      <path d="M56 72v16m-4 0h8M65 72v16m-4 0h8" stroke="#4a3d2e" strokeWidth="2.2" strokeLinecap="round" />
      {/* tail feathers */}
      <path d="M36 52 6 46l4 6 26 5Z" fill="#24533d" />
      <path d="M36 56 8 58l6 4 24-2Z" fill="#3b7a58" />
      {/* body facets */}
      <path d="M32 54 46 36l30-2 12 16-4 16-14 10H48L36 66Z" fill="#4f8f62" />
      <path d="M32 54 46 36l30-2-18 10Z" fill="#2f6b4f" />
      <path d="M58 44 76 34l12 16-26 2Z" fill="#3f7d57" />
      {/* chest and belly */}
      <path d="M62 52 88 50l-4 16-14 10H54Z" fill="#cfe3b8" />
      <path d="M54 76 70 76 84 66 76 70 60 72Z" fill="#f2ecdc" />
      {/* wing */}
      <path d="M38 52 56 44l14 6-10 12-24 2Z" fill="#3b7a58" />
      <path d="M36 64 60 62 50 66l-22 1Z" fill="#24533d" />
      <path d="M28 67 36 64l-4 4Z" fill="#173a2c" />
      {/* head */}
      <path d="m74 34 6-12 14-2 8 10-2 12-12 6-12-4Z" fill="#4f8f62" />
      <path d="m74 34 6-12 14-2 8 10Z" fill="#2f6b4f" />
      <path d="m88 42 12-2-6 6-8 1Z" fill="#cfe3b8" />
      {/* swept crest */}
      <path d="m80 22-16-8 18 4Z" fill="#2f6b4f" />
      <path d="m86 20-12-12 16 10Z" fill="#24533d" />
      {/* eye */}
      <g className="story-eyes">
        <circle cx="92" cy="31" r="2.6" fill="#0a1a13" />
        <circle cx="93" cy="30" r=".9" fill="#fff" />
      </g>
      {/* beak */}
      <path d="m101 31 14 4-14 2Z" fill="#d9a45f" />
      <path d="m101 36 10-1-10 3Z" fill="#b98446" />
    </svg>
  )
}

export function PenguinScene() {
  return (
    <div className="story-penguin relative grid min-h-[330px] place-items-center overflow-hidden rounded-[1.6rem] border border-lime/15 bg-lime p-5 text-forest" aria-hidden="true">
      <span className="absolute left-5 top-5 text-xs font-semibold tracking-wide">oh good. you made it.</span>
      <svg viewBox="0 0 280 260" className="w-64 max-w-full" fill="none">
        <ellipse cx="143" cy="235" rx="84" ry="8" fill="#062b20" opacity=".1" />
        <path d="M107 216 88 231q17 10 42 0m27-15 24 15q-17 10-39 0" fill="#e1aa66" stroke="#9d713e" strokeWidth="2" />
        <path d="M78 147c-9-85 22-108 65-108s67 31 63 109c-2 58-28 81-65 81-40 0-60-26-63-82Z" fill="#153b2b" />
        <path d="M99 91c0-35 34-37 44-17 13-21 43-17 44 17l-6 43c24 58-1 80-38 80-39 0-61-25-39-79Z" fill="#f7f3e8" />
        <g className="story-eyes" fill="#153b2b"><ellipse cx="125" cy="99" rx="4" ry="5" /><ellipse cx="161" cy="99" rx="4" ry="5" /></g>
        <path d="m151 87 17 1" stroke="#153b2b" strokeWidth="3" strokeLinecap="round" />
        <path d="m133 113 22 0-11 12Z" fill="#e1aa66" />
        <path d="M93 134q52 15 99 0l-2 15q-47 14-94 0Z" fill="#91b47d" />
        <path d="m179 146 6 29 14-3-7-31" fill="#91b47d" />
        <g transform="rotate(-8 143 176)"><rect x="102" y="157" width="83" height="48" rx="5" fill="#e1aa66" stroke="#9d713e" strokeWidth="2" /><path d="m104 160 39 27 39-27" stroke="#9d713e" strokeWidth="2" /><path d="m104 202 26-24m52 24-26-24" stroke="#9d713e" strokeWidth="1.5" /></g>
        <path d="M85 134c-20 13-17 43 25 51l8-13Z" fill="#153b2b" />
        <path d="M199 135c20 19 10 40-20 49l-8-13Z" fill="#153b2b" />
      </svg>
      <div id="bird-arrival" data-perch="box" className="absolute bottom-8 right-2 h-20 w-20"><div className="story-static-bird"><Bird /></div></div>
    </div>
  )
}
