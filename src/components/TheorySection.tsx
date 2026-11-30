/**
 * Проект: Интерактивный 3D-веб-сайт «Гидравлический бутылочный домкрат»
 * Главный автор проекта и исходного кода: Фатеев Александр Алексеевич
 */

import { SPECIFICATIONS, STRUCTURAL_PARTS } from '../data/projectData';

export function TheorySection() {
  return (
    <section
      id="theory"
      aria-labelledby="theory-heading"
      className="py-10 md:py-16 bg-[#F7F7F8] border-t border-[#E5E7EB]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 md:space-y-14">
        {/* Section header */}
        <div className="max-w-3xl space-y-2.5">
          <p className="text-xs font-mono text-[#FF5A00]">
            Теоретическая основа · Гидравлика
          </p>
          <h2
            id="theory-heading"
            className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-[#111111] text-balance"
          >
            Принцип работы и устройство гидравлического домкрата
          </h2>
        </div>

        {/* 1. Pascal's Law + clean engineering schematic */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3.5 sm:space-y-4">
              <h3 className="text-lg sm:text-xl font-semibold text-[#111111]">
                Принцип работы (Закон Паскаля)
              </h3>
              <p className="text-sm sm:text-base text-[#555555] leading-relaxed">
                Действие бутылочного гидравлического домкрата основано на законе Паскаля: давление, создаваемое в замкнутом объёме несжимаемой жидкости (гидравлического масла), передаётся одинаково во всех направлениях.
              </p>
              <p className="text-sm sm:text-base text-[#555555] leading-relaxed">
                При качании приводной ручки усилие оператора передаётся на малый плунжерный насос с небольшой площадью сечения. Через систему обратных клапанов масло нагнетается в главный силовой цилиндр большего диаметра, выталкивая подъёмный шток вверх. За счёт отношения площадей поршней достигается многократный выигрыш в силе — груз массой до двух тонн поднимается плавно и с минимальным усилием на рукоятке.
              </p>
            </div>

            <div className="pt-4 sm:pt-5 border-t border-[#E5E7EB] flex flex-wrap items-baseline justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-[#555555] mb-1">
                  Основное соотношение усилий
                </p>
                <p className="font-mono text-sm sm:text-lg font-semibold text-[#111111] tabular-nums flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span>p = F₁ / S₁ = F₂ / S₂</span>
                  <span className="text-[#555555]" aria-hidden="true">→</span>
                  <span className="text-[#FF5A00]">F₂ = F₁ · (S₂ / S₁)</span>
                </p>
              </div>
              <p className="text-xs text-[#555555]">
                F₁ — усилие на насосе · F₂ — подъёмная сила штока
              </p>
            </div>
          </div>

          {/* Minimalist technical SVG schematic */}
          <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-8 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-semibold text-[#111111]">
                Гидравлическая схема
              </span>
              <span className="text-xs font-mono text-[#555555]">
                S₂ ≫ S₁
              </span>
            </div>

            <svg
              viewBox="0 0 380 230"
              role="img"
              aria-label="Схема действия закона Паскаля в гидравлическом домкрате: малый плунжерный насос нагнетает масло в главный силовой цилиндр"
              className="w-full h-auto"
            >
              {/* Oil volume */}
              <path
                d="M 56 126 L 104 126 L 104 176 L 188 176 L 188 104 L 316 104 L 316 202 L 56 202 Z"
                fill="#FF5A00"
                fillOpacity="0.12"
              />
              {/* Cylinder walls */}
              <path
                d="M 56 76 L 56 202 L 316 202 L 316 58 M 104 76 L 104 176 L 188 176 L 188 58"
                fill="none"
                stroke="#111111"
                strokeWidth="2.5"
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
              {/* Small plunger S1 */}
              <rect
                x="62"
                y="108"
                width="36"
                height="18"
                fill="#111111"
              />
              <line
                x1="80"
                y1="108"
                x2="80"
                y2="52"
                stroke="#111111"
                strokeWidth="4"
              />
              {/* Lever arm */}
              <line
                x1="34"
                y1="52"
                x2="132"
                y2="52"
                stroke="#FF5A00"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <circle cx="34" cy="52" r="4.5" fill="#111111" />
              {/* Force F1 arrow */}
              <line
                x1="126"
                y1="18"
                x2="126"
                y2="44"
                stroke="#FF5A00"
                strokeWidth="2.5"
              />
              <polygon points="126,48 121,39 131,39" fill="#FF5A00" />
              <text
                x="138"
                y="32"
                fill="#111111"
                fontSize="13"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="600"
              >
                F₁
              </text>

              {/* Main piston S2 */}
              <rect
                x="194"
                y="84"
                width="116"
                height="20"
                fill="#111111"
              />
              <rect
                x="236"
                y="34"
                width="32"
                height="50"
                fill="#555555"
              />
              <rect
                x="224"
                y="26"
                width="56"
                height="8"
                rx="1.5"
                fill="#111111"
              />
              {/* Force F2 arrow */}
              <line
                x1="252"
                y1="22"
                x2="252"
                y2="6"
                stroke="#FF5A00"
                strokeWidth="2.5"
              />
              <polygon points="252,2 247,11 257,11" fill="#FF5A00" />
              <text
                x="266"
                y="18"
                fill="#FF5A00"
                fontSize="13"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="600"
              >
                F₂ (2 т)
              </text>

              {/* Oil flow arrow in channel */}
              <line
                x1="120"
                y1="189"
                x2="168"
                y2="189"
                stroke="#FF5A00"
                strokeWidth="2"
              />
              <polygon points="174,189 165,184 165,194" fill="#FF5A00" />

              {/* Labels */}
              <text
                x="80"
                y="220"
                textAnchor="middle"
                fill="#555555"
                fontSize="11"
                fontFamily="IBM Plex Sans, sans-serif"
              >
                Насос (S₁)
              </text>
              <text
                x="146"
                y="168"
                textAnchor="middle"
                fill="#555555"
                fontSize="10.5"
                fontFamily="IBM Plex Sans, sans-serif"
              >
                Клапан
              </text>
              <text
                x="252"
                y="220"
                textAnchor="middle"
                fill="#555555"
                fontSize="11"
                fontFamily="IBM Plex Sans, sans-serif"
              >
                Силовой цилиндр (S₂)
              </text>
            </svg>

            <p className="text-xs text-[#555555] mt-3 leading-relaxed">
              При открытии перепускного клапана давление сбрасывается, и масло перетекает обратно в резервуар, плавно опуская шток.
            </p>
          </div>
        </div>

        {/* 2. Main structural components */}
        <div className="space-y-4 sm:space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1.5 sm:gap-2">
            <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#111111]">
              Основные узлы конструкции
            </h3>
            <span className="text-xs font-mono text-[#555555]">
              5 функциональных узлов · Соответствие объектам сцены Blender
            </span>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-2xl divide-y divide-[#E5E7EB] overflow-hidden">
            {STRUCTURAL_PARTS.map((part) => (
              <div
                key={part.index}
                className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-2.5 md:gap-6 items-baseline"
              >
                <div className="md:col-span-4 flex items-baseline gap-3">
                  <span className="font-mono text-sm font-semibold text-[#FF5A00] tabular-nums shrink-0">
                    {part.index}
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-base font-semibold text-[#111111]">
                      {part.name}
                    </h4>
                    <p className="text-xs font-mono text-[#555555] mt-0.5 break-words">
                      {part.blenderObjects}
                    </p>
                  </div>
                </div>
                <p className="md:col-span-8 text-sm text-[#555555] leading-relaxed">
                  {part.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Technical Specifications (Stayer Red Force) */}
        <div className="space-y-4 sm:space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1.5 sm:gap-2">
            <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#111111]">
              Технические характеристики смоделированного образца
            </h3>
            <span className="text-xs font-mono text-[#555555]">
              Прототип: Stayer Red Force · Артикул 43152-2
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-px bg-[#E5E7EB] border border-[#E5E7EB] rounded-2xl overflow-hidden">
            {SPECIFICATIONS.map((spec, idx) => (
              <div
                key={spec.label}
                className="bg-white p-4 sm:p-6 flex flex-col justify-between gap-2.5 sm:gap-3"
              >
                <span className="text-xs sm:text-sm text-[#555555]">
                  {spec.label}
                </span>
                <div>
                  <div
                    className={`font-display text-xl sm:text-3xl font-bold tracking-tight tabular-nums ${
                      idx === 0 ? 'text-[#FF5A00]' : 'text-[#111111]'
                    }`}
                  >
                    {spec.value}
                  </div>
                  <p className="text-[11px] sm:text-xs text-[#555555] mt-1 leading-snug">
                    {spec.note}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
