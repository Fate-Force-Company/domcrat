/**
 * Проект: Интерактивный 3D-веб-сайт «Гидравлический бутылочный домкрат»
 * Главный автор проекта и исходного кода: Фатеев Александр Алексеевич
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  RefreshCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { MODELING_STEPS } from '../data/projectData';
import {
  CDN_BASE_URL,
  PROTOCOL_FILENAME,
  RAW_BASE_URL,
  clampStep,
  clampZoom,
  computePdfEffectiveScale,
  fetchArrayBufferWithFallback,
} from '../utils/assets';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type PdfStatus = 'loading' | 'ready' | 'error';

export function ProtocolSection() {
  const [openStep, setOpenStep] = useState<string>('01');

  // PDF.js state
  const [pdfStatus, setPdfStatus] = useState<PdfStatus>('loading');
  const [pdfProgress, setPdfProgress] = useState(0);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [zoom, setZoom] = useState(1.0);
  const [reloadCount, setReloadCount] = useState(0);
  const [isRenderingPage, setIsRenderingPage] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewerContainerRef = useRef<HTMLDivElement | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);
  const [containerWidth, setContainerWidth] = useState(820);

  const primaryPdfUrl = `${CDN_BASE_URL}${PROTOCOL_FILENAME}`;
  const fallbackPdfUrl = `${RAW_BASE_URL}${PROTOCOL_FILENAME}`;

  // Observe real inner content width of PDF container (subtracting actual CSS padding + border)
  useEffect(() => {
    const el = viewerContainerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const style = window.getComputedStyle(el);
      const padX =
        (parseFloat(style.paddingLeft) || 0) +
        (parseFloat(style.paddingRight) || 0);
      // Subtract 4px (2px page border + 2px rounding safety margin) so zoom=100% never triggers horizontal scroll
      const nextWidth = Math.max(200, Math.floor(el.clientWidth - padX - 4));
      setContainerWidth(nextWidth);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Load Protocol.pdf via jsDelivr -> raw.githubusercontent -> local fallback
  useEffect(() => {
    let cancelled = false;
    const abortController = new AbortController();
    let loadedDoc: pdfjsLib.PDFDocumentProxy | null = null;

    (async () => {
      try {
        setPdfStatus('loading');
        setPdfError(null);
        setPdfProgress(10);

        const { buffer } = await fetchArrayBufferWithFallback(PROTOCOL_FILENAME, {
          signal: abortController.signal,
          onProgress: (pct) => {
            if (!cancelled) setPdfProgress(Math.max(10, pct));
          },
        });

        if (cancelled) return;

        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
        const doc = await loadingTask.promise;

        if (cancelled) {
          doc.destroy();
          return;
        }

        loadedDoc = doc;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setPageNumber(1);
        setPdfProgress(100);
        setPdfStatus('ready');
      } catch (err) {
        if (cancelled || abortController.signal.aborted) return;
        console.error('Ошибка загрузки Protocol.pdf:', err);
        setPdfStatus('error');
        setPdfError(
          'Не удалось отрендерить Protocol.pdf встроенным просмотрщиком. Вы можете открыть или скачать документ напрямую.',
        );
      }
    })();

    return () => {
      cancelled = true;
      abortController.abort();
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore cancellation noise
        }
      }
      if (loadedDoc) {
        loadedDoc.destroy();
      }
    };
  }, [reloadCount]);

  // Render active PDF page onto high-DPI canvas
  useEffect(() => {
    if (!pdfDoc || pdfStatus !== 'ready') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;

    (async () => {
      try {
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
          renderTaskRef.current = null;
        }

        setIsRenderingPage(true);
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const effectiveScale = computePdfEffectiveScale(
          containerWidth,
          baseViewport.width,
          zoom,
          920,
        );
        const viewport = page.getViewport({ scale: effectiveScale });

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const context = canvas.getContext('2d');
        if (!context) return;

        const cssWidth = Math.floor(viewport.width);
        const cssHeight = Math.floor(viewport.height);
        canvas.width = Math.floor(cssWidth * dpr);
        canvas.height = Math.floor(cssHeight * dpr);
        canvas.style.width = `${cssWidth}px`;
        canvas.style.height = `${cssHeight}px`;

        const renderContext = {
          canvasContext: context,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        };

        const renderTask = page.render(renderContext);
        renderTaskRef.current = renderTask;
        await renderTask.promise;

        if (!cancelled) {
          setIsRenderingPage(false);
        }
      } catch (err) {
        if (
          err &&
          typeof err === 'object' &&
          'name' in err &&
          (err as { name: string }).name === 'RenderingCancelledException'
        ) {
          return;
        }
        if (!cancelled) {
          console.error('Ошибка рендеринга страницы PDF:', err);
          setIsRenderingPage(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
    };
  }, [pdfDoc, pdfStatus, pageNumber, zoom, containerWidth]);

  const handlePrevPage = useCallback(() => {
    setPageNumber((prev) => clampStep(prev - 1, numPages));
  }, [numPages]);

  const handleNextPage = useCallback(() => {
    setPageNumber((prev) => clampStep(prev + 1, numPages));
  }, [numPages]);

  const handleZoomOut = useCallback(() => {
    setZoom((prev) => clampZoom(prev - 0.2));
  }, []);

  const handleZoomIn = useCallback(() => {
    setZoom((prev) => clampZoom(prev + 0.2));
  }, []);

  const handleZoomReset = useCallback(() => {
    setZoom(1.0);
  }, []);

  return (
    <section
      id="protocol"
      aria-labelledby="protocol-heading"
      className="py-10 md:py-16 bg-white border-t border-[#E5E7EB]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 md:space-y-12">
        {/* Section header */}
        <div className="max-w-3xl space-y-2.5">
          <p className="text-xs font-mono text-[#FF5A00]">
            Этап I · Полигональное моделирование, материалы и рендер
          </p>
          <h2
            id="protocol-heading"
            className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-[#111111] text-balance"
          >
            Процесс создания 3D-модели в Blender (Протокол)
          </h2>
          <p className="text-sm sm:text-base text-[#555555] leading-relaxed">
            Краткий структурированный конспект семи этапов построения модели и встроенный просмотр оригинального учебного протокола <span className="font-mono text-[#111111]">Protocol.pdf</span>.
          </p>
        </div>

        {/* 1. Interactive Modeling Steps Accordion (01-07) */}
        <div className="space-y-3.5 sm:space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-lg sm:text-xl font-semibold text-[#111111]">
              Конспект этапов моделирования (01–07)
            </h3>
            <span className="text-xs font-mono text-[#555555] hidden sm:inline">
              Нажмите на этап для подробностей
            </span>
          </div>

          <div className="border border-[#E5E7EB] rounded-2xl divide-y divide-[#E5E7EB] overflow-hidden bg-white">
            {MODELING_STEPS.map((step) => {
              const isOpen = openStep === step.number;
              const contentId = `modeling-step-${step.number}`;
              return (
                <div key={step.number}>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenStep((prev) =>
                        prev === step.number ? '' : step.number,
                      )
                    }
                    aria-expanded={isOpen}
                    aria-controls={contentId}
                    className={`w-full text-left px-4 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-3 sm:gap-4 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FF5A00] ${
                      isOpen ? 'bg-[#F7F7F8]' : 'bg-white hover:bg-[#F7F7F8]/70'
                    }`}
                  >
                    <div className="flex items-baseline gap-3 sm:gap-4 min-w-0">
                      <span
                        className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                          isOpen ? 'text-[#FF5A00]' : 'text-[#555555]'
                        }`}
                      >
                        {step.number}
                      </span>
                      <div className="min-w-0">
                        <span className="block text-sm sm:text-base font-semibold text-[#111111]">
                          {step.title}
                        </span>
                        <span className="block text-xs sm:text-sm text-[#555555] mt-0.5 line-clamp-2 sm:truncate">
                          {step.summary}
                        </span>
                      </div>
                    </div>

                    <ChevronDown
                      className={`w-5 h-5 shrink-0 transition-transform duration-150 ${
                        isOpen
                          ? 'rotate-180 text-[#FF5A00]'
                          : 'text-[#555555]'
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {isOpen && (
                    <div
                      id={contentId}
                      className="px-4 sm:px-6 pb-5 sm:pb-6 pt-2 bg-[#F7F7F8] border-t border-[#E5E7EB]/60"
                    >
                      <div className="sm:pl-9 space-y-3.5 sm:space-y-4">
                        <p className="text-sm sm:text-base text-[#111111]/85 leading-relaxed max-w-4xl">
                          {step.details}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <span className="text-xs text-[#555555] mr-1">
                            Инструменты и клавиши:
                          </span>
                          {step.hotkeys.map((key) => (
                            <kbd
                              key={key}
                              className="font-mono text-xs text-[#111111] bg-white border border-[#E5E7EB] px-2 py-0.5 rounded-md"
                            >
                              {key}
                            </kbd>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Embedded High-DPI PDF.js Viewer for Protocol.pdf */}
        <div className="space-y-3.5 sm:space-y-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-2">
            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-[#111111]">
                Оригинальный протокол моделирования
              </h3>
              <p className="text-xs sm:text-sm text-[#555555] mt-0.5">
                Файл <span className="font-mono">Protocol.pdf</span> из репозитория проекта со скриншотами каждого шага в Blender
              </p>
            </div>
            <a
              href={primaryPdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#FF5A00] hover:bg-[#E04F00] rounded-lg transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00] focus-visible:ring-offset-2"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
              <span>Открыть / Скачать Protocol.pdf</span>
            </a>
          </div>

          <div
            data-testid="pdf-viewer"
            data-state={pdfStatus}
            className="border border-[#E5E7EB] rounded-2xl overflow-hidden bg-[#F7F7F8]"
          >
            {/* PDF Toolbar: 2 clean non-overflowing rows on mobile (< md), 1 clean row on desktop (>= md) */}
            <div className="bg-white border-b border-[#E5E7EB] p-3 sm:px-4 sm:py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 md:gap-3">
              {/* Row 1 (mobile): ← Пред. | 1 / 19 | След. → */}
              <div className="flex items-center justify-between md:justify-start gap-2 w-full md:w-auto">
                <button
                  type="button"
                  onClick={handlePrevPage}
                  disabled={pdfStatus !== 'ready' || pageNumber <= 1}
                  aria-label="Предыдущая страница протокола"
                  className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium text-[#111111] bg-white hover:bg-[#F7F7F8] border border-[#E5E7EB] rounded-lg disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00]"
                >
                  <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="md:hidden">Пред.</span>
                  <span className="hidden md:inline">Предыдущая</span>
                </button>

                <span
                  data-testid="pdf-page-indicator"
                  className="px-1.5 sm:px-2.5 text-xs sm:text-sm font-mono font-medium text-[#111111] tabular-nums whitespace-nowrap shrink-0 text-center"
                >
                  {pdfStatus === 'ready' ? (
                    <>
                      <span className="md:hidden">
                        {pageNumber} / {numPages}
                      </span>
                      <span className="hidden md:inline">
                        Стр. {pageNumber} из {numPages}
                      </span>
                    </>
                  ) : (
                    'Загрузка…'
                  )}
                </span>

                <button
                  type="button"
                  onClick={handleNextPage}
                  disabled={pdfStatus !== 'ready' || pageNumber >= numPages}
                  aria-label="Следующая страница протокола"
                  className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium text-[#111111] bg-white hover:bg-[#F7F7F8] border border-[#E5E7EB] rounded-lg disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00]"
                >
                  <span className="md:hidden">След.</span>
                  <span className="hidden md:inline">Следующая</span>
                  <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {/* Row 2 (mobile): Zoom group on left + compact Открыть PDF on right */}
              <div className="flex items-center justify-between md:justify-end gap-2 w-full md:w-auto">
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleZoomOut}
                    disabled={pdfStatus !== 'ready' || zoom <= 0.6}
                    aria-label="Уменьшить масштаб PDF"
                    className="inline-flex items-center justify-center w-8 h-8 text-[#111111] bg-white hover:bg-[#F7F7F8] border border-[#E5E7EB] rounded-lg disabled:opacity-40 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00]"
                  >
                    <ZoomOut className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleZoomReset}
                    disabled={pdfStatus !== 'ready'}
                    aria-label="Сбросить масштаб PDF к 100%"
                    className="px-2.5 h-8 text-xs font-mono text-[#111111] bg-white hover:bg-[#F7F7F8] border border-[#E5E7EB] rounded-lg tabular-nums disabled:opacity-40 transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00]"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={handleZoomIn}
                    disabled={pdfStatus !== 'ready' || zoom >= 2.2}
                    aria-label="Увеличить масштаб PDF"
                    className="inline-flex items-center justify-center w-8 h-8 text-[#111111] bg-white hover:bg-[#F7F7F8] border border-[#E5E7EB] rounded-lg disabled:opacity-40 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00]"
                  >
                    <ZoomIn className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <a
                  href={primaryPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="md:hidden inline-flex items-center gap-1.5 px-3 h-8 text-xs font-semibold text-white bg-[#FF5A00] hover:bg-[#E04F00] rounded-lg transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00]"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Открыть PDF</span>
                </a>
              </div>
            </div>

            {/* Canvas Viewport: auto-heights to rendered page proportions with p-3 on mobile, zero horizontal scroll at 100% */}
            <div
              ref={viewerContainerRef}
              data-testid="pdf-viewport-scroll"
              className={`thin-scrollbar relative p-3 sm:p-5 md:p-6 bg-[#F7F7F8] ${
                zoom > 1.01
                  ? 'overflow-auto max-h-[75vh] md:max-h-[780px]'
                  : 'overflow-x-hidden overflow-y-auto md:max-h-[780px]'
              }`}
            >
              {pdfStatus === 'loading' && (
                <div
                  role="status"
                  className="mx-auto w-full max-w-xs py-12 space-y-3 text-center"
                >
                  <FileText
                    className="w-7 h-7 text-[#FF5A00] mx-auto"
                    aria-hidden="true"
                  />
                  <div className="flex items-center justify-between text-xs font-medium text-[#111111]">
                    <span>Загрузка Protocol.pdf</span>
                    <span className="font-mono tabular-nums text-[#FF5A00]">
                      {pdfProgress}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#E5E7EB] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#FF5A00] transition-transform duration-150 origin-left"
                      style={{
                        transform: `scaleX(${Math.max(0.08, pdfProgress / 100)})`,
                      }}
                    />
                  </div>
                </div>
              )}

              {pdfStatus === 'ready' && (
                <div className="relative mx-auto w-fit bg-white border border-[#E5E7EB] shadow-xs rounded-md overflow-hidden">
                  <canvas
                    ref={canvasRef}
                    data-testid="pdf-canvas"
                    aria-label={`Страница ${pageNumber} из ${numPages} документа Protocol.pdf`}
                    className="block"
                  />
                  {isRenderingPage && (
                    <div className="absolute inset-0 bg-white/60 flex items-center justify-center">
                      <span className="text-xs font-mono text-[#555555] bg-white border border-[#E5E7EB] px-3 py-1.5 rounded-lg">
                        Отрисовка страницы…
                      </span>
                    </div>
                  )}
                </div>
              )}

              {pdfStatus === 'error' && (
                <div className="my-auto w-full max-w-2xl py-8 space-y-5 text-center">
                  <div className="bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-4">
                    <AlertCircle
                      className="w-7 h-7 text-[#FF5A00] mx-auto"
                      aria-hidden="true"
                    />
                    <div className="space-y-1">
                      <h4 className="text-base font-semibold text-[#111111]">
                        Резервный режим просмотра Protocol.pdf
                      </h4>
                      <p className="text-sm text-[#555555]">
                        {pdfError}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => setReloadCount((c) => c + 1)}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#111111] bg-white hover:bg-[#F7F7F8] border border-[#E5E7EB] rounded-md transition-colors"
                      >
                        <RefreshCw className="w-4 h-4" aria-hidden="true" />
                        <span>Повторить загрузку</span>
                      </button>
                      <a
                        href={primaryPdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#FF5A00] hover:bg-[#E04F00] rounded-md transition-colors"
                      >
                        <Download className="w-4 h-4" aria-hidden="true" />
                        <span>Скачать (jsDelivr CDN)</span>
                      </a>
                      <a
                        href={fallbackPdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#111111] bg-white hover:bg-[#F7F7F8] border border-[#E5E7EB] rounded-md transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                        <span>Открыть (GitHub Raw)</span>
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
