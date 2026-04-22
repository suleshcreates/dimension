import { motion } from 'framer-motion';
import { useState, useCallback } from 'react';
import { Download, Code, Smartphone, ExternalLink, Check, Copy, X } from 'lucide-react';
import {
  EXPORT_FORMATS,
  downloadModel,
  generateEmbedCode,
  generateReactCode,
  generateShopifyCode
} from '@/lib/export';

interface ExportSectionProps {
  modelUrl?: string | null;
  projectName?: string;
}

export default function ExportSection({ modelUrl, projectName = 'product-model' }: ExportSectionProps) {
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [codeType, setCodeType] = useState<'html' | 'react' | 'shopify'>('html');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);

  const handleDownload = useCallback(async (formatId: string) => {
    if (!modelUrl) {
      alert('No model available for download');
      return;
    }

    setDownloading(formatId);
    const format = EXPORT_FORMATS.find(f => f.id === formatId);
    if (format) {
      await downloadModel(modelUrl, projectName, format);
    }
    setDownloading(null);
  }, [modelUrl, projectName]);

  const getEmbedCode = useCallback(() => {
    const demoUrl = modelUrl || 'https://example.com/model.glb';
    switch (codeType) {
      case 'html':
        return generateEmbedCode(demoUrl);
      case 'react':
        return generateReactCode(demoUrl);
      case 'shopify':
        return generateShopifyCode(demoUrl, projectName);
      default:
        return generateEmbedCode(demoUrl);
    }
  }, [codeType, modelUrl, projectName]);

  const handleCopyCode = useCallback(async () => {
    const code = getEmbedCode();
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [getEmbedCode]);

  const exportOptions = [
    {
      icon: Download,
      title: 'Download 3D Model',
      description: 'Export as glTF, OBJ, or FBX format for use in any 3D software or game engine.',
      formats: EXPORT_FORMATS.slice(0, 4).map(f => f.label),
      cta: 'Download',
      action: () => handleDownload('glb'),
    },
    {
      icon: Code,
      title: 'Embed on Website',
      description: 'Get a simple embed code to add interactive 3D views directly to your e-commerce store.',
      formats: ['HTML', 'React', 'Shopify'],
      cta: 'Get Code',
      action: () => setShowCodeModal(true),
    },
    {
      icon: Smartphone,
      title: 'AR Preview',
      description: 'Let customers view products in their space with augmented reality on iOS and Android.',
      formats: ['iOS AR', 'Android AR'],
      cta: 'Coming Soon',
      disabled: true,
    },
  ];

  return (
    <section id="export" className="relative py-32 overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-b from-card via-background to-card" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] rounded-full bg-primary/5 blur-[120px]" />
      <div className="absolute top-1/4 right-0 w-[400px] h-[400px] rounded-full bg-primary/5 blur-[100px]" />

      <div className="section-container relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          <span className="text-primary font-medium mb-4 block">EXPORT & INTEGRATE</span>
          <h2 className="font-display text-4xl md:text-6xl font-bold text-gradient mb-6">
            Ready for Production
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Export your 3D models in industry-standard formats or embed directly on your website
          </p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-8">
          {exportOptions.map((option, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: index * 0.15 }}
              whileHover={{ y: -8, transition: { duration: 0.3 } }}
              className={`glass-card-strong p-8 rounded-3xl group ${option.disabled ? 'opacity-70' : 'glow-border'
                }`}
            >
              <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-6 ${option.disabled ? 'bg-muted' : 'bg-gradient-to-br from-red-500 to-red-700'
                }`}>
                <option.icon className="w-8 h-8 text-white" />
              </div>

              <h3 className="font-display text-2xl font-bold mb-4">{option.title}</h3>
              <p className="text-muted-foreground mb-6">{option.description}</p>

              <div className="flex flex-wrap gap-2 mb-8">
                {option.formats.map((format, i) => (
                  <span
                    key={i}
                    className="px-3 py-1 rounded-full bg-muted text-sm text-muted-foreground hover:bg-primary/20 hover:text-primary transition-colors cursor-pointer"
                    onClick={() => {
                      if (option.title === 'Download 3D Model') {
                        handleDownload(format.toLowerCase());
                      }
                    }}
                  >
                    {format}
                  </span>
                ))}
              </div>

              <button
                disabled={option.disabled}
                onClick={option.action}
                className={`w-full py-3 rounded-xl font-medium transition-all flex items-center justify-center gap-2 ${option.disabled
                    ? 'bg-muted text-muted-foreground cursor-not-allowed'
                    : 'btn-primary'
                  }`}
              >
                {downloading && option.title === 'Download 3D Model' ? (
                  <>Downloading...</>
                ) : (
                  <>
                    {option.cta}
                    {!option.disabled && <ExternalLink className="w-4 h-4" />}
                  </>
                )}
              </button>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Code Modal */}
      {showCodeModal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
          onClick={() => setShowCodeModal(false)}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="glass-card-strong rounded-3xl p-8 max-w-3xl w-full max-h-[80vh] overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-display text-2xl font-bold">Embed Code</h3>
              <button
                onClick={() => setShowCodeModal(false)}
                className="p-2 hover:bg-muted rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Code type tabs */}
            <div className="flex gap-2 mb-4">
              {(['html', 'react', 'shopify'] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => setCodeType(type)}
                  className={`px-4 py-2 rounded-xl font-medium transition-colors ${codeType === type
                      ? 'bg-primary text-white'
                      : 'bg-muted hover:bg-muted/80'
                    }`}
                >
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </button>
              ))}
            </div>

            {/* Code display */}
            <div className="relative">
              <pre className="bg-black/50 rounded-xl p-4 overflow-auto max-h-[400px] text-sm">
                <code className="text-green-400">{getEmbedCode()}</code>
              </pre>

              <button
                onClick={handleCopyCode}
                className="absolute top-4 right-4 px-3 py-2 rounded-lg bg-primary/20 hover:bg-primary/30 transition-colors flex items-center gap-2"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-green-500" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy
                  </>
                )}
              </button>
            </div>

            <p className="mt-4 text-sm text-muted-foreground">
              {codeType === 'html' && 'Add this code to any HTML page to embed the 3D viewer.'}
              {codeType === 'react' && 'Install @react-three/fiber and @react-three/drei first.'}
              {codeType === 'shopify' && 'Add this to your Shopify product template.'}
            </p>
          </motion.div>
        </motion.div>
      )}
    </section>
  );
}
