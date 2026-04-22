"""
TripoSR API Server
FastAPI backend for image-to-3D processing
Supports single-image and multi-view modes
"""

import os
import sys
import uuid
import json
import asyncio
from pathlib import Path
from typing import Dict, Any, List

from fastapi import FastAPI, UploadFile, BackgroundTasks, HTTPException, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse

# Add TripoSR to path
TRIPOSR_PATH = Path(__file__).parent.parent / "TripoSR" / "TripoSR"
sys.path.insert(0, str(TRIPOSR_PATH))

app = FastAPI(
    title="TripoSR API",
    description="Image-to-3D model generation using TripoSR with multi-view support",
    version="2.0.0"
)

# CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8080", "http://localhost:5173", "http://localhost:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create output directory
OUTPUT_DIR = Path(__file__).parent / "output"
OUTPUT_DIR.mkdir(exist_ok=True)

# Job storage
jobs: Dict[str, Dict[str, Any]] = {}

# Engine instance (lazy loaded)
engine = None


def get_engine():
    """Lazy load the TripoSR engine to avoid slow startup"""
    global engine
    if engine is None:
        from engine import TripoSREngine
        engine = TripoSREngine()
    return engine


async def process_job(job_id: str, image_bytes: bytes):
    """Background task to process single image with TripoSR"""
    try:
        jobs[job_id]["status"] = "processing"
        jobs[job_id]["progress"] = 5
        
        output_path = OUTPUT_DIR / f"{job_id}.glb"
        
        def on_progress(progress: int):
            jobs[job_id]["progress"] = progress
        
        # Run TripoSR in thread pool to not block event loop
        import concurrent.futures
        with concurrent.futures.ThreadPoolExecutor() as pool:
            await asyncio.get_event_loop().run_in_executor(
                pool,
                lambda: get_engine().process(image_bytes, str(output_path), on_progress)
            )
        
        jobs[job_id]["status"] = "complete"
        jobs[job_id]["progress"] = 100
        jobs[job_id]["model_url"] = f"/models/{job_id}.glb"
        
    except Exception as e:
        jobs[job_id]["status"] = "failed"
        jobs[job_id]["error"] = str(e)
        print(f"Job {job_id} failed: {e}")


async def process_multiview_job(job_id: str, images_bytes: List[bytes], view_angles: List[float]):
    """Background task to process multiple images with multi-view texture projection"""
    try:
        jobs[job_id]["status"] = "processing"
        jobs[job_id]["progress"] = 5
        jobs[job_id]["mode"] = "multi-view"
        
        output_path = OUTPUT_DIR / f"{job_id}.glb"
        
        def on_progress(progress: int):
            jobs[job_id]["progress"] = progress
        
        # Run multi-view processing in thread pool
        import concurrent.futures
        with concurrent.futures.ThreadPoolExecutor() as pool:
            await asyncio.get_event_loop().run_in_executor(
                pool,
                lambda: get_engine().process_multiview(
                    images_bytes, 
                    view_angles, 
                    str(output_path), 
                    on_progress
                )
            )
        
        jobs[job_id]["status"] = "complete"
        jobs[job_id]["progress"] = 100
        jobs[job_id]["model_url"] = f"/models/{job_id}.glb"
        
    except Exception as e:
        jobs[job_id]["status"] = "failed"
        jobs[job_id]["error"] = str(e)
        print(f"Multi-view job {job_id} failed: {e}")


@app.get("/")
async def root():
    """Health check"""
    return {"status": "ok", "service": "TripoSR API", "version": "2.0.0", "features": ["single-image", "multi-view"]}


@app.get("/health")
async def health():
    """Detailed health check"""
    import torch
    return {
        "status": "ok",
        "cuda_available": torch.cuda.is_available(),
        "cuda_device": torch.cuda.get_device_name(0) if torch.cuda.is_available() else None,
        "jobs_in_memory": len(jobs),
        "multi_view_enabled": True
    }


@app.post("/generate-3d")
async def generate_3d(image: UploadFile, background_tasks: BackgroundTasks):
    """
    Start 3D generation from single image.
    Returns job_id for tracking progress.
    """
    # Validate file
    if not image.content_type or not image.content_type.startswith("image/"):
        raise HTTPException(400, "File must be an image")
    
    # Create job
    job_id = str(uuid.uuid4())
    jobs[job_id] = {
        "status": "pending",
        "progress": 0,
        "mode": "single-image",
        "created_at": asyncio.get_event_loop().time()
    }
    
    # Read image
    image_bytes = await image.read()
    
    # Start background processing
    background_tasks.add_task(process_job, job_id, image_bytes)
    
    return {"job_id": job_id, "mode": "single-image"}


@app.post("/generate-3d/multi-view")
async def generate_3d_multiview(
    background_tasks: BackgroundTasks,
    images: List[UploadFile] = File(...),
    view_angles: str = Form(default="0,90,180,270")
):
    """
    Start 3D generation from multiple images with texture projection.
    
    - **images**: 2-4 images from different angles
    - **view_angles**: Comma-separated angles in degrees (0=front, 90=right, 180=back, 270=left)
    
    Returns job_id for tracking progress.
    """
    # Validate
    if len(images) < 2:
        raise HTTPException(400, "Multi-view requires at least 2 images")
    if len(images) > 4:
        raise HTTPException(400, "Maximum 4 images supported")
    
    for img in images:
        if not img.content_type or not img.content_type.startswith("image/"):
            raise HTTPException(400, f"All files must be images. Got: {img.content_type}")
    
    # Parse view angles
    try:
        angles = [float(a.strip()) for a in view_angles.split(",")]
    except ValueError:
        raise HTTPException(400, "Invalid view_angles format. Use comma-separated numbers like '0,90,180'")
    
    # Ensure we have enough angles
    if len(angles) < len(images):
        # Auto-generate angles
        step = 360 / len(images)
        angles = [i * step for i in range(len(images))]
    else:
        angles = angles[:len(images)]
    
    # Create job
    job_id = str(uuid.uuid4())
    jobs[job_id] = {
        "status": "pending",
        "progress": 0,
        "mode": "multi-view",
        "num_images": len(images),
        "view_angles": angles,
        "created_at": asyncio.get_event_loop().time()
    }
    
    # Read all images
    images_bytes = []
    for img in images:
        img_bytes = await img.read()
        images_bytes.append(img_bytes)
    
    # Start background processing
    background_tasks.add_task(process_multiview_job, job_id, images_bytes, angles)
    
    return {
        "job_id": job_id, 
        "mode": "multi-view",
        "num_images": len(images),
        "view_angles": angles
    }


@app.get("/status/{job_id}")
async def get_status(job_id: str):
    """
    Get job status via Server-Sent Events.
    Streams progress updates until complete or failed.
    """
    if job_id not in jobs:
        raise HTTPException(404, "Job not found")
    
    async def event_stream():
        while True:
            job = jobs.get(job_id, {})
            yield f"data: {json.dumps(job)}\n\n"
            
            if job.get("status") in ["complete", "failed"]:
                break
            
            await asyncio.sleep(0.5)
    
    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
        }
    )


@app.get("/job/{job_id}")
async def get_job(job_id: str):
    """Get job status (non-streaming)"""
    if job_id not in jobs:
        raise HTTPException(404, "Job not found")
    return jobs[job_id]


@app.get("/models/{job_id}.glb")
async def get_model(job_id: str):
    """Download generated GLB model"""
    model_path = OUTPUT_DIR / f"{job_id}.glb"
    if not model_path.exists():
        raise HTTPException(404, "Model not found")
    
    return FileResponse(
        model_path,
        media_type="model/gltf-binary",
        filename=f"{job_id}.glb"
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
