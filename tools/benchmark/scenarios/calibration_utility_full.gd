extends BenchmarkScenario
## Calibrazione: valutazione Utility "ingenua" di TUTTI gli abitanti a ogni passo
## (12 obiettivi × 4 considerazioni). È il caso peggiore che l'architettura evita con
## lo scaglionamento: serve come riferimento per misurare i guadagni futuri.

const GOALS: int = 12
const CONSIDERATIONS: int = 4
const INPUTS: int = 9

var _inputs: PackedFloat32Array = PackedFloat32Array()
var _choice: PackedInt32Array = PackedInt32Array()
var _population: int = 0


func get_id() -> String:
	return "calibrazione_utility_completa"


func get_description() -> String:
	return "Ogni passo valuta %d obiettivi × %d considerazioni per ogni abitante (nessuno scaglionamento)." % [GOALS, CONSIDERATIONS]


func is_calibration() -> bool:
	return true


func setup(population: int, rng: DeterministicRng) -> void:
	_population = population
	_inputs.resize(population * INPUTS)
	for i: int in _inputs.size():
		_inputs[i] = rng.randf()
	_choice.resize(population)


func step() -> void:
	for npc: int in _population:
		var base: int = npc * INPUTS
		var best: float = -1.0
		var best_goal: int = 0
		for goal: int in GOALS:
			var score: float = 1.0
			for c: int in CONSIDERATIONS:
				var x: float = _inputs[base + (goal + c) % INPUTS]
				score *= x * x * (3.0 - 2.0 * x)
			if score > best:
				best = score
				best_goal = goal
		_choice[npc] = best_goal


func teardown() -> void:
	_inputs = PackedFloat32Array()
	_choice = PackedInt32Array()
