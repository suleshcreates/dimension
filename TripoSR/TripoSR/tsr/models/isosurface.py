from typing import Optional, Tuple

import numpy as np
import torch
import torch.nn as nn
import mcubes


class IsosurfaceHelper(nn.Module):
    points_range: Tuple[float, float] = (0, 1)

    @property
    def grid_vertices(self) -> torch.FloatTensor:
        raise NotImplementedError


class MarchingCubeHelper(IsosurfaceHelper):
    def __init__(self, resolution: int) -> None:
        super().__init__()
        self.resolution = resolution
        self._grid_vertices: Optional[torch.FloatTensor] = None

    @property
    def grid_vertices(self) -> torch.FloatTensor:
        if self._grid_vertices is None:
            # keep vertices on CPU for large resolutions
            x = torch.linspace(*self.points_range, self.resolution)
            y = torch.linspace(*self.points_range, self.resolution)
            z = torch.linspace(*self.points_range, self.resolution)
            x, y, z = torch.meshgrid(x, y, z, indexing="ij")
            verts = torch.cat(
                [x.reshape(-1, 1), y.reshape(-1, 1), z.reshape(-1, 1)], dim=-1
            )
            self._grid_vertices = verts
        return self._grid_vertices

    def forward(
        self,
        level: torch.FloatTensor,
    ) -> Tuple[torch.FloatTensor, torch.LongTensor]:

        # Convert to numpy for mcubes
        level_np = -level.view(
            self.resolution, self.resolution, self.resolution
        ).detach().cpu().numpy()

        # Marching cubes (CPU, stable)
        verts, faces = mcubes.marching_cubes(level_np, 0.0)

        # Convert back to torch
        verts = torch.from_numpy(verts).float()
        faces = torch.from_numpy(faces).long()

        # Reorder axes (match original behavior)
        verts = verts[:, [2, 1, 0]]

        # Normalize to [0,1]
        verts = verts / (self.resolution - 1.0)

        return verts.to(level.device), faces.to(level.device)
