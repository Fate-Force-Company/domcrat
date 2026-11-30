import { Header } from './components/Header';
import { JackViewer3D } from './components/JackViewer3D';
import { TheorySection } from './components/TheorySection';
import { ProtocolSection } from './components/ProtocolSection';
import { AnimationSection } from './components/AnimationSection';
import { Footer } from './components/Footer';

export default function App() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111111]">
      <Header />
      <main className="flex-1">
        <JackViewer3D />
        <TheorySection />
        <ProtocolSection />
        <AnimationSection />
      </main>
      <Footer />
    </div>
  );
}
