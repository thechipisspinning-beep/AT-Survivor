class_name DayNight
extends Node
## Ciclo giorno/notte: posizione e colore del sole, luce ambiente e cielo in base
## all'ora e alla stagione del `SimClock`.

const SUN_ENERGY_DAY: float = 1.0
const SUN_ENERGY_NIGHT: float = 0.22
const AMBIENT_ENERGY_DAY: float = 0.55
const AMBIENT_ENERGY_NIGHT: float = 0.3

@export var sun: DirectionalLight3D
@export var environment: WorldEnvironment

## Luce diurna corrente in [0, 1] (letta dai test e dall'interfaccia).
var daylight: float = 1.0


func update_from_clock(clock: SimClock) -> void:
	var height: float = Daylight.for_clock(clock)
	daylight = Daylight.daylight_amount(height)
	var day_progress: float = float(clock.minute_of_day()) / clock.config.minutes_per_day
	# Il sole gira intorno al mondo durante il giorno; di notte la luce diventa "lunare"
	# e resta alta, così il paesaggio rimane leggibile.
	var elevation: float = lerpf(deg_to_rad(-55.0), deg_to_rad(-20.0) + -deg_to_rad(40.0) * maxf(height, 0.0), daylight)
	sun.rotation = Vector3(elevation, TAU * day_progress + PI * 0.25, 0.0)
	var warm: float = 1.0 - clampf(height * 2.5, 0.0, 1.0)
	var day_color: Color = Palette.SUN.lerp(Palette.SUN_LOW, warm)
	sun.light_color = Palette.MOONLIGHT.lerp(day_color, daylight)
	sun.light_energy = Lighting.sun_energy(lerpf(SUN_ENERGY_NIGHT, SUN_ENERGY_DAY, daylight))
	var env: Environment = environment.environment
	env.background_color = Palette.SKY_NIGHT.lerp(Palette.SKY_DAY, daylight)
	env.ambient_light_color = Palette.AMBIENT_NIGHT.lerp(Palette.AMBIENT_DAY, daylight)
	env.ambient_light_energy = Lighting.ambient_energy(lerpf(AMBIENT_ENERGY_NIGHT, AMBIENT_ENERGY_DAY, daylight))
