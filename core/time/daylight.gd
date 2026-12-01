class_name Daylight
extends RefCounted
## Calcolo della luce del giorno a partire da ora e stagione (logica pura).


## Altezza del sole normalizzata: 1 a mezzogiorno solare, 0 ad alba e tramonto,
## negativa di notte (fino a -1 a metà notte).
static func sun_height(minute_of_day: int, sunrise: int, sunset: int, minutes_per_day: int = 1440) -> float:
	var m: float = float(minute_of_day % minutes_per_day)
	var day_length: float = float(sunset - sunrise)
	if m >= sunrise and m <= sunset:
		return sin(PI * (m - sunrise) / day_length)
	var night_length: float = minutes_per_day - day_length
	var since_sunset: float = m - sunset if m > sunset else m + minutes_per_day - sunset
	return -sin(PI * since_sunset / night_length)


## Quantità di luce diurna in [0, 1], con crepuscolo morbido intorno ad alba e tramonto.
static func daylight_amount(sun: float) -> float:
	return smoothstep(-0.15, 0.25, sun)


static func for_clock(clock: SimClock) -> float:
	var s: int = int(clock.season())
	return sun_height(clock.minute_of_day(), clock.config.sunrise_by_season[s], clock.config.sunset_by_season[s], clock.config.minutes_per_day)
