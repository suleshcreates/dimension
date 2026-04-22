import { motion } from 'framer-motion';
import { ShoppingBag, Sofa, Footprints, Smartphone } from 'lucide-react';

const useCases = [
  {
    icon: ShoppingBag,
    title: 'E-Commerce',
    description: 'Boost conversion rates by 40% with interactive 3D product views that let customers explore every detail.',
    image: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=600&h=400&fit=crop',
    stats: '+40% conversions',
  },
  {
    icon: Sofa,
    title: 'Furniture',
    description: 'Let customers visualize furniture in their space before purchase, reducing returns by up to 25%.',
    image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=600&h=400&fit=crop',
    stats: '-25% returns',
  },
  {
    icon: Footprints,
    title: 'Footwear',
    description: 'Showcase sneakers and shoes from every angle with photorealistic 3D models and AR try-on.',
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&h=400&fit=crop',
    stats: '+60% engagement',
  },
  {
    icon: Smartphone,
    title: 'Electronics',
    description: 'Display phones, laptops, and gadgets in stunning 3D with accurate materials and reflections.',
    image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=600&h=400&fit=crop',
    stats: '+35% time on page',
  },
];

export default function UseCasesSection() {
  return (
    <section className="relative py-32 overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-b from-background via-card/30 to-background" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1200px] h-[1200px] rounded-full bg-primary/3 blur-[200px]" />
      
      <div className="section-container relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          <span className="text-primary font-medium mb-4 block">USE CASES</span>
          <h2 className="font-display text-4xl md:text-6xl font-bold text-gradient mb-6">
            Built for Every Industry
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            From fashion to furniture, our AI adapts to your products and delivers stunning results
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-8">
          {useCases.map((useCase, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: index * 0.1 }}
              whileHover={{ scale: 1.02, transition: { duration: 0.3 } }}
              className="glass-card-strong rounded-3xl overflow-hidden group"
            >
              <div className="aspect-[3/2] relative overflow-hidden">
                <img
                  src={useCase.image}
                  alt={useCase.title}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-card via-card/50 to-transparent" />
                
                {/* Stats badge */}
                <div className="absolute top-4 right-4 px-4 py-2 rounded-full glass-card text-sm font-medium text-primary">
                  {useCase.stats}
                </div>
              </div>
              
              <div className="p-8">
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center">
                    <useCase.icon className="w-6 h-6 text-primary" />
                  </div>
                  <h3 className="font-display text-2xl font-bold">{useCase.title}</h3>
                </div>
                <p className="text-muted-foreground">{useCase.description}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
