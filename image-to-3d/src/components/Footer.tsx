import { Box, Twitter, Github, Linkedin } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="relative border-t border-border">
      <div className="section-container">
        <div className="grid md:grid-cols-5 gap-12 mb-16">
          {/* Brand */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center">
                <Box className="w-5 h-5 text-white" />
              </div>
              <span className="font-display text-xl font-bold">Dimension</span>
            </div>
            <p className="text-muted-foreground max-w-xs mb-6">
              Transform your product photography into stunning interactive 3D experiences with AI.
            </p>
            <div className="flex gap-4">
              {[Twitter, Github, Linkedin].map((Icon, i) => (
                <a
                  key={i}
                  href="#"
                  className="w-10 h-10 rounded-xl glass-card flex items-center justify-center hover:bg-card transition-colors"
                >
                  <Icon className="w-5 h-5 text-muted-foreground" />
                </a>
              ))}
            </div>
          </div>
          
          {/* Links */}
          {[
            {
              title: 'Product',
              links: ['Features', 'Pricing', 'API', 'Integrations'],
            },
            {
              title: 'Resources',
              links: ['Documentation', 'Tutorials', 'Blog', 'Changelog'],
            },
            {
              title: 'Company',
              links: ['About', 'Careers', 'Contact', 'Privacy'],
            },
          ].map((section) => (
            <div key={section.title}>
              <h4 className="font-display font-semibold mb-4">{section.title}</h4>
              <ul className="space-y-3">
                {section.links.map((link) => (
                  <li key={link}>
                    <a
                      href="#"
                      className="text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {link}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        
        <div className="flex flex-col md:flex-row items-center justify-between pt-8 border-t border-border">
          <p className="text-sm text-muted-foreground">
            © 2024 Dimension. All rights reserved.
          </p>
          <div className="flex gap-6 mt-4 md:mt-0">
            <a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Terms of Service
            </a>
            <a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Privacy Policy
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
