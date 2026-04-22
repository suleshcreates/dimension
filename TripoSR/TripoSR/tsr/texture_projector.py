"""
Multi-View Texture Projector
Projects colors from multiple input images onto 3D mesh vertices for improved texture accuracy.
"""

import numpy as np
import trimesh
from PIL import Image
from typing import List, Optional, Tuple
import math


class MultiViewTextureProjector:
    """
    Projects textures from multiple view images onto a 3D mesh.
    Uses view-angle based weighting for smooth blending.
    """
    
    def __init__(self):
        self.camera_distance = 2.0  # Distance from origin
        self.fov = 40.0  # Field of view in degrees
    
    def _normalize(self, v: np.ndarray) -> np.ndarray:
        """Normalize a vector."""
        norm = np.linalg.norm(v, axis=-1, keepdims=True)
        return np.where(norm > 1e-8, v / norm, v)
    
    def _get_camera_position(self, angle_deg: float, elevation_deg: float = 0.0) -> np.ndarray:
        """Get camera position for given horizontal angle and elevation."""
        angle_rad = math.radians(angle_deg)
        elev_rad = math.radians(elevation_deg)
        
        x = self.camera_distance * math.cos(elev_rad) * math.sin(angle_rad)
        y = self.camera_distance * math.sin(elev_rad)
        z = self.camera_distance * math.cos(elev_rad) * math.cos(angle_rad)
        
        return np.array([x, y, z])
    
    def _get_camera_matrix(self, camera_pos: np.ndarray) -> np.ndarray:
        """Create view matrix looking at origin from camera position."""
        target = np.array([0.0, 0.0, 0.0])
        up = np.array([0.0, 1.0, 0.0])
        
        forward = self._normalize(target - camera_pos)
        right = self._normalize(np.cross(forward, up))
        new_up = np.cross(right, forward)
        
        view_matrix = np.eye(4)
        view_matrix[0, :3] = right
        view_matrix[1, :3] = new_up
        view_matrix[2, :3] = -forward
        view_matrix[:3, 3] = -np.array([
            np.dot(right, camera_pos),
            np.dot(new_up, camera_pos),
            np.dot(-forward, camera_pos)
        ])
        
        return view_matrix
    
    def _project_vertices(
        self,
        vertices: np.ndarray,
        camera_pos: np.ndarray,
        image_size: Tuple[int, int]
    ) -> Tuple[np.ndarray, np.ndarray]:
        """
        Project 3D vertices to 2D image coordinates.
        
        Returns:
            uv_coords: (N, 2) UV coordinates in image space
            visibility: (N,) boolean mask of visible vertices
        """
        view_matrix = self._get_camera_matrix(camera_pos)
        
        # Transform vertices to camera space
        vertices_h = np.hstack([vertices, np.ones((len(vertices), 1))])
        cam_coords = (view_matrix @ vertices_h.T).T[:, :3]
        
        # Perspective projection
        fov_rad = math.radians(self.fov)
        aspect = image_size[0] / image_size[1]
        
        # Project to normalized device coordinates
        z = -cam_coords[:, 2]
        z = np.maximum(z, 1e-8)  # Avoid division by zero
        
        x_ndc = cam_coords[:, 0] / (z * math.tan(fov_rad / 2) * aspect)
        y_ndc = cam_coords[:, 1] / (z * math.tan(fov_rad / 2))
        
        # Convert to pixel coordinates
        u = (x_ndc + 1) * 0.5 * image_size[0]
        v = (1 - y_ndc) * 0.5 * image_size[1]  # Flip Y
        
        uv_coords = np.stack([u, v], axis=-1)
        
        # Determine visibility (in front of camera and within image bounds)
        visibility = (
            (z > 0.1) &
            (u >= 0) & (u < image_size[0]) &
            (v >= 0) & (v < image_size[1])
        )
        
        return uv_coords, visibility
    
    def _compute_view_weights(
        self,
        vertices: np.ndarray,
        normals: np.ndarray,
        camera_positions: List[np.ndarray]
    ) -> np.ndarray:
        """
        Compute blending weights for each vertex based on view angle.
        Vertices facing a camera get higher weight for that view.
        
        Returns:
            weights: (num_vertices, num_views) weight matrix
        """
        num_vertices = len(vertices)
        num_views = len(camera_positions)
        weights = np.zeros((num_vertices, num_views))
        
        for i, cam_pos in enumerate(camera_positions):
            # Direction from vertex to camera
            view_dirs = self._normalize(cam_pos - vertices)
            
            # Dot product with vertex normal (cosine of angle)
            cos_angles = np.sum(view_dirs * normals, axis=-1)
            
            # Convert to weight (0 for perpendicular/away, 1 for facing)
            # Use smooth falloff
            weights[:, i] = np.maximum(0, cos_angles) ** 2
        
        # Normalize weights per vertex
        weight_sums = weights.sum(axis=1, keepdims=True)
        weights = np.where(weight_sums > 1e-8, weights / weight_sums, 0)
        
        return weights
    
    def _sample_image_colors(
        self,
        image: np.ndarray,
        uv_coords: np.ndarray,
        visibility: np.ndarray
    ) -> np.ndarray:
        """
        Sample colors from image at given UV coordinates.
        
        Returns:
            colors: (N, 3) RGB colors [0-1], zeros for invisible vertices
        """
        h, w = image.shape[:2]
        colors = np.zeros((len(uv_coords), 3))
        
        valid = visibility.copy()
        u = np.clip(uv_coords[:, 0].astype(int), 0, w - 1)
        v = np.clip(uv_coords[:, 1].astype(int), 0, h - 1)
        
        colors[valid] = image[v[valid], u[valid], :3] / 255.0
        
        return colors
    
    def project_textures(
        self,
        mesh: trimesh.Trimesh,
        images: List[Image.Image],
        view_angles: List[float],
        elevation_angles: Optional[List[float]] = None
    ) -> trimesh.Trimesh:
        """
        Project colors from multiple view images onto mesh vertices.
        
        Args:
            mesh: Input mesh (with or without existing vertex colors)
            images: List of PIL images from different views
            view_angles: Horizontal angles in degrees (0=front, 90=right, 180=back, 270=left)
            elevation_angles: Optional vertical angles (default 0 for all)
        
        Returns:
            mesh: Mesh with improved vertex colors
        """
        if len(images) != len(view_angles):
            raise ValueError("Number of images must match number of view angles")
        
        if elevation_angles is None:
            elevation_angles = [0.0] * len(images)
        
        vertices = np.array(mesh.vertices)
        
        # Compute vertex normals if not present
        if mesh.vertex_normals is None or len(mesh.vertex_normals) == 0:
            mesh.fix_normals()
        normals = np.array(mesh.vertex_normals)
        
        # Get camera positions
        camera_positions = [
            self._get_camera_position(angle, elev)
            for angle, elev in zip(view_angles, elevation_angles)
        ]
        
        # Compute view weights
        weights = self._compute_view_weights(vertices, normals, camera_positions)
        
        # Sample colors from each view and blend
        blended_colors = np.zeros((len(vertices), 3))
        
        for i, (img, cam_pos) in enumerate(zip(images, camera_positions)):
            img_array = np.array(img)
            image_size = (img_array.shape[1], img_array.shape[0])
            
            # Project vertices to this view
            uv_coords, visibility = self._project_vertices(vertices, cam_pos, image_size)
            
            # Sample colors
            colors = self._sample_image_colors(img_array, uv_coords, visibility)
            
            # Apply weights
            blended_colors += colors * weights[:, i:i+1]
        
        # Handle vertices with no views (weight sum = 0)
        weight_sums = weights.sum(axis=1)
        no_view_mask = weight_sums < 1e-8
        
        if hasattr(mesh, 'visual') and hasattr(mesh.visual, 'vertex_colors'):
            # Keep original colors for vertices with no projected colors
            original_colors = np.array(mesh.visual.vertex_colors)[:, :3] / 255.0
            blended_colors[no_view_mask] = original_colors[no_view_mask]
        else:
            # Default to gray
            blended_colors[no_view_mask] = 0.5
        
        # Clamp and convert to uint8
        blended_colors = np.clip(blended_colors, 0, 1)
        vertex_colors = (blended_colors * 255).astype(np.uint8)
        
        # Add alpha channel
        vertex_colors = np.hstack([vertex_colors, np.full((len(vertex_colors), 1), 255, dtype=np.uint8)])
        
        # Create new mesh with updated colors
        result_mesh = trimesh.Trimesh(
            vertices=mesh.vertices,
            faces=mesh.faces,
            vertex_normals=mesh.vertex_normals,
            vertex_colors=vertex_colors
        )
        
        return result_mesh


def enhance_mesh_with_multiview(
    mesh: trimesh.Trimesh,
    images: List[Image.Image],
    view_angles: List[float]
) -> trimesh.Trimesh:
    """
    Convenience function to enhance mesh colors with multi-view textures.
    
    Args:
        mesh: Input mesh from TripoSR
        images: List of product images from different angles
        view_angles: View angles in degrees (0=front, 90=right, 180=back, 270=left)
    
    Returns:
        Enhanced mesh with better vertex colors
    """
    projector = MultiViewTextureProjector()
    return projector.project_textures(mesh, images, view_angles)
