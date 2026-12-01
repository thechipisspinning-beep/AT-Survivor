class_name SimClock
extends RefCounted
## Tempo simulato a tick fissi, indipendente dal frame rate.
##
## `advance(delta_reale)` restituisce quanti tick simulare in questo frame. Il resto
## frazionario e gli eventuali tick oltre `max_ticks_per_frame` vengono conservati,
## così a lungo andare il numero di tick è esatto e non dipende dai frame.

enum Season { SPRING, SUMMER, AUTUMN, WINTER }

var config: CalendarConfig
## Tick trascorsi dall'inizio del mondo (1 tick = 1 minuto di gioco).
var tick: int = 0
var speed_index: int = 1
var _fraction: float = 0.0
var _backlog: int = 0


func _init(calendar: CalendarConfig, start_tick: int = -1) -> void:
	config = calendar
	tick = calendar.start_minute_of_day if start_tick < 0 else start_tick


func get_speed() -> int:
	return config.speeds[speed_index]


func is_paused() -> bool:
	return get_speed() == 0


## Imposta la velocità per indice in `config.speeds`; false se l'indice non esiste.
func set_speed_index(index: int) -> bool:
	if index < 0 or index >= config.speeds.size():
		return false
	speed_index = index
	return true


## Accumula il tempo reale e restituisce i tick da simulare ora (e li conta come trascorsi).
func advance(real_delta: float) -> int:
	if real_delta > 0.0 and not is_paused():
		_fraction += real_delta * config.ticks_per_real_second() * get_speed()
		var whole: int = floori(_fraction)
		_fraction -= whole
		_backlog += whole
	var run: int = mini(_backlog, config.max_ticks_per_frame)
	_backlog -= run
	tick += run
	return run


## Tick in attesa perché oltre il limite per frame.
func get_backlog() -> int:
	return _backlog


# --- Data -----------------------------------------------------------------

func minute_of_day() -> int:
	return tick % config.minutes_per_day


func day_index() -> int:
	return tick / config.minutes_per_day


## Anno a partire da 1.
func year() -> int:
	return day_index() / config.days_per_year() + 1


func season() -> Season:
	return ((day_index() % config.days_per_year()) / config.days_per_season) as Season


## Giorno della stagione a partire da 1.
func day_of_season() -> int:
	return day_index() % config.days_per_season + 1


func hour() -> int:
	return minute_of_day() / 60


func minute() -> int:
	return minute_of_day() % 60


## Frazione dell'anno trascorsa, in [0, 1).
func year_progress() -> float:
	return float(tick % config.ticks_per_year()) / config.ticks_per_year()


func to_dict() -> Dictionary:
	return {"tick": tick, "speed_index": speed_index, "fraction": _fraction, "backlog": _backlog}


static func from_dict(data: Dictionary, calendar: CalendarConfig) -> SimClock:
	var c: SimClock = SimClock.new(calendar, maxi(0, int(data.get("tick", 0))))
	if not c.set_speed_index(int(data.get("speed_index", 1))):
		c.speed_index = 1
	c._fraction = clampf(float(data.get("fraction", 0.0)), 0.0, 0.999999)
	c._backlog = maxi(0, int(data.get("backlog", 0)))
	return c
