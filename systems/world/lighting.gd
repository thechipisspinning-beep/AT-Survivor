class_name Lighting
extends RefCounted
## Compensazione dell'illuminazione per il renderer Compatibility (web e telefoni
## più vecchi), che somma luce ambiente e sole in modo diverso da Forward+/Mobile:
## con gli stessi valori l'immagine risulta molto più chiara. Fattori iniziali presi
## dalla stessa misura fatta in Animal World e verificati con screenshot (E-22).

const COMPAT_SUN_SCALE: float = 0.58
const COMPAT_AMBIENT_SCALE: float = 0.25


static func is_compatibility_renderer() -> bool:
	return RenderingServer.get_current_rendering_method() == "gl_compatibility"


static func sun_energy(reference: float) -> float:
	return reference * (COMPAT_SUN_SCALE if is_compatibility_renderer() else 1.0)


static func ambient_energy(reference: float) -> float:
	return reference * (COMPAT_AMBIENT_SCALE if is_compatibility_renderer() else 1.0)
