/**
 * Export Service
 * Handles model export in various formats
 */

import type { MeshyTask } from './meshy';

export interface ExportFormat {
    id: string;
    label: string;
    extension: string;
    mimeType: string;
}

export const EXPORT_FORMATS: ExportFormat[] = [
    { id: 'glb', label: 'GLB', extension: '.glb', mimeType: 'model/gltf-binary' },
    { id: 'gltf', label: 'glTF', extension: '.gltf', mimeType: 'model/gltf+json' },
    { id: 'obj', label: 'OBJ', extension: '.obj', mimeType: 'text/plain' },
    { id: 'fbx', label: 'FBX', extension: '.fbx', mimeType: 'application/octet-stream' },
    { id: 'usdz', label: 'USDZ (iOS AR)', extension: '.usdz', mimeType: 'model/vnd.usdz+zip' },
];

// Download model from URL
export async function downloadModel(
    url: string,
    filename: string,
    format: ExportFormat
): Promise<boolean> {
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error('Failed to fetch model');

        const blob = await response.blob();
        const downloadUrl = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = `${filename}${format.extension}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(downloadUrl);
        return true;
    } catch (error) {
        console.error('Download failed:', error);
        return false;
    }
}

// Get download URLs from Meshy task
export function getExportUrls(meshyTask: MeshyTask): Record<string, string | null> {
    if (!meshyTask.model_urls) {
        return { glb: null, obj: null, fbx: null, usdz: null };
    }

    return {
        glb: meshyTask.model_urls.glb || null,
        obj: meshyTask.model_urls.obj || null,
        fbx: meshyTask.model_urls.fbx || null,
        usdz: meshyTask.model_urls.usdz || null,
    };
}

// Generate embed code for website
export function generateEmbedCode(
    modelUrl: string,
    options?: {
        width?: string;
        height?: string;
        autoRotate?: boolean;
    }
): string {
    const { width = '100%', height = '400px', autoRotate = true } = options || {};

    return `<!-- 3D Model Viewer - Dimension -->
<model-viewer
  src="${modelUrl}"
  alt="3D Product Model"
  auto-rotate${autoRotate ? '' : '="false"'}
  camera-controls
  shadow-intensity="1"
  style="width: ${width}; height: ${height};"
></model-viewer>

<!-- Include model-viewer library -->
<script type="module" src="https://ajax.googleapis.com/ajax/libs/model-viewer/3.3.0/model-viewer.min.js"></script>`;
}

// Generate React component code
export function generateReactCode(modelUrl: string): string {
    return `import { Canvas } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import { Suspense } from 'react';

function Model() {
  const { scene } = useGLTF('${modelUrl}');
  return <primitive object={scene} />;
}

export function ProductViewer() {
  return (
    <Canvas camera={{ position: [0, 0, 5], fov: 45 }}>
      <Suspense fallback={null}>
        <ambientLight intensity={0.5} />
        <directionalLight position={[10, 10, 5]} />
        <Model />
        <OrbitControls autoRotate />
      </Suspense>
    </Canvas>
  );
}`;
}

// Generate Shopify Liquid code
export function generateShopifyCode(modelUrl: string, productTitle?: string): string {
    return `{% comment %}
  3D Product Viewer - Add to product template
{% endcomment %}
<div class="product-3d-viewer">
  <model-viewer
    src="${modelUrl}"
    alt="${productTitle || '{{ product.title }}'}"
    auto-rotate
    camera-controls
    ar
    ar-modes="webxr scene-viewer quick-look"
    shadow-intensity="1"
    style="width: 100%; height: 500px;"
  >
    <button slot="ar-button" class="ar-button">
      View in AR
    </button>
  </model-viewer>
</div>

<style>
  .product-3d-viewer { margin: 20px 0; }
  .ar-button {
    background: #1a1a1a;
    color: white;
    padding: 10px 20px;
    border-radius: 8px;
    border: none;
    cursor: pointer;
  }
</style>

<script type="module" src="https://ajax.googleapis.com/ajax/libs/model-viewer/3.3.0/model-viewer.min.js"></script>`;
}
