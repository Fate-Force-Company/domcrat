/**
 * Проект: Интерактивный 3D-веб-сайт «Гидравлический бутылочный домкрат»
 * Главный автор проекта и исходного кода: Фатеев Александр Алексеевич
 */

import { Download, ExternalLink } from 'lucide-react';
import {
  CDN_BASE_URL,
  GITHUB_REPO_URL,
  MODEL_FILENAME,
  PROTOCOL_FILENAME,
} from '../utils/assets';

export function Footer() {
  return (
    <footer className="bg-white border-t border-[#E5E7EB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5 min-w-0">
          <p className="font-display text-base font-semibold text-[#111111] leading-snug">
            3D-моделирование и анимация гидравлического бутылочного домкрата в Blender
          </p>
          <p className="text-xs sm:text-sm text-[#555555]">
            Учебная инженерная работа · Прототип Stayer Red Force (арт. 43152-2) · WebGL / Three.js
          </p>
        </div>

        {/* Mobile: full-width orange CTA on top, 2-column secondary buttons below. Desktop: single neat line */}
        <div className="flex flex-col md:flex-row md:items-center gap-2.5 md:gap-3 w-full md:w-auto shrink-0">
          <a
            href={`${CDN_BASE_URL}${MODEL_FILENAME}`}
            download={MODEL_FILENAME}
            className="md:order-3 inline-flex items-center justify-center gap-2 w-full md:w-auto px-4 py-2.5 md:py-2 text-sm font-semibold text-white bg-[#FF5A00] hover:bg-[#E04F00] rounded-xl md:rounded-lg transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00] focus-visible:ring-offset-2"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Скачать domkrat.glb</span>
          </a>

          <div className="grid grid-cols-2 gap-2.5 w-full md:contents">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="md:order-1 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2.5 md:py-2 text-xs sm:text-sm font-medium text-[#111111] bg-white hover:bg-[#F7F7F8] border border-[#E5E7EB] rounded-xl md:rounded-lg transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00]"
            >
              <ExternalLink className="w-4 h-4 text-[#555555] shrink-0" aria-hidden="true" />
              <span>GitHub</span>
            </a>

            <a
              href={`${CDN_BASE_URL}${PROTOCOL_FILENAME}`}
              download={PROTOCOL_FILENAME}
              target="_blank"
              rel="noopener noreferrer"
              className="md:order-2 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2.5 md:py-2 text-xs sm:text-sm font-medium text-[#111111] bg-white hover:bg-[#F7F7F8] border border-[#E5E7EB] rounded-xl md:rounded-lg transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A00]"
            >
              <Download className="w-4 h-4 text-[#FF5A00] shrink-0" aria-hidden="true" />
              <span>Protocol.pdf</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
