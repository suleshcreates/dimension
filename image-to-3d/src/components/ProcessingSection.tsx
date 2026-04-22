import { motion } from 'framer-motion';
import { useState, useEffect } from 'react';
import { Scan, Box, Download, CheckCircle2, XCircle, Loader2, Play, AlertCircle, Cpu } from 'lucide-react';
import { useProcessing, type ProcessingStage } from '@/hooks/useProcessing';
import { getProjectAssets, getSignedUrl } from '@/lib/upload';

// Stage icons matching new TripoSR stages
const STAGE_ICONS: Record<string, any> = {
  preprocess: Scan,
  inference: Cpu,
  mesh: Box,
  export: Download,
};

interface ProcessingSectionProps {
  projectId?: string;
  onComplete?: (modelUrl: string) => void;
}

export default function ProcessingSection({ projectId, onComplete }: ProcessingSectionProps) {
  const [assets, setAssets] = useState<any[]>([]);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const {
    stages,
    isProcessing,
    progress,
    isComplete,
    isFailed,
    error,
    start,
    modelUrl,
    isApiAvailable
  } = useProcessing(projectId || null);

  // Notify parent when complete
  useEffect(() => {
    if (isComplete && modelUrl && onComplete) {
      onComplete(modelUrl);
    }
  }, [isComplete, modelUrl, onComplete]);
  useEffect(() => {
    async function fetchAssets() {
      if (!projectId) return;
      const data = await getProjectAssets(projectId);
      setAssets(data);
    }
    fetchAssets();
  }, [projectId]);

  // Handle start processing
  const handleStartProcessing = async () => {
    if (!projectId || assets.length === 0) {
      setStartError('No images uploaded');
      return;
    }

    setIsStarting(true);
    setStartError(null);

    try {
      // Get signed URL for first asset
      const firstAsset = assets[0];
      const signedUrl = await getSignedUrl(firstAsset.file_url);

      if (!signedUrl) {
        setStartError('Failed to access uploaded image');
        setIsStarting(false);
        return;
      }

      // Fetch image and convert to base64 for Meshy API
      console.log('Fetching image from signed URL...');
      let imageData = signedUrl;
      try {
        const response = await fetch(signedUrl);
        if (response.ok) {
          const blob = await response.blob();
          const reader = new FileReader();
          imageData = await new Promise<string>((resolve) => {
            reader.onloadend = () => resolve(reader.result as string);
            reader.readAsDataURL(blob);
          });
          console.log('Converted to base64 data URI');
        }
      } catch (fetchErr) {
        console.warn('Could not convert to base64, using signed URL:', fetchErr);
      }

      const success = await start(imageData);
      if (!success) {
        setStartError('Failed to start processing');
      }
    } catch (err) {
      setStartError('An error occurred');
      console.error(err);
    } finally {
      setIsStarting(false);
    }
  };

  // Use demo stages if no projectId
  const displayStages = projectId ? stages : [
    { id: 'preprocess', label: 'Preprocessing image', progress: 100, status: 'complete' as const },
    { id: 'inference', label: 'Running AI model', progress: 75, status: 'active' as const },
    { id: 'mesh', label: 'Extracting 3D mesh', progress: 0, status: 'pending' as const },
    { id: 'export', label: 'Exporting model', progress: 0, status: 'pending' as const },
  ];

  const showStartButton = projectId && !isProcessing && !isComplete && progress === 0;

  return (
    <section id="processing" className="relative py-32 overflow-hidden">
      {/* Immersive background */}
      <div className="absolute inset-0 bg-gradient-to-b from-card via-background to-card" />

      {/* Animated grid */}
      <div className="absolute inset-0 opacity-10">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: 'radial-gradient(circle at center, hsl(var(--primary)) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />
      </div>

      {/* Central glow */}
      <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full blur-[100px] transition-colors duration-1000 ${isComplete ? 'bg-green-500/20' :
        isFailed ? 'bg-red-500/20' :
          'bg-primary/10 animate-pulse-glow'
        }`} />

      <div className="section-container relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          <span className="text-primary font-medium mb-4 block">PROCESSING</span>
          <h2 className="font-display text-4xl md:text-6xl font-bold text-gradient mb-6">
            {isComplete ? 'Processing Complete!' :
              isFailed ? 'Processing Failed' :
                isProcessing ? 'AI at Work' :
                  'Ready to Process'}
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            {isComplete ? 'Your 3D model is ready! Switch to the View tab to see it.' :
              isFailed ? error || 'Something went wrong. Please try again.' :
                isProcessing ? 'Watch as our neural networks transform your images into stunning 3D models' :
                  assets.length > 0 ? `${assets.length} image(s) ready for processing` : 'Upload images first, then start processing'}
          </p>

          {/* Start button */}
          {showStartButton && (
            <motion.button
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={handleStartProcessing}
              disabled={isStarting || assets.length === 0}
              className="btn-primary mt-8 inline-flex items-center gap-2"
            >
              {isStarting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Starting...
                </>
              ) : (
                <>
                  <Play className="w-5 h-5" />
                  Start AI Processing
                </>
              )}
            </motion.button>
          )}

          {startError && (
            <p className="text-red-500 mt-4">{startError}</p>
          )}
        </motion.div>

        {/* Main processing visualization */}
        <div className="max-w-4xl mx-auto">
          {/* Central orb */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1 }}
            className="relative w-64 h-64 mx-auto mb-16"
          >
            {/* Outer ring */}
            <div className={`absolute inset-0 rounded-full border-2 ${isComplete ? 'border-green-500/20' : 'border-primary/20'
              } animate-spin-slow`} />
            <div className={`absolute inset-4 rounded-full border ${isComplete ? 'border-green-500/30' : 'border-primary/30'
              } animate-spin-slow`} style={{ animationDirection: 'reverse', animationDuration: '12s' }} />
            <div className={`absolute inset-8 rounded-full border ${isComplete ? 'border-green-500/40' : 'border-primary/40'
              } animate-spin-slow`} style={{ animationDuration: '6s' }} />

            {/* Center */}
            <div className={`absolute inset-12 rounded-full flex items-center justify-center shadow-glow-lg ${isComplete ? 'bg-gradient-to-br from-green-500 to-green-700' :
              isFailed ? 'bg-gradient-to-br from-red-500 to-red-700' :
                'bg-gradient-to-br from-red-500 to-red-700'
              }`}>
              {isComplete ? (
                <CheckCircle2 className="w-16 h-16 text-white" />
              ) : isFailed ? (
                <XCircle className="w-16 h-16 text-white" />
              ) : (
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
                >
                  <Box className="w-16 h-16 text-white" />
                </motion.div>
              )}
            </div>

            {/* Orbiting particles - only when processing */}
            {!isComplete && !isFailed && [...Array(6)].map((_, i) => (
              <motion.div
                key={i}
                className="absolute w-3 h-3 rounded-full bg-primary"
                style={{
                  top: '50%',
                  left: '50%',
                }}
                animate={{
                  x: [Math.cos((i / 6) * Math.PI * 2) * 120, Math.cos(((i + 1) / 6) * Math.PI * 2) * 120],
                  y: [Math.sin((i / 6) * Math.PI * 2) * 120, Math.sin(((i + 1) / 6) * Math.PI * 2) * 120],
                }}
                transition={{
                  duration: 4,
                  repeat: Infinity,
                  ease: 'linear',
                  delay: i * 0.5,
                }}
              />
            ))}
          </motion.div>

          {/* Overall progress */}
          {isProcessing && (
            <div className="mb-8 glass-card-strong p-6 rounded-2xl">
              <div className="flex items-center justify-between mb-3">
                <span className="font-medium flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Overall Progress
                </span>
                <span className="text-primary font-bold">{Math.round(progress)}%</span>
              </div>
              <div className="w-full h-3 bg-muted rounded-full overflow-hidden">
                <motion.div
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.5 }}
                  className="h-full bg-gradient-to-r from-red-500 to-red-600 rounded-full"
                />
              </div>
            </div>
          )}

          {/* Processing stages */}
          <div className="space-y-6">
            {displayStages.map((stage, index) => {
              const IconComponent = STAGE_ICONS[stage.id as keyof typeof STAGE_ICONS] || Box;

              return (
                <motion.div
                  key={stage.id}
                  initial={{ opacity: 0, x: -30 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: index * 0.1 }}
                  className={`glass-card-strong p-6 rounded-2xl ${stage.status === 'active' ? 'glow-border' : ''
                    }`}
                >
                  <div className="flex items-center gap-6">
                    <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${stage.status === 'complete' ? 'bg-green-500/20' :
                      stage.status === 'active' ? 'bg-primary/20' : 'bg-muted'
                      }`}>
                      <IconComponent className={`w-7 h-7 ${stage.status === 'complete' ? 'text-green-500' :
                        stage.status === 'active' ? 'text-primary' : 'text-muted-foreground'
                        }`} />
                    </div>

                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <span className={`font-medium ${stage.status === 'pending' ? 'text-muted-foreground' : 'text-foreground'
                          }`}>
                          {stage.label}
                        </span>
                        <span className={`text-sm ${stage.status === 'complete' ? 'text-green-500' :
                          stage.status === 'active' ? 'text-primary' : 'text-muted-foreground'
                          }`}>
                          {stage.status === 'complete' ? 'Complete' :
                            stage.status === 'active' ? `${Math.round(stage.progress)}%` : 'Pending'}
                        </span>
                      </div>

                      <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${stage.progress}%` }}
                          transition={{ duration: 0.5 }}
                          className={`h-full rounded-full ${stage.status === 'complete' ? 'bg-green-500' :
                            stage.status === 'active' ? 'bg-gradient-to-r from-red-500 to-red-600' : 'bg-muted'
                            }`}
                        />
                      </div>
                    </div>
                  </div>

                  {stage.status === 'active' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="mt-4 pt-4 border-t border-border"
                    >
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                        Processing with Meshy.ai neural networks...
                      </div>
                    </motion.div>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
