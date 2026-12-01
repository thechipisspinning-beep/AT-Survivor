class_name BenchmarkScenario
extends RefCounted
## Scenario di benchmark: prepara `n` abitanti e ne simula un passo alla volta.
##
## Ogni milestone aggiunge scenari reali (simulazione NPC, AI, salvataggi…).
## `is_calibration()` distingue le misure dell'infrastruttura da quelle del gioco:
## solo gli scenari non di calibrazione contano per dichiarare il supporto a N abitanti.


func get_id() -> String:
	return "scenario"


func get_description() -> String:
	return ""


func is_calibration() -> bool:
	return false


func setup(_population: int, _rng: DeterministicRng) -> void:
	pass


## Un passo di simulazione (es. un tick).
func step() -> void:
	pass


func teardown() -> void:
	pass
