import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef } from 'react';
import { Upload, Scan, Layers, Paintbrush, Box } from 'lucide-react';

const steps = [
  {
    icon: Upload,
    title: 'Upload Images',
    description: 'Upload product images or video from any angle. Our system accepts JPG, PNG, and MP4 formats.',
    color: 'from-red-500 to-red-700',
  },
  {
    icon: Scan,
    title: 'AI Analysis',
    description: 'Our AI analyzes angles, lighting conditions, and surface details with 99%+ accuracy.',
    color: 'from-red-600 to-red-800',
  },
  {
    icon: Layers,
    title: 'Depth Generation',
    description: 'Advanced neural networks generate precise depth maps and geometric structures.',
    color: 'from-red-500 to-red-700',
  },
  {
    icon: Paintbrush,
    title: 'Texturing',
    description: 'High-fidelity textures are applied with physically-based rendering for realistic materials.',
    color: 'from-red-600 to-red-800',
  },
  {
    icon: Box,
    title: '3D Output',
    description: 'Get your interactive 3D model ready for web, AR, and e-commerce integration.',
    color: 'from-red-500 to-red-700',
  },
];

export default function HowItWorksSection() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });

  const y = useTransform(scrollYProgress, [0, 1], [100, -100]);

  return (
    <section ref={containerRef} className="relative py-32 overflow-hidden">
      {/* Background elements */}
      <div className="absolute inset-0 bg-gradient-to-b from-card via-background to-card" />
      <div className="absolute top-1/4 right-0 w-[500px] h-[500px] rounded-full bg-primary/5 blur-[100px]" />
      <div className="absolute bottom-1/4 left-0 w-[500px] h-[500px] rounded-full bg-primary/5 blur-[100px]" />
      
      <div className="section-container relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="text-center mb-20"
        >
          <span className="text-primary font-medium mb-4 block">THE PROCESS</span>
          <h2 className="font-display text-4xl md:text-6xl font-bold text-gradient mb-6">
            How It Works
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            From upload to interactive 3D in five simple steps, powered by state-of-the-art AI
          </p>
        </motion.div>

        {/* Steps */}
        <div className="relative">
          {/* Connection line */}
          <div className="absolute left-1/2 top-0 bottom-0 w-px bg-gradient-to-b from-transparent via-primary/30 to-transparent hidden lg:block" />
          
          <div className="space-y-20 lg:space-y-32">
            {steps.map((step, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: index % 2 === 0 ? -50 : 50 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: '-100px' }}
                transition={{ duration: 0.8, delay: index * 0.1 }}
                className={`flex flex-col lg:flex-row items-center gap-8 lg:gap-16 ${
                  index % 2 === 1 ? 'lg:flex-row-reverse' : ''
                }`}
              >
                {/* Content */}
                <div className={`flex-1 text-center lg:text-${index % 2 === 0 ? 'right' : 'left'}`}>
                  <motion.div
                    style={{ y: useTransform(scrollYProgress, [0, 1], [50 * (index + 1), -50 * (index + 1)]) }}
                    className="glass-card-strong p-8 rounded-2xl glow-border inline-block"
                  >
                    <span className="text-primary/60 font-display text-sm mb-4 block">
                      STEP {String(index + 1).padStart(2, '0')}
                    </span>
                    <h3 className="font-display text-2xl md:text-3xl font-bold mb-4 text-foreground">
                      {step.title}
                    </h3>
                    <p className="text-muted-foreground max-w-sm">
                      {step.description}
                    </p>
                  </motion.div>
                </div>
                
                {/* Icon */}
                <div className="relative">
                  <motion.div
                    whileHover={{ scale: 1.1 }}
                    className={`w-24 h-24 rounded-2xl bg-gradient-to-br ${step.color} flex items-center justify-center shadow-glow`}
                  >
                    <step.icon className="w-10 h-10 text-white" />
                  </motion.div>
                  {/* Glow effect */}
                  <div className="absolute inset-0 rounded-2xl bg-primary/20 blur-xl -z-10" />
                </div>
                
                {/* Spacer for alignment */}
                <div className="flex-1 hidden lg:block" />
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
