class_name GameSettings
extends RefCounted
## Impostazioni del giocatore (logica pura, salvata dall'autoload `Settings`).

enum Platform { DESKTOP, MOBILE }

const LANGUAGES: PackedStringArray = ["it", "en"]

## Limiti per il numero di NPC con scena 3D completa (E-15).
const FULL_NPCS_MIN: int = 16
const FULL_NPCS_MAX: int = 256
## Valori iniziali per piattaforma; il regolatore adattivo (M18) parte da qui.
const FULL_NPCS_DEFAULT: Dictionary = {Platform.DESKTOP: 80, Platform.MOBILE: 40}

var language: String = "it"
var max_full_npcs: int = 80
var adaptive_full_npcs: bool = true


static func create_default(platform: Platform) -> GameSettings:
	var s: GameSettings = GameSettings.new()
	s.max_full_npcs = int(FULL_NPCS_DEFAULT[platform])
	return s


## Imposta il massimo di NPC completi rispettando i limiti; restituisce il valore applicato.
func set_max_full_npcs(value: int) -> int:
	max_full_npcs = clampi(value, FULL_NPCS_MIN, FULL_NPCS_MAX)
	return max_full_npcs


func set_language(code: String) -> bool:
	if not LANGUAGES.has(code):
		return false
	language = code
	return true


func to_dict() -> Dictionary:
	return {
		"language": language,
		"max_full_npcs": max_full_npcs,
		"adaptive_full_npcs": adaptive_full_npcs,
	}


## Legge i valori validi da `data`; quelli mancanti o non validi restano ai valori di `base`.
static func from_dict(data: Dictionary, base: GameSettings) -> GameSettings:
	var s: GameSettings = GameSettings.new()
	s.language = base.language
	s.max_full_npcs = base.max_full_npcs
	s.adaptive_full_npcs = base.adaptive_full_npcs
	if data.has("language"):
		s.set_language(str(data["language"]))
	if data.has("max_full_npcs") and (data["max_full_npcs"] is int or data["max_full_npcs"] is float):
		s.set_max_full_npcs(int(data["max_full_npcs"]))
	if data.has("adaptive_full_npcs") and data["adaptive_full_npcs"] is bool:
		s.adaptive_full_npcs = bool(data["adaptive_full_npcs"])
	return s
