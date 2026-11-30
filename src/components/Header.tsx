/**
 * Проект: Интерактивный 3D-веб-сайт «Гидравлический бутылочный домкрат»
 * Главный автор проекта и исходного кода: Фатеев Александр Алексеевич
 */

import { useState } from 'react';
import { Download, Menu, X } from 'lucide-react';
import { CDN_BASE_URL, MODEL_FILENAME } from '../utils/assets';

const NAV_LINKS = [
  { href: '#model', label: '3D-модель' },
  { href: '#theory', label: 'Теория' },
  { href: '#protocol', label: 'Создание модели (Протокол)' },
  { href: '#animation', label: 'Создание анимации' },
];

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="fixed top-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-xs border-b border-[#E5E7EB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#model"
          onClick={() => setMobileOpen(false)}
          className="font-display text-base sm:text-lg font-bold tracking-tight text-[#111111] whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00] focus-visible:ring-offset-2 rounded"
        >
          Домкрат <span className="text-[#FF5A00]">3D</span>
        </a>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav
          aria-label="Основная навигация"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#555555]"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap shrink-0 py-1 hover:text-[#111111] transition-colors duration-150 border-b-2 border-transparent hover:border-[#FF5A00] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00] focus-visible:ring-offset-2 rounded-xs"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 primary action (desktop) + mobile drawer toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href={`${CDN_BASE_URL}${MODEL_FILENAME}`}
            download={MODEL_FILENAME}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#FF5A00] hover:bg-[#E04F00] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00] focus-visible:ring-offset-2"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Скачать GLB</span>
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-menu"
            aria-label={mobileOpen ? 'Закрыть меню навигации' : 'Открыть меню навигации'}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#E5E7EB] bg-white text-[#111111] hover:border-[#FF5A00]/60 hover:text-[#FF5A00] active:bg-[#F7F7F8] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00] [-webkit-tap-highlight-color:transparent]"
          >
            {mobileOpen ? (
              <X className="w-4.5 h-4.5" aria-hidden="true" />
            ) : (
              <Menu className="w-4.5 h-4.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Smooth collapsible mobile navigation panel */}
      <div
        id="mobile-nav-menu"
        aria-hidden={!mobileOpen}
        className={`lg:hidden grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
          mobileOpen
            ? 'grid-rows-[1fr] opacity-100 visible'
            : 'grid-rows-[0fr] opacity-0 invisible pointer-events-none'
        }`}
      >
        <div className="overflow-hidden">
          <nav
            aria-label="Мобильная навигация"
            className="border-t border-[#E5E7EB] bg-white px-4 py-3 space-y-1 shadow-sm"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                tabIndex={mobileOpen ? 0 : -1}
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2.5 text-sm font-medium text-[#111111] hover:bg-[#F7F7F8] hover:text-[#FF5A00] rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00]"
              >
                {link.label}
              </a>
            ))}
            <a
              href={`${CDN_BASE_URL}${MODEL_FILENAME}`}
              download={MODEL_FILENAME}
              tabIndex={mobileOpen ? 0 : -1}
              onClick={() => setMobileOpen(false)}
              className="mt-2 flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-semibold text-white bg-[#FF5A00] hover:bg-[#E04F00] rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00] focus-visible:ring-offset-1"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Скачать domkrat.glb</span>
            </a>
          </nav>
        </div>
      </div>
    </header>
  );
}
