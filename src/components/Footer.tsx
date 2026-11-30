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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <p className="font-display text-base font-bold text-[#111111]">
            3D-моделирование и анимация гидравлического бутылочного домкрата в Blender
          </p>
          <p className="text-xs sm:text-sm text-[#555555]">
            Учебная инженерная работа · Прототип Stayer Red Force (арт. 43152-2) · WebGL / Three.js
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#111111] bg-white hover:bg-[#F7F7F8] border border-[#E5E7EB] rounded-md transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-4 h-4 text-[#555555]" aria-hidden="true" />
            <span>Репозиторий GitHub</span>
          </a>

          <a
            href={`${CDN_BASE_URL}${PROTOCOL_FILENAME}`}
            download={PROTOCOL_FILENAME}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#111111] bg-white hover:bg-[#F7F7F8] border border-[#E5E7EB] rounded-md transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#FF5A00]" aria-hidden="true" />
            <span>Protocol.pdf</span>
          </a>

          <a
            href={`${CDN_BASE_URL}${MODEL_FILENAME}`}
            download={MODEL_FILENAME}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#FF5A00] hover:bg-[#E04F00] rounded-md transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>domkrat.glb</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
