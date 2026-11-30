/**
 * Проект: Интерактивный 3D-веб-сайт «Гидравлический бутылочный домкрат»
 * Главный автор проекта и исходного кода: Фатеев Александр Алексеевич
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LayoutGrid,
  Maximize2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ANIMATION_STEPS } from '../data/projectData';
import { CDN_BASE_URL, clampStep } from '../utils/assets';
import { ResilientImage } from './ResilientImage';

type ViewMode = 'slider' | 'grid';

export function AnimationSection() {
  const [currentStep, setCurrentStep] = useState(1);
  const [viewMode, setViewMode] = useState<ViewMode>('slider');
  const [lightboxStep, setLightboxStep] = useState<number | null>(null);

  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const didMountRef = useRef(false);

  const totalSteps = ANIMATION_STEPS.length;
  const activeData = ANIMATION_STEPS[currentStep - 1];
  const lightboxData =
    lightboxStep !== null ? ANIMATION_STEPS[lightboxStep - 1] : null;

  const goToStep = useCallback(
    (step: number) => {
      setCurrentStep(clampStep(step, totalSteps));
    },
    [totalSteps],
  );

  const goPrev = useCallback(() => {
    setCurrentStep((prev) => (prev <= 1 ? totalSteps : prev - 1));
  }, [totalSteps]);

  const goNext = useCallback(() => {
    setCurrentStep((prev) => (prev >= totalSteps ? 1 : prev + 1));
  }, [totalSteps]);

  // Keep active thumbnail centered inside the horizontal strip ONLY (never scroll the page vertically)
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    if (viewMode !== 'slider') return;
    const strip = stripRef.current;
    const btn = thumbRefs.current[currentStep - 1];
    if (strip && btn) {
      const targetLeft =
        btn.offsetLeft - strip.clientWidth / 2 + btn.clientWidth / 2;
      strip.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: 'smooth',
      });
    }
  }, [currentStep, viewMode]);

  // Keyboard navigation for Lightbox and Slider
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (lightboxStep !== null) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setLightboxStep(null);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setLightboxStep((prev) =>
            prev === null ? null : prev <= 1 ? totalSteps : prev - 1,
          );
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setLightboxStep((prev) =>
            prev === null ? null : prev >= totalSteps ? 1 : prev + 1,
          );
        }
        return;
      }

      // Only bind Left/Right to slider when animation section is in viewport
      if (viewMode === 'slider' && sectionRef.current) {
        const rect = sectionRef.current.getBoundingClientRect();
        const inView = rect.top < window.innerHeight * 0.75 && rect.bottom > 120;
        if (!inView) return;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          goPrev();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          goNext();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxStep, viewMode, totalSteps, goPrev, goNext]);

  // Prevent background page scroll while Lightbox is open
  useEffect(() => {
    if (lightboxStep !== null) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [lightboxStep]);

  return (
    <section
      id="animation"
      ref={sectionRef}
      aria-labelledby="animation-heading"
      className="py-10 md:py-16 bg-[#F7F7F8] border-t border-[#E5E7EB]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7 sm:space-y-9">
        {/* Section header + Slider/Grid toggle */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-6">
          <div className="max-w-3xl space-y-2.5">
            <p className="text-xs font-mono text-[#FF5A00]">
              Этап II · Ключевые кадры I → Location, Rotation &amp; Scale · 23 шага
            </p>
            <h2
              id="animation-heading"
              className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-[#111111] text-balance"
            >
              Процесс создания 3D-анимации в Blender
            </h2>
            <p className="text-sm sm:text-base text-[#555555] leading-relaxed">
              Последовательность из 23 скриншотов настройки подвижных узлов (ручка, малый шток насоса, главный силовой шток, винтовая резьба и верхняя гайка) с расстановкой ключевых кадров на шкале <span className="font-mono text-[#111111]">Timeline</span>.
            </p>
          </div>

          {/* Segmented mode switch (functional buttons) */}
          <div
            role="tablist"
            aria-label="Режим просмотра скриншотов анимации"
            className="grid grid-cols-2 sm:inline-flex items-center p-1 bg-white border border-[#E5E7EB] rounded-xl w-full sm:w-auto self-start lg:self-auto shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'slider'}
              onClick={() => setViewMode('slider')}
              className={`inline-flex items-center justify-center gap-2 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00] ${
                viewMode === 'slider'
                  ? 'bg-[#111111] text-white'
                  : 'text-[#555555] hover:text-[#111111]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Слайдер</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center justify-center gap-2 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00] ${
                viewMode === 'grid'
                  ? 'bg-[#111111] text-white'
                  : 'text-[#555555] hover:text-[#111111]'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Сетка (23)</span>
              <span className="hidden sm:inline">Сетка всех 23 кадров</span>
            </button>
          </div>
        </div>

        {/* SLIDER VIEW */}
        {viewMode === 'slider' && activeData && (
          <div className="space-y-4 sm:space-y-5">
            <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
              {/* Top metadata bar */}
              <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 text-xs sm:text-sm">
                  <span
                    data-testid="animation-step-counter"
                    className="font-mono font-semibold text-[#111111] tabular-nums whitespace-nowrap"
                  >
                    Шаг {activeData.step} / {totalSteps}
                  </span>
                  <span
                    data-testid="animation-frame-badge"
                    className="inline-flex items-center px-2.5 py-0.5 rounded font-mono text-xs font-semibold text-[#FF5A00] bg-[#FFF5F0] border border-[#FF5A00]/30 tabular-nums whitespace-nowrap"
                  >
                    Кадр {activeData.frame} / {activeData.totalFrames}
                  </span>
                  <span
                    className="text-[#E5E7EB] hidden sm:inline"
                    aria-hidden="true"
                  >
                    ·
                  </span>
                  <span className="font-mono text-xs text-[#555555] hidden sm:inline">
                    {activeData.filename}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setLightboxStep(activeData.step)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111111] bg-[#F7F7F8] hover:bg-[#ECEEEF] border border-[#E5E7EB] rounded-md transition-colors whitespace-nowrap"
                >
                  <Maximize2
                    className="w-3.5 h-3.5 text-[#FF5A00]"
                    aria-hidden="true"
                  />
                  <span>На весь экран</span>
                </button>
              </div>

              {/* Large interactive screenshot stage (click to open Lightbox) */}
              <div className="relative bg-[#111111]">
                <button
                  type="button"
                  onClick={() => setLightboxStep(activeData.step)}
                  aria-label={`Открыть скриншот шага ${activeData.step} в полноэкранном режиме`}
                  className="group block w-full aspect-[16/9] max-h-[620px] overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#FF5A00]"
                >
                  <ResilientImage
                    filename={activeData.filename}
                    alt={`Шаг ${activeData.step} из ${totalSteps} (Кадр ${activeData.frame}): ${activeData.title}`}
                    className="w-full h-full object-contain bg-[#18181B]"
                  />
                </button>
              </div>

              {/* Caption + Outliner Object Chips + Navigation controls */}
              <div className="p-4 sm:p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-5 sm:gap-6">
                <div className="space-y-3 max-w-3xl min-w-0">
                  <h3 className="text-base sm:text-lg font-semibold text-[#111111]">
                    {activeData.title}
                  </h3>

                  <div
                    aria-label="Выделенные объекты в Outliner Blender"
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    <span className="text-xs text-[#555555] mr-0.5">
                      Объекты:
                    </span>
                    {activeData.objects.map((obj) => (
                      <code
                        key={obj}
                        className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F7F7F8] border border-[#E5E7EB] font-mono text-xs text-[#111111]"
                      >
                        {obj}
                      </code>
                    ))}
                  </div>

                  <p className="text-sm text-[#555555] leading-relaxed">
                    {activeData.caption}
                  </p>
                </div>

                {/* Mobile: full-width 50/50 grid; Desktop: compact pair */}
                <div className="grid grid-cols-2 gap-2.5 w-full lg:flex lg:w-auto lg:items-center lg:gap-2 shrink-0 lg:pt-1">
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Предыдущий шаг анимации"
                    className="w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#111111] bg-white hover:bg-[#F7F7F8] border border-[#E5E7EB] rounded-xl lg:rounded-lg transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00]"
                  >
                    <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Назад</span>
                  </button>

                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Следующий шаг анимации"
                    className="w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-[#FF5A00] hover:bg-[#E04F00] rounded-xl lg:rounded-lg transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00] focus-visible:ring-offset-1"
                  >
                    <span>Вперёд</span>
                    <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Horizontal thumbnail filmstrip (1..23 strictly numeric, lazy loaded, snap-x) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3 text-xs text-[#555555]">
                <span className="min-w-0">
                  Быстрый переход по шагам{' '}
                  <span className="hidden sm:inline">
                    (поддерживаются клавиши ← →)
                  </span>
                </span>
                <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
                  1.png – 23.png
                </span>
              </div>
              <div
                ref={stripRef}
                aria-label="Лента миниатюр 23 шагов анимации"
                className="thin-scrollbar flex items-center gap-2.5 overflow-x-auto pb-1.5 snap-x snap-mandatory"
              >
                {ANIMATION_STEPS.map((item, idx) => {
                  const isActive = item.step === currentStep;
                  return (
                    <button
                      key={item.step}
                      ref={(el) => {
                        thumbRefs.current[idx] = el;
                      }}
                      type="button"
                      onClick={() => goToStep(item.step)}
                      aria-label={`Перейти к шагу ${item.step}: ${item.title}`}
                      aria-current={isActive ? 'step' : undefined}
                      className={`group relative shrink-0 snap-start w-28 sm:w-36 rounded-xl overflow-hidden border-2 transition-colors text-left bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00] ${
                        isActive
                          ? 'border-[#FF5A00]'
                          : 'border-[#E5E7EB] hover:border-[#9CA3AF]'
                      }`}
                    >
                      <div className="aspect-[16/9] bg-[#18181B] overflow-hidden">
                        <ResilientImage
                          filename={item.filename}
                          alt={`Миниатюра шага ${item.step}`}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="px-2 py-1.5 flex items-center justify-between bg-white">
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums ${
                            isActive ? 'text-[#FF5A00]' : 'text-[#111111]'
                          }`}
                        >
                          {String(item.step).padStart(2, '0')}
                        </span>
                        <span className="text-[11px] font-mono text-[#555555] tabular-nums whitespace-nowrap">
                          Кадр {item.frame}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* GRID VIEW (All 23 frames in strict numerical order) */}
        {viewMode === 'grid' && (
          <div
            data-testid="animation-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
          >
            {ANIMATION_STEPS.map((item) => {
              const isSelected = item.step === currentStep;
              return (
                <div
                  key={item.step}
                  className={`bg-white rounded-2xl border overflow-hidden flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'border-[#FF5A00]'
                      : 'border-[#E5E7EB] hover:border-[#9CA3AF]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentStep(item.step);
                      setLightboxStep(item.step);
                    }}
                    aria-label={`Увеличить шаг ${item.step}: ${item.title}`}
                    className="group text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FF5A00]"
                  >
                    <div className="aspect-[16/9] bg-[#18181B] overflow-hidden">
                      <ResilientImage
                        filename={item.filename}
                        alt={`Шаг ${item.step} из ${totalSteps}: ${item.title}`}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      />
                    </div>
                    <div className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs font-mono">
                        <span className="font-semibold text-[#111111] tabular-nums whitespace-nowrap">
                          Шаг {item.step} / {totalSteps}
                        </span>
                        <span className="px-2 py-0.5 rounded-md font-semibold text-[#FF5A00] bg-[#FFF5F0] border border-[#FF5A00]/30 tabular-nums whitespace-nowrap">
                          Кадр {item.frame} / {item.totalFrames}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-[#111111] leading-snug">
                        {item.title}
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        {item.objects.map((obj) => (
                          <code
                            key={obj}
                            className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F7F7F8] border border-[#E5E7EB] font-mono text-[11px] text-[#111111]"
                          >
                            {obj}
                          </code>
                        ))}
                      </div>
                      <p className="text-xs text-[#555555] line-clamp-2 leading-relaxed">
                        {item.caption}
                      </p>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* FULLSCREEN LIGHTBOX MODAL */}
      {lightboxData && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lightbox-title"
          data-testid="animation-lightbox"
          className="fixed inset-0 z-50 bg-[#111111]/95 flex flex-col"
        >
          {/* Lightbox top bar */}
          <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex items-center justify-between gap-4 text-white">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <span className="font-mono text-sm font-semibold text-white tabular-nums whitespace-nowrap">
                Шаг {lightboxData.step} / {totalSteps}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded font-mono text-xs font-semibold text-white bg-[#FF5A00] tabular-nums whitespace-nowrap">
                Кадр {lightboxData.frame} / {lightboxData.totalFrames}
              </span>
              <h3
                id="lightbox-title"
                className="text-sm sm:text-base font-semibold truncate"
              >
                {lightboxData.title}
              </h3>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={`${CDN_BASE_URL}${lightboxData.filename}`}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white/90 hover:text-white border border-white/20 hover:border-white/40 rounded-md transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Оригинал ({lightboxData.filename})</span>
              </a>
              <button
                type="button"
                onClick={() => setLightboxStep(null)}
                aria-label="Закрыть полноэкранный просмотр"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium text-white bg-white/10 hover:bg-white/20 rounded-md transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Закрыть</span>
              </button>
            </div>
          </div>

          {/* Lightbox image stage */}
          <div
            className="flex-1 min-h-0 relative flex items-center justify-center p-3 sm:p-6"
            onClick={(e) => {
              if (e.target === e.currentTarget) setLightboxStep(null);
            }}
          >
            <ResilientImage
              filename={lightboxData.filename}
              alt={`Полноэкранный скриншот — Шаг ${lightboxData.step} (Кадр ${lightboxData.frame}): ${lightboxData.title}`}
              className="max-w-full max-h-full object-contain rounded"
            />
          </div>

          {/* Lightbox bottom bar */}
          <div className="px-4 sm:px-6 py-4 border-t border-white/10 bg-[#111111] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-white">
            <div className="space-y-2 max-w-3xl">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-white/60 mr-1">
                  Объекты Outliner:
                </span>
                {lightboxData.objects.map((obj) => (
                  <code
                    key={obj}
                    className="font-mono text-xs text-white bg-white/10 border border-white/15 px-2 py-0.5 rounded"
                  >
                    {obj}
                  </code>
                ))}
              </div>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                {lightboxData.caption}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 w-full sm:flex sm:w-auto sm:items-center sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setLightboxStep((prev) =>
                    prev === null ? 1 : prev <= 1 ? totalSteps : prev - 1,
                  )
                }
                aria-label="Предыдущий кадр в полноэкранном режиме"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 text-xs sm:text-sm font-medium text-white bg-white/10 hover:bg-white/20 rounded-xl sm:rounded-lg transition-colors whitespace-nowrap"
              >
                <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Назад</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setLightboxStep((prev) =>
                    prev === null ? 1 : prev >= totalSteps ? 1 : prev + 1,
                  )
                }
                aria-label="Следующий кадр в полноэкранном режиме"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 text-xs sm:text-sm font-semibold text-white bg-[#FF5A00] hover:bg-[#E04F00] rounded-xl sm:rounded-lg transition-colors whitespace-nowrap"
              >
                <span>Вперёд</span>
                <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
