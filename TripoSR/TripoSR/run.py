import argparse
import logging
import os
import time
import uuid

import numpy as np
import rembg
import torch
import xatlas
from PIL import Image

from tsr.system import TSR
from tsr.utils import remove_background, resize_foreground, save_video
from tsr.bake_texture import bake_texture
from tsr.texture_projector import MultiViewTextureProjector


# -------------------- TIMER --------------------
class Timer:
    def __init__(self):
        self.items = {}
        self.time_scale = 1000.0
        self.time_unit = "ms"

    def start(self, name: str):
        if torch.cuda.is_available():
            torch.cuda.synchronize()
        self.items[name] = time.time()
        logging.info(f"{name} ...")

    def end(self, name: str):
        if name not in self.items:
            return
        if torch.cuda.is_available():
            torch.cuda.synchronize()
        t = (time.time() - self.items.pop(name)) * self.time_scale
        logging.info(f"{name} finished in {t:.2f}{self.time_unit}.")


timer = Timer()

# -------------------- LOGGING --------------------
logging.basicConfig(
    format="%(asctime)s - %(levelname)s - %(message)s",
    level=logging.INFO
)

# -------------------- ARGUMENTS --------------------
parser = argparse.ArgumentParser()
parser.add_argument("image", nargs="+", help="Input image(s). For multi-view, provide multiple images.")
parser.add_argument("--device", default="cuda:0")
parser.add_argument("--pretrained-model-name-or-path", default="stabilityai/TripoSR")
parser.add_argument("--chunk-size", type=int, default=8192)
parser.add_argument("--mc-resolution", type=int, default=256)
parser.add_argument("--no-remove-bg", action="store_true")
parser.add_argument("--foreground-ratio", type=float, default=0.85)
parser.add_argument("--output-dir", default="output/")
parser.add_argument("--model-save-format", choices=["obj", "glb"], default="glb")
parser.add_argument("--bake-texture", action="store_true")
parser.add_argument("--texture-resolution", type=int, default=2048)
parser.add_argument("--render", action="store_true")

# Multi-view arguments
parser.add_argument(
    "--multi-view", 
    action="store_true",
    help="Enable multi-view texture projection for better colors"
)
parser.add_argument(
    "--view-angles",
    type=str,
    default="0,90,180,270",
    help="Comma-separated view angles in degrees (0=front, 90=right, 180=back, 270=left)"
)

args = parser.parse_args()

os.makedirs(args.output_dir, exist_ok=True)

# Parse view angles
view_angles = [float(a.strip()) for a in args.view_angles.split(",")]

# -------------------- DEVICE --------------------
device = args.device if torch.cuda.is_available() else "cpu"

# -------------------- LOAD MODEL --------------------
timer.start("Initializing model")
model = TSR.from_pretrained(
    args.pretrained_model_name_or_path,
    config_name="config.yaml",
    weight_name="model.ckpt",
)
model.renderer.set_chunk_size(args.chunk_size)
model.to(device)
timer.end("Initializing model")

# -------------------- BACKGROUND REMOVAL --------------------
rembg_session = None if args.no_remove_bg else rembg.new_session()


def preprocess_image(image_path: str) -> Image.Image:
    """Preprocess a single image (background removal + resize)."""
    if args.no_remove_bg:
        return Image.open(image_path).convert("RGB")
    else:
        image = remove_background(Image.open(image_path), rembg_session)
        image = resize_foreground(image, args.foreground_ratio)
        img = np.array(image).astype(np.float32) / 255.0
        img = img[:, :, :3] * img[:, :, 3:4] + (1 - img[:, :, 3:4]) * 0.5
        return Image.fromarray((img * 255).astype(np.uint8))


# -------------------- MULTI-VIEW MODE --------------------
if args.multi_view:
    if len(args.image) < 2:
        logging.warning("Multi-view mode requires at least 2 images. Falling back to single image mode.")
        args.multi_view = False
    else:
        # Validate view angles match number of images
        if len(view_angles) < len(args.image):
            logging.warning(f"Not enough view angles specified. Using default angles for {len(args.image)} images.")
            step = 360 / len(args.image)
            view_angles = [i * step for i in range(len(args.image))]
        elif len(view_angles) > len(args.image):
            view_angles = view_angles[:len(args.image)]
        
        logging.info(f"🔄 Multi-view mode: {len(args.image)} images with angles {view_angles}")


if args.multi_view:
    # -------------------- MULTI-VIEW PROCESSING --------------------
    timer.start("Preprocessing all images")
    processed_images = []
    for i, image_path in enumerate(args.image):
        logging.info(f"  Preprocessing image {i+1}/{len(args.image)}: {os.path.basename(image_path)}")
        img = preprocess_image(image_path)
        processed_images.append(img)
        img.save(os.path.join(args.output_dir, f"input_{i:02d}_{int(view_angles[i])}deg.png"))
    timer.end("Preprocessing all images")
    
    # Use first image (front view) for mesh generation
    primary_image = processed_images[0]
    base_name = os.path.splitext(os.path.basename(args.image[0]))[0]
    
    logging.info(f"📦 Generating mesh from primary image: {args.image[0]}")
    
    # Run model on primary image
    timer.start("Running model")
    with torch.no_grad():
        scene_codes = model([primary_image], device=device)
    timer.end("Running model")
    
    # Extract mesh with vertex colors
    timer.start("Extracting mesh")
    meshes = model.extract_mesh(
        scene_codes,
        has_vertex_color=True,  # Always get vertex colors first
        resolution=args.mc_resolution
    )
    timer.end("Extracting mesh")
    
    # Apply multi-view texture projection
    timer.start("Multi-view texture projection")
    projector = MultiViewTextureProjector()
    enhanced_mesh = projector.project_textures(
        meshes[0],
        processed_images,
        view_angles
    )
    timer.end("Multi-view texture projection")
    
    # Export
    mesh_path = os.path.join(
        args.output_dir, f"{base_name}_multiview.{args.model_save_format}"
    )
    timer.start("Exporting enhanced mesh")
    enhanced_mesh.export(mesh_path)
    timer.end("Exporting enhanced mesh")
    
    logging.info(f"✅ Saved multi-view enhanced model: {mesh_path}")

else:
    # -------------------- SINGLE IMAGE MODE (Original) --------------------
    for image_path in args.image:
        base_name = os.path.splitext(os.path.basename(image_path))[0]
        logging.info(f"Processing: {base_name}")
        
        # Preprocess
        image = preprocess_image(image_path)
        image.save(os.path.join(args.output_dir, f"{base_name}_input.png"))
        
        # Run model
        timer.start("Running model")
        with torch.no_grad():
            scene_codes = model([image], device=device)
        timer.end("Running model")
        
        # Optional render
        if args.render:
            timer.start("Rendering")
            renders = model.render(scene_codes, n_views=30, return_type="pil")[0]
            for i, r in enumerate(renders):
                r.save(os.path.join(args.output_dir, f"{base_name}_render_{i:03d}.png"))
            save_video(renders, os.path.join(args.output_dir, f"{base_name}_render.mp4"))
            timer.end("Rendering")
        
        # Extract mesh
        timer.start("Extracting mesh")
        meshes = model.extract_mesh(
            scene_codes,
            has_vertex_color=not args.bake_texture,
            resolution=args.mc_resolution
        )
        timer.end("Extracting mesh")
        
        mesh_path = os.path.join(
            args.output_dir, f"{base_name}.{args.model_save_format}"
        )
        
        # Export
        if args.bake_texture:
            timer.start("Baking texture")
            baked = bake_texture(
                meshes[0], model, scene_codes[0], args.texture_resolution
            )
            timer.end("Baking texture")
            
            timer.start("Exporting mesh + texture")
            xatlas.export(
                mesh_path,
                meshes[0].vertices[baked["vmapping"]],
                baked["indices"],
                baked["uvs"],
                meshes[0].vertex_normals[baked["vmapping"]],
            )
            Image.fromarray(
                (baked["colors"] * 255).astype(np.uint8)
            ).transpose(Image.FLIP_TOP_BOTTOM).save(
                os.path.join(args.output_dir, f"{base_name}_texture.png")
            )
            timer.end("Exporting mesh + texture")
        else:
            timer.start("Exporting mesh")
            meshes[0].export(mesh_path)
            timer.end("Exporting mesh")
        
        logging.info(f"✅ Saved: {mesh_path}")

logging.info("🎉 All processing completed successfully.")
