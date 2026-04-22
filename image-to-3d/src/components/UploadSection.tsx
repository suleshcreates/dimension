import { motion } from 'framer-motion';
import { useState, useRef, useCallback } from 'react';
import { Upload, Check, AlertTriangle, X, Image, Sparkles, Loader2 } from 'lucide-react';
import { useUpload, type FileUpload } from '@/hooks/useUpload';

interface UploadSectionProps {
  projectId?: string;
  onStartProcessing?: () => void;
}

export default function UploadSection({ projectId, onStartProcessing }: UploadSectionProps) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    uploads,
    isUploading,
    addFiles,
    removeFile,
    uploadCount,
    recommendedCount,
    validUploads
  } = useUpload(projectId || null);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  }, [addFiles]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFiles(e.target.files);
      e.target.value = ''; // Reset input
    }
  }, [addFiles]);

  const openFileDialog = () => fileInputRef.current?.click();

  const progressPercent = Math.min((uploadCount / recommendedCount) * 100, 100);

  return (
    <section id="upload" className="relative py-32 overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-b from-background via-card/50 to-background" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-primary/5 blur-[150px]" />

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,video/mp4"
        onChange={handleFileSelect}
        className="hidden"
      />

      <div className="section-container relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          <span className="text-primary font-medium mb-4 block">UPLOAD INTERFACE</span>
          <h2 className="font-display text-4xl md:text-6xl font-bold text-gradient mb-6">
            Smart Upload System
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Our AI assistant guides you through the upload process, ensuring optimal results
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-12 items-start">
          {/* Upload Zone */}
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
          >
            <div
              className={`relative rounded-3xl p-12 transition-all duration-500 cursor-pointer ${isDragging ? 'scale-[1.02]' : ''
                }`}
              onDragEnter={() => setIsDragging(true)}
              onDragLeave={() => setIsDragging(false)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={openFileDialog}
            >
              {/* Animated border */}
              <div className="absolute inset-0 rounded-3xl overflow-hidden">
                <div
                  className={`absolute inset-0 transition-opacity duration-500 ${isDragging ? 'opacity-100' : 'opacity-60'
                    }`}
                  style={{
                    background: 'linear-gradient(90deg, transparent, hsl(var(--primary)), transparent)',
                    backgroundSize: '200% 100%',
                    animation: 'shimmer 2s linear infinite',
                  }}
                />
                <div className="absolute inset-[2px] rounded-3xl bg-card" />
              </div>

              <div className="relative z-10 text-center">
                <motion.div
                  animate={{ y: isDragging ? -10 : 0 }}
                  className="w-20 h-20 rounded-2xl bg-primary/20 flex items-center justify-center mx-auto mb-6"
                >
                  {isUploading ? (
                    <Loader2 className="w-10 h-10 text-primary animate-spin" />
                  ) : (
                    <Upload className={`w-10 h-10 transition-colors ${isDragging ? 'text-primary' : 'text-muted-foreground'}`} />
                  )}
                </motion.div>

                <h3 className="font-display text-2xl font-bold mb-4">
                  {isDragging ? 'Drop files here' : 'Drag & Drop Your Files'}
                </h3>
                <p className="text-muted-foreground mb-6">
                  or click to browse • JPG, PNG, WebP, MP4 supported
                </p>

                <button
                  className="btn-secondary"
                  onClick={(e) => { e.stopPropagation(); openFileDialog(); }}
                >
                  Select Files
                </button>
              </div>
            </div>

            {/* AI Assistant Message */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: 0.3 }}
              className="mt-8 glass-card-strong p-6 rounded-2xl"
            >
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-foreground font-medium mb-2">AI Assistant</p>
                  <p className="text-muted-foreground text-sm">
                    {uploadCount === 0
                      ? "For best results, upload 8-12 images from different angles. Include front, back, sides, and 45° angles. Ensure consistent lighting and a clean background."
                      : uploadCount < recommendedCount
                        ? `Good progress! ${recommendedCount - uploadCount} more images recommended for optimal 3D reconstruction.`
                        : "Excellent! You have enough images. Click 'Start Processing' when ready."}
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>

          {/* Upload Progress */}
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="space-y-4"
          >
            <div className="glass-card-strong p-6 rounded-2xl mb-6">
              <div className="flex items-center justify-between mb-4">
                <span className="font-medium">Uploaded Files</span>
                <span className="text-sm text-muted-foreground">{uploadCount} of {recommendedCount} recommended</span>
              </div>
              <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPercent}%` }}
                  transition={{ duration: 0.5 }}
                  className="h-full bg-gradient-to-r from-red-500 to-red-600 rounded-full"
                />
              </div>
            </div>

            {uploads.length === 0 ? (
              <div className="glass-card p-8 rounded-xl text-center">
                <Image className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No files uploaded yet</p>
                <p className="text-sm text-muted-foreground mt-1">Drag and drop or click to upload</p>
              </div>
            ) : (
              uploads.map((upload, index) => (
                <UploadItem
                  key={upload.id}
                  upload={upload}
                  index={index}
                  onRemove={() => removeFile(upload.id)}
                />
              ))
            )}

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              disabled={validUploads.length === 0 || isUploading}
              onClick={() => {
                if (onStartProcessing && validUploads.length > 0) {
                  onStartProcessing();
                }
              }}
              className={`w-full btn-primary mt-6 text-center justify-center ${validUploads.length === 0 || isUploading ? 'opacity-50 cursor-not-allowed' : ''
                }`}
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin mr-2" />
                  Uploading...
                </>
              ) : (
                `Start Processing (${validUploads.length} files)`
              )}
            </motion.button>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function UploadItem({ upload, index, onRemove }: { upload: FileUpload; index: number; onRemove: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className="glass-card p-4 rounded-xl flex items-center gap-4 group hover:bg-card/80 transition-colors"
    >
      <div className="w-14 h-14 rounded-lg bg-muted flex items-center justify-center overflow-hidden">
        {upload.previewUrl ? (
          <img src={upload.previewUrl} alt={upload.name} className="w-full h-full object-cover" />
        ) : (
          <Image className="w-6 h-6 text-muted-foreground" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <p className="font-medium truncate">{upload.name}</p>
        <div className="flex items-center gap-2 mt-1">
          {upload.status === 'uploading' && (
            <>
              <Loader2 className="w-4 h-4 text-primary animate-spin" />
              <span className="text-sm text-primary">Uploading...</span>
            </>
          )}
          {upload.status === 'good' && (
            <>
              <Check className="w-4 h-4 text-green-500" />
              <span className="text-sm text-green-500">{upload.message}</span>
            </>
          )}
          {upload.status === 'warning' && (
            <>
              <AlertTriangle className="w-4 h-4 text-yellow-500" />
              <span className="text-sm text-yellow-500">{upload.message}</span>
            </>
          )}
          {upload.status === 'error' && (
            <>
              <X className="w-4 h-4 text-red-500" />
              <span className="text-sm text-red-500">{upload.message}</span>
            </>
          )}
          {upload.status === 'pending' && (
            <>
              <div className="w-4 h-4 rounded-full border-2 border-muted-foreground border-t-transparent animate-spin" />
              <span className="text-sm text-muted-foreground">Pending...</span>
            </>
          )}
        </div>
      </div>

      <button
        onClick={(e) => { e.stopPropagation(); onRemove(); }}
        className="opacity-0 group-hover:opacity-100 transition-opacity p-2 hover:bg-muted rounded-lg"
      >
        <X className="w-5 h-5 text-muted-foreground" />
      </button>
    </motion.div>
  );
}
