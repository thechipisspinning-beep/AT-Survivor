class_name IsoCameraMath
extends RefCounted
## Calcoli della camera isometrica, separati dal nodo per poterli testare.

## Inclinazione isometrica classica: arctan(1/√2) ≈ 35,264°.
const PITCH_DEG: float = 35.264
const ZOOM_MIN: float = 12.0
const ZOOM_MAX: float = 110.0


## Angolo di imbardata (radianti) per uno dei 4 orientamenti a 90°.
static func yaw_for_index(index: int) -> float:
	return deg_to_rad(45.0 + 90.0 * posmod(index, 4))


## Direzioni "destra" e "avanti" dello schermo proiettate sul terreno (piano XZ).
static func ground_axes(yaw: float) -> Array[Vector3]:
	var basis: Basis = Basis(Vector3.UP, yaw)
	var right: Vector3 = basis * Vector3.RIGHT
	var forward: Vector3 = basis * Vector3.FORWARD
	return [Vector3(right.x, 0, right.z).normalized(), Vector3(forward.x, 0, forward.z).normalized()]


## Spostamento sul terreno per un input direzionale (x: destra, y: su), in metri.
static func pan_offset(input: Vector2, yaw: float, distance: float) -> Vector3:
	var axes: Array[Vector3] = ground_axes(yaw)
	return (axes[0] * input.x + axes[1] * input.y) * distance


## Spostamento sul terreno per un trascinamento di `drag` pixel: il punto sotto il
## dito/mouse resta sotto il dito/mouse. `ortho_size` è l'altezza visibile in metri.
static func drag_offset(drag: Vector2, yaw: float, ortho_size: float, viewport_height: float) -> Vector3:
	var meters_per_px: float = ortho_size / maxf(viewport_height, 1.0)
	var axes: Array[Vector3] = ground_axes(yaw)
	# In verticale lo schermo vede il terreno di scorcio: 1 px copre 1/sin(pitch) metri.
	var vertical_scale: float = 1.0 / sin(deg_to_rad(PITCH_DEG))
	return (-axes[0] * drag.x + axes[1] * drag.y * vertical_scale) * meters_per_px


static func clamp_zoom(size: float) -> float:
	return clampf(size, ZOOM_MIN, ZOOM_MAX)


## Mantiene il punto osservato dentro il mondo (con un margine).
static func clamp_target(target: Vector3, world_extent: Vector2, margin: float = 0.0) -> Vector3:
	return Vector3(
		clampf(target.x, -margin, world_extent.x + margin),
		target.y,
		clampf(target.z, -margin, world_extent.y + margin))
