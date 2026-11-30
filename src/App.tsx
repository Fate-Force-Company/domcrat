/**
 * Проект: Интерактивный 3D-веб-сайт «Гидравлический бутылочный домкрат»
 * Главный автор проекта и исходного кода: Фатеев Александр Алексеевич
 */

import { Header } from './components/Header';
import { JackViewer3D } from './components/JackViewer3D';
import { TheorySection } from './components/TheorySection';
import { ProtocolSection } from './components/ProtocolSection';
import { AnimationSection } from './components/AnimationSection';
import { Footer } from './components/Footer';

export default function App() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111111] overflow-x-hidden">
      <Header />
      <main className="flex-1 min-w-0">
        <JackViewer3D />
        <TheorySection />
        <ProtocolSection />
        <AnimationSection />
      </main>
      <Footer />
    </div>
  );
}
