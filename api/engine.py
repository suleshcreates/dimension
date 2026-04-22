"""
TripoSR Engine
Wrapper for TripoSR model to process images and generate 3D models
Supports both single-image and multi-view modes for enhanced quality
"""

import io
import sys
from pathlib import Path
from typing import Callable, Optional, List, Tuple

import numpy as np
import torch
from PIL import Image

# Import TripoSR modules
TRIPOSR_PATH = Path(__file__).parent.parent / "TripoSR" / "TripoSR"
sys.path.insert(0, str(TRIPOSR_PATH))

from tsr.system import TSR
from tsr.utils import remove_background, resize_foreground
from tsr.texture_projector import MultiViewTextureProjector
import rembg


class TripoSREngine:
    """
    TripoSR model wrapper for image-to-3D generation.
    Supports single-image and multi-view modes.
    """
    
    def __init__(self):
        """Initialize TripoSR model and rembg session"""
        print("Initializing TripoSR Engine...")
        
        # Setup device
        self.device = "cuda:0" if torch.cuda.is_available() else "cpu"
        print(f"Using device: {self.device}")
        
        # Load TripoSR model
        print("Loading TripoSR model from HuggingFace...")
        self.model = TSR.from_pretrained(
            "stabilityai/TripoSR",
            config_name="config.yaml",
            weight_name="model.ckpt"
        )
        self.model.renderer.set_chunk_size(8192)
        self.model.to(self.device)
        print("Model loaded!")
        
        # Initialize rembg for background removal
        print("Initializing background remover...")
        self.rembg_session = rembg.new_session()
        
        # Initialize texture projector for multi-view
        self.texture_projector = MultiViewTextureProjector()
        
        print("TripoSR Engine ready!")
    
    def preprocess_image(self, image_bytes: bytes, foreground_ratio: float = 0.85) -> Image.Image:
        """
        Preprocess image: remove background and resize foreground.
        
        Args:
            image_bytes: Raw image bytes
            foreground_ratio: Ratio of foreground to image size (default 0.85)
        
        Returns:
            Preprocessed PIL Image
        """
        # Load image
        image = Image.open(io.BytesIO(image_bytes))
        
        # Remove background
        image = remove_background(image, self.rembg_session)
        
        # Resize foreground
        image = resize_foreground(image, foreground_ratio)
        
        # Convert to RGB with gray background (as expected by TripoSR)
        image_np = np.array(image).astype(np.float32) / 255.0
        image_np = image_np[:, :, :3] * image_np[:, :, 3:4] + (1 - image_np[:, :, 3:4]) * 0.5
        image = Image.fromarray((image_np * 255.0).astype(np.uint8))
        
        return image
    
    def process(
        self,
        image_bytes: bytes,
        output_path: str,
        on_progress: Optional[Callable[[int], None]] = None,
        mc_resolution: int = 256,
        with_vertex_colors: bool = True
    ) -> str:
        """
        Process single image and generate 3D model.
        
        Args:
            image_bytes: Raw image bytes
            output_path: Path to save GLB file
            on_progress: Optional callback for progress updates (0-100)
            mc_resolution: Marching cubes resolution (default 256)
            with_vertex_colors: Include vertex colors in output (default True)
        
        Returns:
            Path to generated GLB file
        """
        try:
            # Stage 1: Preprocess image (10%)
            if on_progress:
                on_progress(10)
            
            image = self.preprocess_image(image_bytes)
            
            # Stage 2: Run model inference (30%)
            if on_progress:
                on_progress(30)
            
            with torch.no_grad():
                scene_codes = self.model([image], device=self.device)
            
            # Stage 3: Extract mesh (70%)
            if on_progress:
                on_progress(70)
            
            meshes = self.model.extract_mesh(
                scene_codes,
                has_vertex_color=with_vertex_colors,
                resolution=mc_resolution
            )
            
            # Stage 4: Export GLB (90%)
            if on_progress:
                on_progress(90)
            
            mesh = meshes[0]
            mesh.export(output_path)
            
            # Complete (100%)
            if on_progress:
                on_progress(100)
            
            print(f"Model saved to: {output_path}")
            return output_path
            
        except Exception as e:
            print(f"Error processing image: {e}")
            raise
    
    def process_multiview(
        self,
        images_bytes: List[bytes],
        view_angles: List[float],
        output_path: str,
        on_progress: Optional[Callable[[int], None]] = None,
        mc_resolution: int = 256
    ) -> str:
        """
        Process multiple images with texture projection for enhanced quality.
        
        Args:
            images_bytes: List of raw image bytes from different angles
            view_angles: View angles in degrees (0=front, 90=right, 180=back, 270=left)
            output_path: Path to save GLB file
            on_progress: Optional callback for progress updates (0-100)
            mc_resolution: Marching cubes resolution (default 256)
        
        Returns:
            Path to generated GLB file
        """
        try:
            num_images = len(images_bytes)
            print(f"Multi-view processing: {num_images} images with angles {view_angles}")
            
            # Stage 1: Preprocess all images (0-20%)
            if on_progress:
                on_progress(5)
            
            processed_images = []
            for i, img_bytes in enumerate(images_bytes):
                image = self.preprocess_image(img_bytes)
                processed_images.append(image)
                if on_progress:
                    on_progress(5 + int(15 * (i + 1) / num_images))
            
            # Stage 2: Generate mesh from primary (front) image (20-50%)
            if on_progress:
                on_progress(25)
            
            primary_image = processed_images[0]
            
            with torch.no_grad():
                scene_codes = self.model([primary_image], device=self.device)
            
            if on_progress:
                on_progress(50)
            
            # Stage 3: Extract mesh with vertex colors (50-70%)
            meshes = self.model.extract_mesh(
                scene_codes,
                has_vertex_color=True,
                resolution=mc_resolution
            )
            
            if on_progress:
                on_progress(70)
            
            # Stage 4: Multi-view texture projection (70-90%)
            print("Applying multi-view texture projection...")
            enhanced_mesh = self.texture_projector.project_textures(
                meshes[0],
                processed_images,
                view_angles
            )
            
            if on_progress:
                on_progress(90)
            
            # Stage 5: Export enhanced mesh (90-100%)
            enhanced_mesh.export(output_path)
            
            if on_progress:
                on_progress(100)
            
            print(f"Enhanced model saved to: {output_path}")
            return output_path
            
        except Exception as e:
            print(f"Error in multi-view processing: {e}")
            raise


# Test if run directly
if __name__ == "__main__":
    print("Testing TripoSR Engine...")
    engine = TripoSREngine()
    print("Engine initialized successfully!")
    print(f"CUDA available: {torch.cuda.is_available()}")
    if torch.cuda.is_available():
        print(f"GPU: {torch.cuda.get_device_name(0)}")
