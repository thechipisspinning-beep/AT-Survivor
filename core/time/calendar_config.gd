class_name CalendarConfig
extends Resource
## Parametri del calendario (E-08). Valori in `data/config/calendar.tres`.

## Minuti di gioco in un giorno. 1 tick di simulazione = 1 minuto di gioco.
@export var minutes_per_day: int = 1440
## Secondi reali per un giorno di gioco a velocità 1×.
@export var real_seconds_per_day: float = 600.0
@export var days_per_season: int = 6
@export var seasons_per_year: int = 4
## Minuto del giorno in cui inizia una nuova partita.
@export var start_minute_of_day: int = 360
## Alba e tramonto (minuto del giorno) per stagione: primavera, estate, autunno, inverno.
@export var sunrise_by_season: PackedInt32Array = [360, 300, 390, 450]
@export var sunset_by_season: PackedInt32Array = [1200, 1260, 1110, 1020]
## Velocità disponibili (moltiplicatori). 0 = pausa.
@export var speeds: PackedInt32Array = [0, 1, 3, 10]
## Massimo di tick simulati in un frame: oltre, il ritardo viene recuperato nei frame successivi.
@export var max_ticks_per_frame: int = 60


func ticks_per_real_second() -> float:
	return minutes_per_day / real_seconds_per_day


func days_per_year() -> int:
	return days_per_season * seasons_per_year


func ticks_per_year() -> int:
	return minutes_per_day * days_per_year()
