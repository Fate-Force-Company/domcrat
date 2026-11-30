/**
 * Проект: Интерактивный 3D-веб-сайт «Гидравлический бутылочный домкрат»
 * Главный автор проекта и исходного кода: Фатеев Александр Алексеевич
 */

import { useEffect, useMemo, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { getAssetUrls } from '../utils/assets';

interface ResilientImageProps {
  filename: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  decoding?: 'async' | 'sync' | 'auto';
}

export function ResilientImage({
  filename,
  alt,
  className = '',
  loading = 'eager',
  decoding = 'async',
}: ResilientImageProps) {
  const urls = useMemo(() => getAssetUrls(filename), [filename]);
  const [sourceIndex, setSourceIndex] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSourceIndex(0);
    setFailed(false);
  }, [filename]);

  const handleError = () => {
    if (sourceIndex + 1 < urls.length) {
      setSourceIndex((prev) => prev + 1);
    } else {
      setFailed(true);
    }
  };

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-[#F7F7F8] text-[#555555] p-6 text-center ${className}`}
      >
        <ImageOff className="w-6 h-6 text-[#FF5A00]" aria-hidden="true" />
        <span className="text-xs font-mono">
          Не удалось загрузить {filename}
        </span>
      </div>
    );
  }

  return (
    <img
      src={urls[sourceIndex]}
      alt={alt}
      loading={loading}
      decoding={decoding}
      referrerPolicy="no-referrer"
      onError={handleError}
      className={className}
    />
  );
}
