import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, Environment, useGLTF, Center, ContactShadows } from '@react-three/drei';
import { Suspense, useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { motion } from 'framer-motion';
import {
  RotateCcw, ZoomIn, ZoomOut, Maximize2, Image as ImageIcon, Download,
  Code, Loader2, Box, Camera
} from 'lucide-react';
import { useModelViewer, type ViewerControls } from '@/hooks/useModelViewer';

interface LoadedModelProps {
  url: string;
  autoRotate: boolean;
  zoom: number;
}

function LoadedModel({ url, autoRotate, zoom }: LoadedModelProps) {
  const { scene } = useGLTF(url);
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (groupRef.current && autoRotate) {
      groupRef.current.rotation.y += 0.005;
    }
  });

  useEffect(() => {
    if (groupRef.current) {
      groupRef.current.scale.setScalar(zoom);
    }
  }, [zoom]);

  return (
    <group ref={groupRef}>
      <Center>
        <primitive object={scene} />
      </Center>
    </group>
  );
}

function PlaceholderModel({ autoRotate, zoom }: { autoRotate: boolean; zoom: number }) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    if (meshRef.current && autoRotate) {
      meshRef.current.rotation.y += 0.005;
    }
  });

  useEffect(() => {
    if (meshRef.current) {
      meshRef.current.scale.setScalar(zoom);
    }
  }, [zoom]);

  return (
    <group>
      <mesh ref={meshRef} castShadow>
        <torusKnotGeometry args={[1, 0.35, 128, 32]} />
        <meshPhysicalMaterial
          color="#1a1a1a"
          metalness={0.9}
          roughness={0.1}
          clearcoat={1}
          clearcoatRoughness={0}
          envMapIntensity={1.5}
        />
      </mesh>

      {/* Red accent ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.8, 0.02, 16, 100]} />
        <meshBasicMaterial color="#dc2626" transparent opacity={0.6} />
      </mesh>
    </group>
  );
}

function LoadingSpinner() {
  return (
    <mesh>
      <boxGeometry args={[0.5, 0.5, 0.5]} />
      <meshBasicMaterial color="#dc2626" wireframe />
    </mesh>
  );
}

interface ViewerSceneProps {
  modelUrl: string | null;
  controls: ViewerControls;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
}

function ViewerScene({ modelUrl, controls, onCanvasReady }: ViewerSceneProps) {
  const bgColor = controls.background === 'dark' ? '#0a0a0a' :
    controls.background === 'light' ? '#f5f5f5' :
      controls.background === 'gradient' ? '#1a1a2e' :
        'transparent';

  return (
    <Canvas
      camera={{ position: [0, 0, 5], fov: 45 }}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      style={{ background: bgColor }}
      onCreated={({ gl }) => {
        onCanvasReady?.(gl.domElement);
      }}
    >
      <Suspense fallback={<LoadingSpinner />}>
        <ambientLight intensity={0.4} />
        <directionalLight position={[10, 10, 5]} intensity={1} castShadow />
        <pointLight position={[-10, -10, -10]} intensity={0.5} color="#dc2626" />
        <spotLight position={[5, 5, 5]} angle={0.3} penumbra={1} intensity={1} color="#dc2626" />

        {modelUrl ? (
          <LoadedModel url={modelUrl} autoRotate={controls.autoRotate} zoom={controls.zoom} />
        ) : (
          <PlaceholderModel autoRotate={controls.autoRotate} zoom={controls.zoom} />
        )}

        <ContactShadows
          position={[0, -1.5, 0]}
          opacity={0.5}
          scale={10}
          blur={2}
          far={4}
        />

        <OrbitControls
          enablePan={true}
          enableZoom={true}
          autoRotate={false} // We handle auto-rotate manually
        />
        <Environment preset="city" />
      </Suspense>
    </Canvas>
  );
}

interface ViewerSectionProps {
  projectId?: string | null;
  modelUrl?: string | null;
}

export default function ViewerSection({ projectId, modelUrl: externalModelUrl }: ViewerSectionProps) {
  const {
    modelUrl: loadedModelUrl,
    isLoading,
    controls,
    modelInfo,
    toggleAutoRotate,
    zoomIn,
    zoomOut,
    resetZoom,
    cycleBackground,
    loadModel,
  } = useModelViewer(projectId || null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Use external URL if provided, otherwise use loaded URL
  const displayModelUrl = externalModelUrl || loadedModelUrl;

  // Load model on mount if projectId provided
  useEffect(() => {
    if (projectId) {
      loadModel();
    }
  }, [projectId, loadModel]);

  const handleFullscreen = async () => {
    if (!containerRef.current) return;

    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const handleScreenshot = () => {
    if (!canvasRef.current) return;

    try {
      const dataUrl = canvasRef.current.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = 'model-screenshot.png';
      link.href = dataUrl;
      link.click();
    } catch (error) {
      console.error('Screenshot failed:', error);
    }
  };

  const controlButtons = [
    { icon: RotateCcw, label: 'Auto-rotate', action: toggleAutoRotate, active: controls.autoRotate },
    { icon: ZoomIn, label: 'Zoom in', action: zoomIn },
    { icon: ZoomOut, label: 'Zoom out', action: zoomOut },
    { icon: Maximize2, label: 'Fullscreen', action: handleFullscreen },
    { icon: ImageIcon, label: 'Background', action: cycleBackground },
    { icon: Camera, label: 'Screenshot', action: handleScreenshot },
  ];

  return (
    <section id="viewer" className="relative py-32 overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-b from-background via-card to-background" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1000px] h-[1000px] rounded-full bg-primary/5 blur-[150px]" />

      <div className="section-container relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          <span className="text-primary font-medium mb-4 block">3D VIEWER</span>
          <h2 className="font-display text-4xl md:text-6xl font-bold text-gradient mb-6">
            Interactive Experience
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Explore your 3D model with full control — rotate, zoom, and inspect every detail
          </p>
        </motion.div>

        {/* Viewer Container */}
        <motion.div
          ref={containerRef}
          initial={{ opacity: 0, y: 50 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className={`relative max-w-5xl mx-auto ${isFullscreen ? 'fixed inset-0 z-50 max-w-none' : ''}`}
        >
          {/* Main viewer */}
          <div className={`glass-card-strong overflow-hidden glow-border ${isFullscreen ? 'rounded-none h-full' : 'rounded-3xl'}`}>
            <div className={`relative ${isFullscreen ? 'h-full' : 'aspect-[16/10]'}`}>
              {isLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-card/80 z-20">
                  <Loader2 className="w-12 h-12 text-primary animate-spin" />
                </div>
              )}

              <ViewerScene
                modelUrl={displayModelUrl}
                controls={controls}
                onCanvasReady={(canvas) => { canvasRef.current = canvas; }}
              />

              {/* Overlay controls */}
              <div className="absolute top-6 right-6 flex flex-col gap-2">
                {controlButtons.map((control, i) => (
                  <motion.button
                    key={i}
                    initial={{ opacity: 0, x: 20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.5 + i * 0.1 }}
                    whileHover={{ scale: 1.1 }}
                    onClick={control.action}
                    className={`w-12 h-12 rounded-xl glass-card flex items-center justify-center transition-colors ${control.active ? 'bg-primary/20 border border-primary' : 'hover:bg-card'
                      }`}
                    title={control.label}
                  >
                    <control.icon className={`w-5 h-5 ${control.active ? 'text-primary' : 'text-foreground'}`} />
                  </motion.button>
                ))}
              </div>

              {/* Export button */}
              <div className="absolute top-6 left-6">
                <motion.button
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  whileHover={{ scale: 1.05 }}
                  onClick={() => setShowExportMenu(!showExportMenu)}
                  className="px-4 py-2 rounded-xl glass-card flex items-center gap-2 hover:bg-card transition-colors"
                >
                  <Download className="w-5 h-5" />
                  Export
                </motion.button>

                {showExportMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="absolute top-full left-0 mt-2 glass-card-strong rounded-xl p-2 min-w-[160px]"
                  >
                    {['GLB', 'OBJ', 'FBX', 'USDZ'].map((format) => (
                      <button
                        key={format}
                        className="w-full px-3 py-2 text-left rounded-lg hover:bg-muted transition-colors flex items-center gap-2"
                      >
                        <Box className="w-4 h-4" />
                        {format}
                      </button>
                    ))}
                    <div className="border-t border-border my-2" />
                    <button className="w-full px-3 py-2 text-left rounded-lg hover:bg-muted transition-colors flex items-center gap-2">
                      <Code className="w-4 h-4" />
                      Embed Code
                    </button>
                  </motion.div>
                )}
              </div>

              {/* Bottom info bar */}
              <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-card/90 to-transparent">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-xl font-bold">
                      {modelInfo?.name || 'Interactive 3D Model'}
                    </h3>
                    <p className="text-muted-foreground text-sm">
                      {displayModelUrl ? 'AI Generated Model' : 'Demo Preview'}
                      {modelInfo?.polyCount && ` • ${(modelInfo.polyCount / 1000).toFixed(1)}K polygons`}
                      {modelInfo?.source && ` • ${modelInfo.source}`}
                    </p>
                  </div>
                  <div className="flex gap-3">
                    <span className="px-3 py-1 rounded-full glass-card text-sm">WebGL</span>
                    <span className="px-3 py-1 rounded-full glass-card text-sm">
                      {modelInfo?.format || 'glTF 2.0'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Floating panels */}
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="absolute -left-8 top-1/4 glass-card-strong p-4 rounded-2xl hidden xl:block"
          >
            <div className="text-sm text-muted-foreground mb-2">Quality</div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-500" />
              <span className="font-medium">High</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.5 }}
            className="absolute -right-8 top-1/3 glass-card-strong p-4 rounded-2xl hidden xl:block"
          >
            <div className="text-sm text-muted-foreground mb-2">Zoom</div>
            <div className="font-display text-2xl font-bold">{Math.round(controls.zoom * 100)}%</div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.6 }}
            className="absolute -bottom-4 left-1/4 glass-card-strong p-4 rounded-2xl hidden lg:block"
          >
            <div className="text-sm text-muted-foreground mb-2">Background</div>
            <div className="font-medium capitalize">{controls.background}</div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
